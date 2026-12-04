import React, { useState } from 'react';
import { Network, Activity, Info } from 'lucide-react';
import { SymptomPatternData } from '../../types';
import {
  getSymptomConnectionExplanation,
  simplifyPatternTitle,
  simplifySymptomName,
} from '../../utils/patientLanguage';

interface SymptomPatternMapProps {
  data?: SymptomPatternData;
  primarySymptoms: string[];
  patternTitle?: string;
}

export const SymptomPatternMap: React.FC<SymptomPatternMapProps> = ({
  data,
  primarySymptoms,
  patternTitle = 'Flu-like symptom pattern',
}) => {
  const [activeNode, setActiveNode] = useState<string | null>(null);

  const rawSymptoms =
    data?.nodes?.filter(n => n.type === 'symptom').map(n => n.label) || primarySymptoms;
  
  // Clean fallback list if none provided
  const symptomsToDisplay =
    rawSymptoms.length > 0 ? rawSymptoms.map(simplifySymptomName) : ['Fever', 'Cough', 'Tiredness', 'Headache', 'Body Pain'];

  const centralLabel = simplifyPatternTitle(data?.patternTitle || patternTitle);

  const total = symptomsToDisplay.length;
  const centerX = 240;
  const centerY = 125;
  const radiusX = 165;
  const radiusY = 82;

  const getRoleNote = (sym: string) => {
    return getSymptomConnectionExplanation(sym);
  };

  return (
    <div className="w-full bg-white rounded-2xl p-5 sm:p-6 border border-slate-200 shadow-xs flex flex-col justify-between h-full min-h-[420px] max-h-[480px]">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <Network className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              How Your Symptoms Are Connected
            </h3>
            <p className="text-[11px] text-slate-500 hidden sm:block">
              This diagram shows which symptoms you entered and how they are related to the health pattern identified by the AI.
            </p>
          </div>
        </div>
        <span className="text-[10px] font-semibold px-2.5 py-1 bg-slate-100 text-slate-700 rounded-full shrink-0">
          {symptomsToDisplay.length} Symptoms
        </span>
      </div>

      {/* SVG Canvas Area */}
      <div className="relative w-full flex-1 bg-slate-50/60 rounded-xl border border-slate-200/70 overflow-hidden flex items-center justify-center my-2 p-1">
        <svg
          viewBox="0 0 480 250"
          className="w-full h-full max-h-[300px] select-none"
          preserveAspectRatio="xMidYMid meet"
        >
          <defs>
            <filter id="softGlow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="2.5" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
          </defs>

          {/* Connective lines and pulse dots */}
          {symptomsToDisplay.map((sym, idx) => {
            const angle = (idx / total) * 2 * Math.PI - Math.PI / 2;
            const x = centerX + radiusX * Math.cos(angle);
            const y = centerY + radiusY * Math.sin(angle);
            const isHovered = activeNode === sym;

            return (
              <g key={`line-${idx}`}>
                <line
                  x1={centerX}
                  y1={centerY}
                  x2={x}
                  y2={y}
                  stroke={isHovered ? '#2563eb' : '#cbd5e1'}
                  strokeWidth={isHovered ? 2 : 1.25}
                  strokeDasharray={isHovered ? 'none' : '4 3'}
                  className="transition-colors duration-200"
                />
                <circle
                  cx={(centerX + x) / 2}
                  cy={(centerY + y) / 2}
                  r={isHovered ? 3 : 2}
                  fill={isHovered ? '#2563eb' : '#94a3b8'}
                />
              </g>
            );
          })}

          {/* Central Pattern Node */}
          <g transform={`translate(${centerX}, ${centerY})`}>
            <circle
              r="40"
              fill="#2563eb"
              filter="url(#softGlow)"
              className="drop-shadow-xs"
            />
            <foreignObject x="-36" y="-24" width="72" height="48">
              <div className="w-full h-full flex flex-col items-center justify-center text-center text-white px-0.5">
                <Activity className="w-3.5 h-3.5 mb-0.5 opacity-90" />
                <span className="text-[8.5px] font-extrabold leading-tight tracking-tight uppercase line-clamp-2">
                  {centralLabel}
                </span>
              </div>
            </foreignObject>
          </g>

          {/* Outer Symptom Nodes */}
          {symptomsToDisplay.map((sym, idx) => {
            const angle = (idx / total) * 2 * Math.PI - Math.PI / 2;
            const x = centerX + radiusX * Math.cos(angle);
            const y = centerY + radiusY * Math.sin(angle);
            const isHovered = activeNode === sym;

            return (
              <g
                key={`node-${idx}`}
                transform={`translate(${x}, ${y})`}
                onMouseEnter={() => setActiveNode(sym)}
                onMouseLeave={() => setActiveNode(null)}
                className="cursor-pointer"
              >
                <circle
                  r={isHovered ? 23 : 20}
                  fill={isHovered ? '#1e293b' : '#ffffff'}
                  stroke={isHovered ? '#2563eb' : '#cbd5e1'}
                  strokeWidth={isHovered ? 2.5 : 1.5}
                  className="transition-all duration-150 drop-shadow-2xs"
                />
                <foreignObject
                  x={isHovered ? -23 : -20}
                  y={isHovered ? -23 : -20}
                  width={isHovered ? 46 : 40}
                  height={isHovered ? 46 : 40}
                >
                  <div
                    className={`w-full h-full flex items-center justify-center text-center p-1 rounded-full ${
                      isHovered ? 'text-white' : 'text-slate-800'
                    }`}
                  >
                    <span className="text-[8px] font-bold leading-tight line-clamp-2">
                      {sym}
                    </span>
                  </div>
                </foreignObject>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Compact Interactive Detail Bar */}
      <div className="shrink-0 p-2.5 bg-slate-50 rounded-xl border border-slate-200 text-xs flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Info className="w-3.5 h-3.5 text-blue-600 shrink-0" />
          <span className="text-slate-600 truncate text-[11px]">
            {activeNode ? (
              <span>
                <strong className="text-slate-900 font-bold">{activeNode}: </strong>
                {getRoleNote(activeNode)}
              </span>
            ) : (
              'Hover or tap on any symptom node to examine its role.'
            )}
          </span>
        </div>
        <span className="text-[9px] font-extrabold uppercase text-slate-400 shrink-0">
          Convergence
        </span>
      </div>
    </div>
  );
};
