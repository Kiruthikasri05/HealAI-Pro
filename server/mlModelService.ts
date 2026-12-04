import { spawn, ChildProcessWithoutNullStreams } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const currentDir = path.dirname(fileURLToPath(import.meta.url));

const PROJECT_ROOT = path.resolve(currentDir, '..');
const PYTHON_SCRIPT = path.join(PROJECT_ROOT, 'ml', 'predict.py');

/**
 * Time budget for the fallback process that runs a single prediction.
 *
 * It has to cover the cold start of the interpreter: importing pandas and
 * scikit-learn and unpickling the trained model takes longer than the 20
 * seconds that were used before, which is what made the prediction time out.
 */
const PYTHON_TIMEOUT_MS = 90000;

/**
 * Time budget for the worker to import the model and report that it is ready.
 * The very first start of a worker pays the same import cost as the fallback
 * process above.
 */
const WORKER_START_TIMEOUT_MS = 90000;

/**
 * Time budget for a single prediction on a running worker. The model is
 * already loaded at that point, so the prediction only needs a few
 * milliseconds. The generous budget is only a safety net.
 */
const WORKER_REQUEST_TIMEOUT_MS = 30000;

export interface DiseasePrediction {
  condition: string;
  model_score: number;
}

export interface FeatureAttribution {
  symptom: string;
  feature: string;
  contribution_weight: number;
  impact: 'high_positive' | 'moderate_positive' | 'neutral' | 'negative' | 'measurable' | 'not_measurable';
  /** True when the model output really changed and the weight is a measurement. */
  measurable?: boolean;
  /** Share of the modeled training rows in which the symptom occurs. */
  training_prevalence?: number;
  explanation: string;
}

export interface SymptomFeatureMapping {
  symptom: string;
  feature: string;
  mapping: 'exact' | 'alias' | 'normalized';
}

/** Measured symptom profile of one modeled condition on the training data. */
export interface ConditionSymptomProfile {
  row_count: number;
  characteristic_symptoms: string[];
  prevalence: Record<string, number>;
}

export interface MLModelResponse {
  status: 'success' | 'error' | 'unavailable' | 'insufficient_input';
  prediction?: string;
  results?: DiseasePrediction[];
  matched_symptoms?: string[];
  notice?: string;
  error?: string;
  /** Extra explanation of why no prediction could be produced. */
  detail?: string;
  /** Reported symptoms the model cannot use for the modeled conditions. */
  unsupported_symptoms?: string[];
  /** Symptoms that were mapped to a real feature column of the trained model. */
  matched_symptom_labels?: string[];
  /** Symptoms that have no documented mapping in the trained model. */
  unmatched_symptoms?: string[];
  /** Explicit mapping that was used for every mapped symptom. */
  feature_mapping?: SymptomFeatureMapping[];
  /** Real occlusion based attribution measured on the trained model. */
  feature_attributions?: FeatureAttribution[];
  /** Number of feature columns the model was trained on. */
  model_feature_count?: number;
  /** Symptom profile of every modeled condition, measured on Training.csv. */
  condition_symptom_profiles?: Record<string, ConditionSymptomProfile>;
  /** Reported symptoms that the training data associates with each condition. */
  condition_matching_symptoms?: Record<string, string[]>;
  /** False when the reported symptoms do not change the model output at all. */
  reported_symptoms_affect_prediction?: boolean;
  /** Model output when no reported symptom is set (reference baseline). */
  baseline_prediction?: { condition: string; model_score: number };
}

const KNOWN_STATUSES: Array<MLModelResponse['status']> = [
  'success',
  'error',
  'unavailable',
  'insufficient_input',
];

/**
 * Python interpreter that runs the prediction script.
 *
 * PYTHON_PATH can be set to point at a specific interpreter when the default
 * one does not have the packages of ml/requirements.txt installed.
 */
function pythonExecutable(): string {
  const configured = process.env.PYTHON_PATH?.trim();
  if (configured) {
    return configured;
  }
  return process.platform === 'win32' ? 'python' : 'python3';
}

/**
 * Validates the payload that the Python side returned.
 *
 * Returns null when the payload is not a usable model response, so that a
 * broken response is reported as an error instead of being treated as a
 * prediction.
 */
function parseModelResponse(raw: string): MLModelResponse | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw.trim());
  } catch {
    return null;
  }

  if (!parsed || typeof parsed !== 'object') {
    return null;
  }

  const response = parsed as Partial<MLModelResponse>;
  if (!response.status || !KNOWN_STATUSES.includes(response.status)) {
    return null;
  }

  if (response.status === 'success') {
    const results = response.results;
    const hasResults =
      Array.isArray(results) &&
      results.length > 0 &&
      results.every(
        item =>
          item &&
          typeof item.condition === 'string' &&
          typeof item.model_score === 'number'
      );

    if (!hasResults || typeof response.prediction !== 'string') {
      return null;
    }
  }

  return response as MLModelResponse;
}

