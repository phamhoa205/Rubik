import React from 'react';
import { PyraminxState } from '../lib/puzzles/solverPyraminx';
import { IvyState } from '../lib/puzzles/solverIvy';
import { SkewbState } from '../lib/puzzles/solverSkewb';

const FACE_HEX = ['#ffffff', '#f42c38', '#16c758', '#ffdf00', '#ff7b14', '#2574ff'] as const;
const PYRA_HEX = ['#16c758', '#f42c38', '#2574ff', '#ffdf00'] as const; // F=Green, R=Red, L=Blue, D=Yellow

interface VariantVisualizerProps {
  type: 'pyraminx' | 'ivy' | 'skewb';
  pyraminx?: PyraminxState;
  ivy?: IvyState;
  skewb?: SkewbState;
  onApplyMove: (move: string) => void;
}

export const VariantVisualizer: React.FC<VariantVisualizerProps> = ({
  type,
  pyraminx,
  ivy,
  skewb,
  onApplyMove,
}) => {
  if (type === 'pyraminx' && pyraminx) {
    const moveButtons = ['U', "U'", 'L', "L'", 'R', "R'", 'B', "B'", 'u', 'l', 'r', 'b'];
    const tipColor = (axis: number, offset: number) =>
      PYRA_HEX[(axis + pyraminx.tips[axis] + offset) % 4];
    const centerColor = (axis: number, offset: number) =>
      PYRA_HEX[(axis + pyraminx.centers[axis] + offset) % 4];
    const edgeColor = (slot: number, side: number) => {
      const piece = pyraminx.edgePerm[slot];
      const ori = pyraminx.edgeOri[slot];
      return PYRA_HEX[(piece + side + ori) % 4];
    };

    return (
      <div className="rounded-xl bg-slate-50/70 border border-slate-200/80 overflow-hidden">
        <div className="px-3 py-2 border-b border-slate-200/70 bg-white flex items-center justify-between">
          <span className="text-[11px] font-medium text-slate-500">
            Mô hình Pyraminx (4 mặt tứ diện)
          </span>
          <span className="text-[11px] text-slate-400">Bấm ký hiệu bên dưới để xoay thử</span>
        </div>

        <div className="p-4 flex flex-col items-center gap-4">
          {/* Crisp minimalist SVG Pyraminx front + 3 side faces */}
          <svg viewBox="0 0 320 210" className="w-full max-w-[320px] h-auto">
            {/* Main Front Triangle (9 sub-triangles) */}
            <g transform="translate(80, 12)">
              {/* Row 0: U tip */}
              <polygon points="80,0 53,46 107,46" fill={tipColor(0, 0)} stroke="#0f172a" strokeWidth="2.5" strokeLinejoin="round" />
              {/* Row 1: U center (inverted) + UL edge + UR edge */}
              <polygon points="53,46 107,46 80,92" fill={centerColor(0, 0)} stroke="#0f172a" strokeWidth="2.5" strokeLinejoin="round" />
              <polygon points="53,46 27,92 80,92" fill={edgeColor(0, 0)} stroke="#0f172a" strokeWidth="2.5" strokeLinejoin="round" />
              <polygon points="107,46 80,92 133,92" fill={edgeColor(1, 0)} stroke="#0f172a" strokeWidth="2.5" strokeLinejoin="round" />
              {/* Row 2: L tip, L center, LR edge, R center, R tip */}
              <polygon points="27,92 0,138 53,138" fill={tipColor(1, 0)} stroke="#0f172a" strokeWidth="2.5" strokeLinejoin="round" />
              <polygon points="27,92 80,92 53,138" fill={centerColor(1, 0)} stroke="#0f172a" strokeWidth="2.5" strokeLinejoin="round" />
              <polygon points="80,92 53,138 107,138" fill={edgeColor(3, 0)} stroke="#0f172a" strokeWidth="2.5" strokeLinejoin="round" />
              <polygon points="80,92 133,92 107,138" fill={centerColor(2, 0)} stroke="#0f172a" strokeWidth="2.5" strokeLinejoin="round" />
              <polygon points="133,92 107,138 160,138" fill={tipColor(2, 0)} stroke="#0f172a" strokeWidth="2.5" strokeLinejoin="round" />
            </g>

            {/* Bottom status indicators for 4 tips & 6 edges */}
            <text x="160" y="176" textAnchor="middle" className="fill-slate-500 text-[10px] font-semibold">
              Tips: U={pyraminx.tips[0]} · L={pyraminx.tips[1]} · R={pyraminx.tips[2]} · B={pyraminx.tips[3]}
            </text>
            <text x="160" y="194" textAnchor="middle" className="fill-slate-400 text-[10px]">
              Centers: [{pyraminx.centers.join(', ')}] · Edges: [{pyraminx.edgePerm.join(', ')}]
            </text>
          </svg>

          <div className="flex flex-wrap justify-center gap-1.5">
            {moveButtons.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onApplyMove(m)}
                className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-900 hover:text-white text-xs font-mono font-bold text-slate-700 transition-colors cursor-pointer"
              >
                {m}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (type === 'ivy' && ivy) {
    const moveButtons = ['R', "R'", 'U', "U'", 'L', "L'", 'B', "B'"];
    const faces = [
      { idx: 0, label: 'U', gridCol: 2, gridRow: 1 },
      { idx: 4, label: 'L', gridCol: 1, gridRow: 2 },
      { idx: 2, label: 'F', gridCol: 2, gridRow: 2 },
      { idx: 1, label: 'R', gridCol: 3, gridRow: 2 },
      { idx: 5, label: 'B', gridCol: 4, gridRow: 2 },
      { idx: 3, label: 'D', gridCol: 2, gridRow: 3 },
    ];

    return (
      <div className="rounded-xl bg-slate-50/70 border border-slate-200/80 overflow-hidden">
        <div className="px-3 py-2 border-b border-slate-200/70 bg-white flex items-center justify-between">
          <span className="text-[11px] font-medium text-slate-500">
            Mô hình Ivy Cube (6 mảnh lá tâm + 4 góc xoay)
          </span>
        </div>
        <div className="p-4 flex flex-col items-center gap-4">
          <div className="grid grid-cols-4 gap-2 w-full max-w-[300px]">
            {faces.map((f) => {
              const centerColor = FACE_HEX[ivy.centers[f.idx]];
              const cornerColor = FACE_HEX[f.idx];
              return (
                <div
                  key={f.label}
                  style={{ gridColumn: f.gridCol, gridRow: f.gridRow }}
                  className="aspect-square rounded-xl bg-slate-900 p-1 relative overflow-hidden border border-slate-800"
                >
                  <svg viewBox="0 0 100 100" className="w-full h-full">
                    {/* Two opposite corners */}
                    <path d="M4,4 L52,4 Q20,20 4,52 Z" fill={cornerColor} />
                    <path d="M96,96 L48,96 Q80,80 96,48 Z" fill={cornerColor} />
                    {/* Signature Ivy leaf center petal */}
                    <path
                      d="M92,8 Q92,68 8,92 Q8,32 92,8 Z"
                      fill={centerColor}
                      stroke="#0f172a"
                      strokeWidth="3"
                    />
                  </svg>
                  <span className="absolute bottom-1 right-1.5 text-[9px] font-bold text-slate-500">
                    {f.label}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap justify-center gap-1.5">
            {moveButtons.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onApplyMove(m)}
                className="px-3 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-900 hover:text-white text-xs font-mono font-bold text-slate-700 transition-colors cursor-pointer"
              >
                {m}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (type === 'skewb' && skewb) {
    const moveButtons = ['U', "U'", 'R', "R'", 'L', "L'", 'B', "B'"];
    const faces = [
      { idx: 0, label: 'U', gridCol: 2, gridRow: 1 },
      { idx: 4, label: 'L', gridCol: 1, gridRow: 2 },
      { idx: 2, label: 'F', gridCol: 2, gridRow: 2 },
      { idx: 1, label: 'R', gridCol: 3, gridRow: 2 },
      { idx: 5, label: 'B', gridCol: 4, gridRow: 2 },
      { idx: 3, label: 'D', gridCol: 2, gridRow: 3 },
    ];

    return (
      <div className="rounded-xl bg-slate-50/70 border border-slate-200/80 overflow-hidden">
        <div className="px-3 py-2 border-b border-slate-200/70 bg-white flex items-center justify-between">
          <span className="text-[11px] font-medium text-slate-500">
            Mô hình Skewb (6 tâm hình thoi + 8 góc chuẩn WCA)
          </span>
        </div>
        <div className="p-4 flex flex-col items-center gap-4">
          <div className="grid grid-cols-4 gap-2 w-full max-w-[300px]">
            {faces.map((f) => {
              const centerColor = FACE_HEX[skewb.centers[f.idx]];
              const c1 = FACE_HEX[(f.idx + skewb.axisOri[f.idx % 4]) % 6];
              const c2 = FACE_HEX[(f.idx + skewb.freeOri[f.idx % 4]) % 6];
              return (
                <div
                  key={f.label}
                  style={{ gridColumn: f.gridCol, gridRow: f.gridRow }}
                  className="aspect-square rounded-xl bg-slate-900 p-1 relative overflow-hidden border border-slate-800"
                >
                  <svg viewBox="0 0 100 100" className="w-full h-full">
                    <polygon points="0,0 50,0 0,50" fill={c1} stroke="#0f172a" strokeWidth="3" />
                    <polygon points="100,0 50,0 100,50" fill={c2} stroke="#0f172a" strokeWidth="3" />
                    <polygon points="0,100 50,100 0,50" fill={c2} stroke="#0f172a" strokeWidth="3" />
                    <polygon points="100,100 50,100 100,50" fill={c1} stroke="#0f172a" strokeWidth="3" />
                    <polygon points="50,2 98,50 50,98 2,50" fill={centerColor} stroke="#0f172a" strokeWidth="3" />
                  </svg>
                  <span className="absolute inset-0 flex items-center justify-center text-[10px] font-extrabold text-slate-900/70 pointer-events-none">
                    {f.label}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap justify-center gap-1.5">
            {moveButtons.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onApplyMove(m)}
                className="px-3 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-900 hover:text-white text-xs font-mono font-bold text-slate-700 transition-colors cursor-pointer"
              >
                {m}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return null;
};
