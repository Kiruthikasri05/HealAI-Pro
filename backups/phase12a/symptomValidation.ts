/**
 * Symptom Name Validation (HealAI Pro)
 *
 * Shared by the symptom selection UI and the API layer so that a user entered
 * symptom is normalised, validated and de-duplicated in exactly the same way
 * everywhere. The rules below are intentionally strict: a free text field must
 * never be interpreted as a medical symptom without validation.
 */

/** Maximum number of characters allowed for a single symptom name. */
export const MAX_SYMPTOM_NAME_LENGTH = 80;

/** Minimum number of characters allowed for a single symptom name. */
export const MIN_SYMPTOM_NAME_LENGTH = 3;

/**
 * Characters accepted inside a symptom name. Letters and numbers (including
 * non-latin scripts used by the supported languages) are allowed together with
 * spaces and a small set of punctuation marks. Commas are intentionally
 * excluded because symptoms are transported to the Python model as a
 * comma separated list.
 */
const ALLOWED_SYMPTOM_CHARACTERS = /^[\p{L}\p{N}][\p{L}\p{N} _'()\-.&/]*$/u;

export interface SymptomNameValidation {
  /** True when the entered text can be used as a symptom name. */
  valid: boolean;
  /** The trimmed value (empty string when the input was empty). */
  value: string;
  /** Translation key describing why the value was rejected. */
  errorKey?: string;
}

/**
 * Normalises a symptom name for comparison purposes.
 * Capitalization, leading/trailing spaces and repeated inner spaces are ignored.
 */
export function normalizeSymptomKey(name: string): string {
  return (name || '').trim().replace(/\s+/g, ' ').toLowerCase();
}

/**
 * Validates a user entered symptom name.
 * Rejects empty input, whitespace-only input, over-long input and text that
 * does not look like a symptom name.
 */
export function validateSymptomName(rawValue: string): SymptomNameValidation {
  const value = (rawValue || '').trim();

  if (value.length === 0) {
    return { valid: false, value: '', errorKey: 'customSymptomErrorEmpty' };
  }

  if (value.length < MIN_SYMPTOM_NAME_LENGTH) {
    return { valid: false, value, errorKey: 'customSymptomErrorShort' };
  }

  if (value.length > MAX_SYMPTOM_NAME_LENGTH) {
    return { valid: false, value, errorKey: 'customSymptomErrorTooLong' };
  }

  if (!/\p{L}/u.test(value)) {
    return { valid: false, value, errorKey: 'customSymptomErrorNoLetters' };
  }

  if (!ALLOWED_SYMPTOM_CHARACTERS.test(value)) {
    return { valid: false, value, errorKey: 'customSymptomErrorCharacters' };
  }

  return { valid: true, value };
}

/**
 * True when the given name already exists in the provided list, ignoring
 * capitalization and leading/trailing spaces.
 */
export function symptomAlreadyExists(name: string, existingNames: string[]): boolean {
  const key = normalizeSymptomKey(name);
  if (!key) return false;
  return existingNames.some(existing => normalizeSymptomKey(existing) === key);
}

/** Maximum number of symptoms that are accepted for a single analysis. */
export const MAX_SYMPTOM_COUNT = 40;

/**
 * Removes duplicate symptom names while preserving order and ignoring
 * capitalization and leading/trailing spaces.
 */
export function dedupeSymptomNames(names: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const name of names) {
    const trimmed = (name || '').trim();
    if (!trimmed) continue;
    const key = normalizeSymptomKey(trimmed);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
  }

  return result;
}

/**
 * Cleans an incoming symptom list: only strings are kept, values are trimmed,
 * duplicates are removed and the list is capped. Used by the API layer so a
 * malformed request can never reach the prediction services.
 */
export function sanitizeSymptomList(names: unknown): string[] {
  if (!Array.isArray(names)) return [];

  const cleaned = names
    .filter((name): name is string => typeof name === 'string')
    .map(name => name.trim().slice(0, MAX_SYMPTOM_NAME_LENGTH))
    .filter(name => name.length > 0);

  return dedupeSymptomNames(cleaned).slice(0, MAX_SYMPTOM_COUNT);
}