interface QueuedRequest {
  symptoms: string[];
  resolve: (response: MLModelResponse) => void;
}

/**
 * A long lived Python process that holds the trained model in memory.
 *
 * Starting the interpreter and loading the model costs several seconds. Doing
 * that once per request made the prediction time out on a cold file cache, so
 * the worker is started once and then reused for every request. The worker
 * speaks a simple line based protocol: one JSON request per line on stdin and
 * exactly one JSON response per line on stdout.
 */
class PythonModelWorker {
  private child: ChildProcessWithoutNullStreams | null = null;
  private stdoutBuffer = '';
  private stderrBuffer = '';
  private isReady = false;
  private startPromise: Promise<boolean> | null = null;
  private resolveStart: ((value: boolean) => void) | null = null;
  private startTimer: NodeJS.Timeout | null = null;
  private inFlight: {
    resolve: (response: MLModelResponse) => void;
    timer: NodeJS.Timeout;
  } | null = null;
  private readonly queue: QueuedRequest[] = [];

  /** Starts the worker in the background so the first request is fast. */
  warmUp(): void {
    void this.ensureStarted().then((started) => {
      if (started) {
        console.log('[ML] Python prediction worker is ready.');
      }
    });
  }

  /**
   * Runs one prediction. The request is rejected when the worker itself is
   * not available, so that the caller can fall back to a single process.
   */
  request(symptoms: string[]): Promise<MLModelResponse> {
    return this.ensureStarted().then((started) => {
      if (!started) {
        throw new Error(
          this.stderrBuffer.trim() ||
            'The Python prediction worker could not be started.'
        );
      }

      return new Promise<MLModelResponse>((resolve) => {
        this.queue.push({ symptoms, resolve });
        this.pump();
      });
    });
  }

  /** Stops the worker and fails every request that is still open. */
  shutdown(reason = 'The Python prediction process was stopped.'): void {
    this.stop(reason);
  }

  private ensureStarted(): Promise<boolean> {
    if (this.isReady && this.child) {
      return Promise.resolve(true);
    }

    if (this.startPromise) {
      return this.startPromise;
    }

    this.stdoutBuffer = '';
    this.stderrBuffer = '';

    this.startPromise = new Promise<boolean>((resolve) => {
      this.resolveStart = resolve;

      let child: ChildProcessWithoutNullStreams;
      try {
        child = spawn(pythonExecutable(), [PYTHON_SCRIPT, '--serve'], {
          cwd: PROJECT_ROOT,
          shell: false,
          windowsHide: true,
          stdio: ['pipe', 'pipe', 'pipe'],
        });
      } catch (error) {
        this.resolveStart = null;
        this.startPromise = null;
        resolve(false);
        return;
      }

      this.child = child;

      child.stdout.setEncoding('utf8');
      child.stderr.setEncoding('utf8');

      // A closed pipe is reported as an error on stdin. It must not become an
      // unhandled error event, the exit handler reports the real reason.
      child.stdin.on('error', () => undefined);

      child.stdout.on('data', (chunk: string) => this.onStdout(chunk));
      child.stderr.on('data', (chunk: string) => {
        this.stderrBuffer += chunk;
      });

      child.on('error', (error) => {
        if (this.child === child) {
          this.stop(`Could not start the Python prediction process: ${error.message}`);
        }
      });

      child.on('close', (code, signal) => {
        if (this.child !== child) {
          return;
        }
        const detail = this.stderrBuffer.trim();
        this.stop(
          detail
            ? `The Python prediction process exited with code ${code}: ${detail}`
            : `The Python prediction process exited with code ${code}${
                signal ? ` (${signal})` : ''
              }.`
        );
      });

      this.startTimer = setTimeout(() => {
        this.stop('The Python prediction process timed out while loading the model.');
      }, WORKER_START_TIMEOUT_MS);
    });

    return this.startPromise;
  }

  private onStdout(chunk: string): void {
    this.stdoutBuffer += chunk;

    let newlineIndex = this.stdoutBuffer.indexOf('\n');
    while (newlineIndex !== -1) {
      const line = this.stdoutBuffer.slice(0, newlineIndex).trim();
      this.stdoutBuffer = this.stdoutBuffer.slice(newlineIndex + 1);
      if (line) {
        this.onLine(line);
      }
      newlineIndex = this.stdoutBuffer.indexOf('\n');
    }
  }

  private onLine(line: string): void {
    let parsed: { status?: string } | null = null;
    try {
      parsed = JSON.parse(line);
    } catch {
      // Output that is not part of the protocol is ignored.
      return;
    }

    if (parsed && parsed.status === 'ready') {
      this.isReady = true;
      if (this.startTimer) {
        clearTimeout(this.startTimer);
        this.startTimer = null;
      }
      const resolveStart = this.resolveStart;
      this.resolveStart = null;
      this.startPromise = null;
      resolveStart?.(true);
      this.pump();
      return;
    }

    const flight = this.inFlight;
    if (!flight) {
      return;
    }

    this.inFlight = null;
    clearTimeout(flight.timer);

    const response = parseModelResponse(line);
    flight.resolve(
      response ?? {
        status: 'error',
        error: 'Python prediction returned an invalid response.',
      }
    );

    this.pump();
  }

