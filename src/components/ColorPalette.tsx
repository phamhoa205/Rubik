import React from 'react';
import { COLOR_META, Face, PALETTE_ORDER } from '../lib/cube/constants';

interface ColorPaletteProps {
  selectedColor: Face;
  onSelectColor: (color: Face) => void;
  colorCounts: Record<Face, number>;
}

export const ColorPalette: React.FC<ColorPaletteProps> = ({
  selectedColor,
  onSelectColor,
  colorCounts,
}) => {
  return (
    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
      {PALETTE_ORDER.map((face) => {
        const meta = COLOR_META[face];
        const count = colorCounts[face];
        const isSelected = selectedColor === face;
        const countBadgeClass =
          count === 9
            ? 'bg-emerald-100 text-emerald-700 border-emerald-200'
            : count > 9
            ? 'bg-rose-100 text-rose-700 border-rose-200'
            : 'bg-amber-100 text-amber-800 border-amber-200';

        return (
          <button
            key={face}
            type="button"
            onClick={() => onSelectColor(face)}
            className={[
              'flex flex-col items-center gap-1.5 p-2 rounded-xl border transition-all cursor-pointer',
              isSelected
                ? 'bg-sky-50 border-sky-500 ring-2 ring-sky-200 shadow-sm'
                : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50',
            ].join(' ')}
          >
            <div className="flex items-center gap-1.5">
              <span
                style={{ backgroundColor: meta.hex }}
                className={`w-6 h-6 rounded-md border shadow-xs flex items-center justify-center text-[11px] font-bold ${
                  face === 'U' ? 'border-slate-300' : 'border-black/15'
                } ${meta.textClass}`}
              >
                {face}
              </span>
            </div>
            <span className="text-xs font-semibold text-slate-700 leading-none">
              {meta.nameVi}
            </span>
            <span
              className={`text-[11px] font-bold px-1.5 py-0.5 rounded-full border leading-none ${countBadgeClass}`}
            >
              {count}/9
            </span>
          </button>
        );
      })}
    </div>
  );
};
