import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Lightbulb,
  Sparkles,
  Target,
} from 'lucide-react';
import { BldEdgeTrace } from '../lib/cube/bld';

interface CycleBreakGuideProps {
  edges: BldEdgeTrace;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onHighlightCb: (active: boolean) => void;
}

const QUICK_COMPARE = [
  { pos: 'UB (A)', setup: 'M2 / R U R\'', priority: 'Ưu tiên #1', note: 'Mặt U, dễ nhìn nhất' },
  { pos: 'UL (D)', setup: "L' (hoặc đối diện UR)", priority: 'Ưu tiên #2', note: 'Mặt U, cực nhanh' },
  { pos: 'FL (L)', setup: "L' (1 bước)", priority: 'Ưu tiên #3', note: 'Mặt F, không cần lật' },
  { pos: 'FR (J)', setup: "d2 L' (ngắn)", priority: 'Ưu tiên #4', note: 'Mặt F, dễ quan sát' },
];

export const CycleBreakGuide: React.FC<CycleBreakGuideProps> = ({
  edges,
  isExpanded,
  onToggleExpand,
  onHighlightCb,
}) => {
  const [showTooltip, setShowTooltip] = useState(false);

  // Detect first actual Cycle Break in current Edges trace
  const firstCbIdx = edges.targets.findIndex((t) => t.isCycleBreak);
  const firstCb = firstCbIdx !== -1 ? edges.targets[firstCbIdx] : null;
  const prevBeforeCb = firstCbIdx > 0 ? edges.targets[firstCbIdx - 1] : null;

  const cbNotation = firstCb ? firstCb.notation : 'UB';
  const cbSpeffz = firstCb ? firstCb.speffz : 'A';
  const isOnUFace = cbNotation.startsWith('U');

  // Count all Cycle Breaks in current trace
  const cbCount = edges.targets.filter((t) => t.isCycleBreak).length;

  return (
    <div
      onMouseEnter={() => firstCb && onHighlightCb(true)}
      onMouseLeave={() => onHighlightCb(false)}
      className="rounded-xl bg-[#EFF6FF] border border-blue-200 overflow-hidden transition-all"
    >
      {/* Header Bar */}
      <div className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-7 h-7 rounded-lg bg-amber-100 border border-amber-300 text-amber-600 flex items-center justify-center shrink-0 shadow-2xs">
            <Lightbulb className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <h4 className="text-xs sm:text-[13px] font-bold text-blue-950">
                Tại sao chọn {cbNotation} &amp; Mẹo phá vòng lặp (Cycle Break) tối ưu
              </h4>
              {firstCb && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-500 text-white text-[10px] font-extrabold tracking-wide">
                  CB {cbNotation} ({cbSpeffz})
                </span>
              )}
            </div>
            {firstCb ? (
              <p className="text-[11px] text-blue-700/90 mt-0.5">
                Phát hiện {cbCount} lần phá vòng ở trạng thái này — lần đầu tại{' '}
                <strong className="font-mono">
                  {cbNotation} ({cbSpeffz})
                </strong>
                {prevBeforeCb
                  ? ` ngay sau khi con chạy về buffer (sau ${prevBeforeCb.notation}).`
                  : ' ngay từ bước đầu (buffer đã chứa viên của chính nó).'}
              </p>
            ) : (
              <p className="text-[11px] text-blue-700/80 mt-0.5">
                Trạng thái hiện tại không cần phá vòng lặp — xem mẹo để áp dụng cho các scramble có Cycle Break.
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Quick 3BLD Tip Tooltip Badge */}
          <div
            className="relative"
            onMouseEnter={() => setShowTooltip(true)}
            onMouseLeave={() => setShowTooltip(false)}
          >
            <button
              type="button"
              onClick={() => setShowTooltip((v) => !v)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-amber-100/90 hover:bg-amber-200/80 text-amber-900 border border-amber-300/80 transition-colors cursor-pointer"
            >
              <Sparkles className="w-3 h-3 text-amber-600" />
              Mẹo nhanh 3BLD
            </button>
            {showTooltip && (
              <div className="absolute right-0 bottom-full mb-1.5 z-30 w-64 sm:w-72 rounded-xl bg-slate-900 text-white text-[11px] leading-relaxed px-3 py-2 shadow-lg border border-slate-700 pointer-events-none">
                <div className="font-bold text-amber-300 mb-0.5">Quy tắc vàng 3BLD:</div>
                Speffz A → D → L → J | Tránh Flipped | Chọn mặt U/F
              </div>
            )}
          </div>

          {/* Toggle Expand/Collapse */}
          <button
            type="button"
            onClick={onToggleExpand}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white hover:bg-blue-100/60 text-blue-800 border border-blue-200 transition-colors cursor-pointer"
          >
            {isExpanded ? (
              <>
                Thu gọn
                <ChevronUp className="w-3.5 h-3.5" />
              </>
            ) : (
              <>
                Xem hướng dẫn chi tiết
                <ChevronDown className="w-3.5 h-3.5" />
              </>
            )}
          </button>
        </div>
      </div>

      {/* Collapsible 2-Column Content */}
      {isExpanded && (
        <div className="px-3.5 pb-3.5 pt-2 border-t border-blue-200/70 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Column 1: Why choose UB (or current CB piece)? */}
            <div className="bg-white/90 rounded-xl border border-blue-100 p-3 space-y-2 shadow-2xs">
              <div className="flex items-start gap-2">
                <HelpCircle className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <div>
                  <h5 className="text-xs font-bold text-slate-900">
                    Tại sao chọn {cbNotation} khi con chạy về ngay
                    {prevBeforeCb ? ` (sau ${prevBeforeCb.notation})` : ''}?
                  </h5>
                  <p className="text-[11px] font-medium text-blue-700">
                    Lý do chọn vị trí phá vòng đầu tiên
                  </p>
                </div>
              </div>

              <ul className="space-y-1.5 text-[11.5px] leading-relaxed text-slate-700">
                <li className="flex gap-1.5">
                  <span className="font-bold text-blue-600 shrink-0">•</span>
                  <span>
                    <strong className="text-slate-900">Về toán học:</strong> Chọn bất kỳ viên chưa
                    giải nào (<span className="font-mono font-semibold">UB, DL, FD, FU, UL...</span>)
                    đều hoàn toàn hợp lệ và đưa về cùng một kết quả. Bạn chọn viên nào cũng được!
                  </span>
                </li>
                <li className="flex gap-1.5">
                  <span className="font-bold text-blue-600 shrink-0">•</span>
                  <span>
                    <strong className="text-slate-900">Tại sao lại là {cbNotation}?</strong> Vì{' '}
                    <span className="font-mono font-bold text-amber-800 bg-amber-100 px-1 rounded">
                      {cbNotation}
                    </span>{' '}
                    là vị trí chưa giải đầu tiên theo thứ tự bảng chữ cái Speffz (chữ{' '}
                    <strong className="font-mono text-sky-700">{cbSpeffz}</strong>). Quy tắc nhất
                    quán (luôn lấy chữ cái đầu tiên chưa giải từ A → X) giúp người chơi phản xạ tức
                    thì, không tốn tài nguyên bộ não để đắn đo chọn viên.
                  </span>
                </li>
                <li className="flex gap-1.5">
                  <span className="font-bold text-blue-600 shrink-0">•</span>
                  <span>
                    <strong className="text-slate-900">Mặt U dễ quan sát nhất:</strong>{' '}
                    {isOnUFace
                      ? `${cbNotation} nằm ngay trên đỉnh mặt U, dễ nhìn thấy trực tiếp mà không cần lật tìm ở các mặt khuất.`
                      : `Các vị trí như UB nằm ngay trên đỉnh mặt U, dễ nhìn thấy trực tiếp mà không cần lật tìm ở các mặt khuất (ở thế này các viên mặt U trước ${cbNotation} đã được đi qua hoặc đã giải sẵn).`}
                  </span>
                </li>
              </ul>
            </div>

            {/* Column 2: Tips to minimize cycle breaks */}
            <div className="bg-white/90 rounded-xl border border-blue-100 p-3 space-y-2 shadow-2xs">
              <div className="flex items-start gap-2">
                <Target className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <h5 className="text-xs font-bold text-slate-900">
                    Mẹo phá vòng để ít gặp con chạy về chỗ cũ nhất
                  </h5>
                  <p className="text-[11px] font-medium text-amber-700">
                    Chiến thuật chọn viên khi bị ngắt vòng
                  </p>
                </div>
              </div>

              <ul className="space-y-1.5 text-[11.5px] leading-relaxed text-slate-700">
                <li className="flex gap-1.5">
                  <span className="font-bold text-amber-600 shrink-0">•</span>
                  <span>
                    <strong className="text-slate-900">Ưu tiên thứ tự Speffz cố định:</strong> Luôn
                    kiểm tra{' '}
                    <span className="font-mono font-semibold text-slate-900">
                      UB (A) → UL (D) → FL (L) → FR (J)...
                    </span>{' '}
                    Nếu UB đã giải, lấy ngay viên chưa giải kế tiếp theo thứ tự.
                  </span>
                </li>
                <li className="flex gap-1.5">
                  <span className="font-bold text-amber-600 shrink-0">•</span>
                  <span>
                    <strong className="text-slate-900">Tuyệt đối tránh viên bị lật (Flipped):</strong>{' '}
                    Không được phá vòng vào viên đang đúng vị trí nhưng bị lật tại chỗ. Nếu chọn viên
                    đó, con chạy sẽ lập tức bị bắn về nhà sau đúng 1 bước, lãng phí thêm{' '}
                    <strong className="text-rose-700">+2 targets</strong> vô ích.
                    {edges.flippedEdges.length > 0 && (
                      <span className="inline-block ml-1 px-1.5 py-0.5 rounded bg-purple-100 text-purple-800 font-mono text-[10px] font-bold">
                        Tránh: {edges.flippedEdges.map((f) => f.name).join(', ')}
                      </span>
                    )}
                  </span>
                </li>
                <li className="flex gap-1.5">
                  <span className="font-bold text-amber-600 shrink-0">•</span>
                  <span>
                    <strong className="text-slate-900">Ưu tiên tầng U / F:</strong> Chọn các viên có
                    setup moves siêu ngắn trong Old Pochmann:{' '}
                    <span className="font-mono font-semibold">UB</span> (chỉ là{' '}
                    <span className="font-mono">M2</span>),{' '}
                    <span className="font-mono font-semibold">UL</span> (
                    <span className="font-mono">L&apos;</span>),{' '}
                    <span className="font-mono font-semibold">FR</span>. Thao tác nhanh, khó xoay nhầm.
                  </span>
                </li>
                <li className="flex gap-1.5">
                  <span className="font-bold text-amber-600 shrink-0">•</span>
                  <span>
                    <strong className="text-slate-900">Toán học về độ dài vòng lặp:</strong> Số vòng
                    lặp do thế trộn ban đầu quyết định. Nếu bạn liếc thấy một viên thuộc cụm vòng lặp
                    dài (ví dụ UL thuộc vòng 6 viên chưa giải), phá vòng vào đó sẽ đi được nhiều viên
                    nhất trước khi con chạy về lại.
                  </span>
                </li>
              </ul>
            </div>
          </div>

          {/* Compact Reference Table */}
          <div className="bg-white/80 rounded-xl border border-blue-100 p-2.5">
            <div className="flex flex-wrap items-center justify-between gap-1 mb-1.5">
              <span className="text-[11px] font-bold text-blue-900">
                Bảng tra nhanh vị trí phá vòng ưu tiên (Old Pochmann)
              </span>
              <span className="text-[10.5px] font-semibold text-amber-800 bg-amber-100/80 px-2 py-0.5 rounded-full">
                Quy tắc vàng: Speffz A → D → L → J · Tránh Flipped · Chọn mặt U/F
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {QUICK_COMPARE.map((row) => {
                const isActive = firstCb && row.pos.startsWith(cbNotation);
                return (
                  <div
                    key={row.pos}
                    className={[
                      'rounded-lg px-2 py-1.5 border text-[11px]',
                      isActive
                        ? 'bg-amber-50 border-amber-300 ring-1 ring-amber-200'
                        : 'bg-slate-50/80 border-slate-200/80',
                    ].join(' ')}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono font-extrabold text-slate-900">{row.pos}</span>
                      <span className="text-[10px] font-bold text-sky-700">{row.priority}</span>
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5 truncate" title={row.note}>
                      {row.note}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