  private pump(): void {
    if (!this.isReady || this.inFlight || !this.child) {
      return;
    }

    const next = this.queue.shift();
    if (!next) {
      return;
    }

    const timer = setTimeout(() => {
      this.inFlight = null;
      const message = 'The Python prediction process timed out.';
      // The worker is stopped so that the next request starts with a fresh
      // process instead of a desynchronised one.
      this.stop(message);
      next.resolve({ status: 'error', error: message });
    }, WORKER_REQUEST_TIMEOUT_MS);

    this.inFlight = { resolve: next.resolve, timer };

    try {
      this.child.stdin.write(JSON.stringify({ symptoms: next.symptoms }) + '\n', 'utf8');
    } catch (error) {
      clearTimeout(timer);
      this.inFlight = null;
      next.resolve({
        status: 'error',
        error: `Could not send the request to the Python prediction process: ${
          error instanceof Error ? error.message : String(error)
        }`,
      });
    }
  }

  private stop(reason: string): void {
    const child = this.child;
    this.child = null;
    this.isReady = false;
    this.stdoutBuffer = '';

    if (this.startTimer) {
      clearTimeout(this.startTimer);
      this.startTimer = null;
    }

    if (this.startPromise) {
      const resolveStart = this.resolveStart;
      this.resolveStart = null;
      this.startPromise = null;
      resolveStart?.(false);
    }

    const flight = this.inFlight;
    this.inFlight = null;
    if (flight) {
      clearTimeout(flight.timer);
      flight.resolve({ status: 'error', error: reason });
    }

    while (this.queue.length > 0) {
      this.queue.shift()?.resolve({ status: 'error', error: reason });
    }

    if (child) {
      child.removeAllListeners();
      try {
        child.stdin.end();
      } catch {
        // The pipe may already be closed.
      }
      try {
        child.kill();
      } catch {
        // The process may have exited in the meantime.
      }
    }
  }
}

const worker = new PythonModelWorker();

/**
 * Runs a single prediction in its own Python process.
 *
 * This is the fallback for the case that the long lived worker is not
 * available. It uses the same script and the same model, it is only slower
 * because the interpreter and the model are loaded again.
 */
function runSingleProcess(symptoms: string[]): Promise<MLModelResponse> {
  return new Promise((resolve) => {
    let child: ChildProcessWithoutNullStreams;

    try {
      child = spawn(pythonExecutable(), [PYTHON_SCRIPT, symptoms.join(',')], {
        cwd: PROJECT_ROOT,
        shell: false,
        windowsHide: true,
      });
    } catch (error) {
      resolve({
        status: 'error',
        error: `Could not start the Python prediction process: ${
          error instanceof Error ? error.message : String(error)
        }`,
      });
      return;
    }

    let stdout = '';
    let stderr = '';
    let settled = false;

    const finish = (response: MLModelResponse) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      resolve(response);
    };

    // The model must not block an analysis request forever.
    const timeout = setTimeout(() => {
      try {
        child.kill();
      } catch {
        // The process may have exited in the meantime.
      }
      finish({
        status: 'error',
        error: 'The Python prediction process timed out.',
      });
    }, PYTHON_TIMEOUT_MS);

    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdin.on('error', () => undefined);

    child.stdout.on('data', (data: string) => {
      stdout += data;
    });

    child.stderr.on('data', (data: string) => {
      stderr += data;
    });

    child.on('error', (error) => {
      finish({
        status: 'error',
        error: `Could not start the Python prediction process: ${error.message}`,
      });
    });

    child.on('close', (code) => {
      if (code !== 0) {
        finish({
          status: 'error',
          error: stderr.trim() || `Python process exited with code ${code}`,
        });
        return;
      }

      const response = parseModelResponse(stdout);
      if (!response) {
        finish({
          status: 'error',
          error: 'Python prediction returned an invalid response.',
        });
        return;
      }

      finish(response);
    });
  });
}

/**
 * Runs the trained Python model for the reported symptoms.
 *
 * The model is executed in a long lived Python worker so that the trained
 * model is loaded only once instead of once per request. When the worker
 * cannot be used, a single Python process is started instead.
 */
export function predictWithPython(
  symptoms: string[]
): Promise<MLModelResponse> {
  return worker.request(symptoms).catch((error) => {
    const message = error instanceof Error ? error.message : String(error);
    console.warn(
      '[ML] Python worker unavailable, falling back to a single process:',
      message
    );
    return runSingleProcess(symptoms);
  });
}

/**
 * Loads the trained model in the background so that the first analysis does
 * not have to wait for the interpreter and the model to be loaded.
 */
export function warmUpModelService(): void {
  worker.warmUp();
}

/** Stops the Python worker, for example when the server shuts down. */
export function shutdownModelService(): void {
  worker.shutdown();
}
