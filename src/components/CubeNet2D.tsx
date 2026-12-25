import React, { useEffect, useState } from 'react';
import {
  COLOR_META,
  CORNERS,
  EDGES,
  FACE_OFFSET,
  Face,
  StickerColor,
} from '../lib/cube/constants';

interface CubeNet2DProps {
  facelets: StickerColor[];
  selectedColor: Face;
  onPaintSticker: (index: number) => void;
  readOnly?: boolean;
  showSpeffz?: boolean;
}

const SPEFFZ_BY_INDEX: Record<number, string> = {};
for (const e of EDGES) {
  SPEFFZ_BY_INDEX[e.indices[0]] = e.speffz[0];
  SPEFFZ_BY_INDEX[e.indices[1]] = e.speffz[1];
}
for (const c of CORNERS) {
  SPEFFZ_BY_INDEX[c.indices[0]] = c.speffz[0];
  SPEFFZ_BY_INDEX[c.indices[1]] = c.speffz[1];
  SPEFFZ_BY_INDEX[c.indices[2]] = c.speffz[2];
}

const FACE_SHORT: Record<Face, string> = {
  U: 'U · Trắng',
  L: 'L · Cam',
  F: 'F · Xanh lá',
  R: 'R · Đỏ',
  B: 'B · Xanh dương',
  D: 'D · Vàng',
};

export const CubeNet2D: React.FC<CubeNet2DProps> = ({
  facelets,
  onPaintSticker,
  readOnly = false,
  showSpeffz = false,
}) => {
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    const handleUp = () => setIsDragging(false);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, []);

  const renderFace = (face: Face) => {
    const base = FACE_OFFSET[face];
    return (
      <div className="flex flex-col items-center gap-0.5 w-full min-w-0">
        <div className="w-full grid grid-cols-3 gap-[3px] p-1 rounded-lg bg-slate-200/85 border border-slate-300/80 shadow-inner">
          {Array.from({ length: 9 }).map((_, localIdx) => {
            const globalIdx = base + localIdx;
            const isCenter = localIdx === 4;
            const colorCode = facelets[globalIdx] ?? 'X';
            const meta = COLOR_META[colorCode];
            const speffz = SPEFFZ_BY_INDEX[globalIdx];

            return (
              <button
                key={globalIdx}
                type="button"
                disabled={isCenter || readOnly}
                title={
                  isCenter
                    ? `Tâm mặt ${face} (${meta.nameVi}) — Cố định`
                    : `Mặt ${face} ô ${localIdx + 1}${speffz ? ` · Speffz ${speffz}` : ''}`
                }
                onPointerDown={(e) => {
                  if (isCenter || readOnly) return;
                  e.preventDefault();
                  setIsDragging(true);
                  onPaintSticker(globalIdx);
                }}
                onPointerEnter={() => {
                  if (isDragging && !isCenter && !readOnly) {
                    onPaintSticker(globalIdx);
                  }
                }}
                style={{ backgroundColor: meta.hex }}
                className={[
                  'sticker-cell relative w-full aspect-square rounded-[4px] border flex items-center justify-center select-none font-bold leading-none',
                  colorCode === 'U' ? 'border-slate-300' : 'border-black/15',
                  isCenter
                    ? 'cursor-default ring-1 ring-inset ring-black/15'
                    : readOnly
                    ? 'cursor-default'
                    : 'cursor-pointer active:scale-95',
                ].join(' ')}
              >
                {isCenter ? (
                  <span className={`text-[10px] sm:text-[11px] font-extrabold ${meta.textClass}`}>
                    {face}
                  </span>
                ) : showSpeffz && speffz ? (
                  <span className={`text-[9px] sm:text-[10px] font-bold opacity-80 ${meta.textClass}`}>
                    {speffz}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
        <span className="text-[9px] sm:text-[10px] font-medium text-slate-500 truncate max-w-full">
          {FACE_SHORT[face]}
        </span>
      </div>
    );
  };

  return (
    <div className="w-full">
      <div className="grid grid-cols-4 gap-1.5 sm:gap-2 w-full max-w-[390px] mx-auto">
        {/* Row 1: U */}
        <div />
        <div>{renderFace('U')}</div>
        <div />
        <div />

        {/* Row 2: L, F, R, B */}
        <div>{renderFace('L')}</div>
        <div>{renderFace('F')}</div>
        <div>{renderFace('R')}</div>
        <div>{renderFace('B')}</div>

        {/* Row 3: D */}
        <div />
        <div>{renderFace('D')}</div>
        <div />
        <div />
      </div>
    </div>
  );
};
