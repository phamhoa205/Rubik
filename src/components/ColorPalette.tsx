import React from 'react';
import { COLOR_META, Face, PALETTE_ORDER } from '../lib/cube/constants';

interface ColorPaletteProps {
  selectedColor: Face;
  onSelectColor: (color: Face) => void;
  colorCounts: Record<Face, number>;
  expectedPerColor?: number;
}

export const ColorPalette: React.FC<ColorPaletteProps> = ({
  selectedColor,
  onSelectColor,
  colorCounts,
  expectedPerColor = 9,
}) => {
  return (
    <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
      {PALETTE_ORDER.map((face) => {
        const meta = COLOR_META[face];
        const count = colorCounts[face];
        const isSelected = selectedColor === face;
        const isExact = count === expectedPerColor;
        const isOver = count > expectedPerColor;

        return (
          <button
            key={face}
            type="button"
            onClick={() => onSelectColor(face)}
            className={[
              'flex flex-col items-center gap-1 py-2 px-1.5 rounded-lg border transition-all cursor-pointer',
              isSelected
                ? 'bg-slate-900 border-slate-900 text-white'
                : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50',
            ].join(' ')}
          >
            <span
              style={{ backgroundColor: meta.hex }}
              className={`w-5 h-5 rounded-md border flex items-center justify-center text-[10px] font-bold ${
                face === 'U' ? 'border-slate-300' : 'border-black/15'
              } ${meta.textClass}`}
            >
              {face}
            </span>
            <span className="text-[11px] font-semibold leading-none">{meta.nameVi}</span>
            <span
              className={[
                'text-[10px] font-mono font-semibold leading-none',
                isSelected
                  ? isExact
                    ? 'text-emerald-300'
                    : isOver
                    ? 'text-rose-300'
                    : 'text-slate-300'
                  : isExact
                  ? 'text-emerald-600'
                  : isOver
                  ? 'text-rose-600'
                  : 'text-slate-400',
              ].join(' ')}
            >
              {count}/{expectedPerColor}
            </span>
          </button>
        );
      })}
    </div>
  );
};
