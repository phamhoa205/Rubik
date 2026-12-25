import React, { useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  HelpCircle,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Sparkles,
} from 'lucide-react';
import { describeMoveVi } from '../lib/cube/moves';
import { SolverStatus } from '../lib/cube/solverClient';

interface SolverPanelProps {
  isValidCube: boolean;
  isSolvedCube: boolean;
  solverStatus: SolverStatus;
  isSolving: boolean;
  solveError: string | null;
  solutionMoves: string[];
  scrambleMoves: string[];
  hasResult: boolean;
  currentStep: number;
  isPlaying: boolean;
  playSpeedMs: number;
  onSolve: () => void;
  onStepChange: (step: number) => void;
  onTogglePlay: () => void;
  onSpeedChange: (ms: number) => void;
}

const NOTATION_GUIDE = [
  { sym: 'R / L', desc: 'Mặt Phải (Đỏ) / Trái (Cam) xoay 90° theo chiều kim đồng hồ' },
  { sym: 'U / D', desc: 'Mặt Trên (Trắng) / Dưới (Vàng) xoay 90° theo chiều kim đồng hồ' },
  { sym: 'F / B', desc: 'Mặt Trước (Xanh lá) / Sau (Xanh dương) xoay 90° theo chiều kim đồng hồ' },
  { sym: "X'", desc: 'Dấu phẩy (\'): xoay NGƯỢC chiều kim đồng hồ 90°' },
  { sym: 'X2', desc: 'Số 2: xoay 180° (2 lần 90°)' },
];

export const SolverPanel: React.FC<SolverPanelProps> = ({
  isValidCube,
  isSolvedCube,
  solverStatus,
  isSolving,
  solveError,
  solutionMoves,
  scrambleMoves,
  hasResult,
  currentStep,
  isPlaying,
  playSpeedMs,
  onSolve,
  onStepChange,
  onTogglePlay,
  onSpeedChange,
}) => {
  const [copiedField, setCopiedField] = useState<'scramble' | 'solution' | null>(null);
  const [showGuide, setShowGuide] = useState(false);

  const copyText = async (text: string, field: 'scramble' | 'solution') => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // Fallback ignored
    }
  };

  const scrambleStr = scrambleMoves.join(' ');
  const solutionStr = solutionMoves.join(' ');
  const activeMove =
    currentStep > 0 && currentStep <= solutionMoves.length
      ? solutionMoves[currentStep - 1]
      : null;

  return (
    <div className="space-y-4">
      {/* Action Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Bộ giải Kociemba & Tạo lại Scramble
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Tìm lời giải tối ưu (~20 bước) và tự động đảo ngược để tạo chuỗi Scramble.
            </p>
          </div>
          <button
            type="button"
            disabled={!isValidCube || isSolving}
            onClick={onSolve}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-sm bg-sky-600 text-white hover:bg-sky-700 disabled:bg-slate-200 disabled:text-slate-400 transition-colors cursor-pointer disabled:cursor-not-allowed shadow-xs shrink-0"
          >
            {isSolving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Đang tính toán...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                Giải & Tạo Scramble
              </>
            )}
          </button>
        </div>

        {solverStatus === 'initializing' && (
          <div className="mt-3 flex items-center gap-2 text-xs text-sky-700 bg-sky-50 border border-sky-200 rounded-xl px-3 py-2">
            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            <span>
              Đang khởi tạo bảng tra cứu Kociemba ở nền (chỉ mất vài giây lần đầu, bạn vẫn có thể tô màu bình thường).
            </span>
          </div>
        )}

        {solveError && (
          <div className="mt-3 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
            {solveError}
          </div>
        )}
      </div>

      {/* Results */}
      {hasResult && isSolvedCube && solutionMoves.length === 0 ? (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 text-center">
          <p className="text-sm font-bold text-emerald-800">
            Khối Rubik đã ở trạng thái hoàn chỉnh (Solved)!
          </p>
          <p className="text-xs text-emerald-700 mt-1">
            Hãy nhập màu hoặc bấm &ldquo;Scramble ngẫu nhiên&rdquo; để bắt đầu giải.
          </p>
        </div>
      ) : hasResult ? (
        <>
          {/* Box 1: SCRAMBLE */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-sky-700 bg-sky-100 px-2 py-0.5 rounded-md">
                    Khung 1 · Scramble
                  </span>
                  <span className="text-xs text-slate-500 font-medium">
                    {scrambleMoves.length} bước
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Xoay từ khối đã giải (Trắng trên, Xanh lá trước) để quay lại đúng thế đã nhập.
                </p>
              </div>
              <button
                type="button"
                onClick={() => copyText(scrambleStr, 'scramble')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 transition-colors cursor-pointer shrink-0"
              >
                {copiedField === 'scramble' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    Đã copy
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy Scramble
                  </>
                )}
              </button>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 font-mono text-sm sm:text-base font-semibold text-slate-800 tracking-wide leading-relaxed break-words">
              {scrambleStr}
            </div>
          </div>

          {/* Box 2: SOLUTION + Step-by-step */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-md">
                    Khung 2 · Solution
                  </span>
                  <span className="text-xs text-slate-500 font-medium">
                    {solutionMoves.length} bước
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Bấm vào từng bước hoặc dùng nút Play để xem mô phỏng trực tiếp trên khối 3D.
                </p>
              </div>
              <button
                type="button"
                onClick={() => copyText(solutionStr, 'solution')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 transition-colors cursor-pointer shrink-0"
              >
                {copiedField === 'solution' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    Đã copy
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy Solution
                  </>
                )}
              </button>
            </div>

            {/* Interactive Move Chips */}
            <div className="flex flex-wrap gap-1.5 bg-slate-50 border border-slate-200 rounded-xl p-3">
              {solutionMoves.map((move, idx) => {
                const stepNum = idx + 1;
                const isCurrent = currentStep === stepNum;
                const isDone = currentStep > stepNum;
                return (
                  <button
                    key={`${move}-${idx}`}
                    type="button"
                    onClick={() => onStepChange(stepNum)}
                    className={[
                      'px-2.5 py-1 rounded-lg font-mono text-sm font-bold transition-all cursor-pointer border',
                      isCurrent
                        ? 'bg-sky-600 text-white border-sky-700 shadow-sm scale-105'
                        : isDone
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-sky-300 hover:bg-sky-50',
                    ].join(' ')}
                  >
                    {move}
                  </button>
                );
              })}
            </div>

            {/* Playback Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onStepChange(0)}
                  disabled={currentStep === 0}
                  title="Về trạng thái ban đầu"
                  className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  <SkipBack className="w-4 h-4 text-slate-700" />
                </button>
                <button
                  type="button"
                  onClick={() => onStepChange(Math.max(0, currentStep - 1))}
                  disabled={currentStep === 0}
                  title="Bước trước"
                  className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Trước
                </button>
                <button
                  type="button"
                  onClick={onTogglePlay}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold cursor-pointer shadow-xs"
                >
                  {isPlaying ? (
                    <>
                      <Pause className="w-4 h-4" />
                      Tạm dừng
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4" />
                      {currentStep >= solutionMoves.length ? 'Phát lại' : 'Play'}
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onStepChange(Math.min(solutionMoves.length, currentStep + 1))
                  }
                  disabled={currentStep >= solutionMoves.length}
                  title="Bước sau"
                  className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  Sau
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onStepChange(solutionMoves.length)}
                  disabled={currentStep >= solutionMoves.length}
                  title="Đi tới bước cuối"
                  className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  <SkipForward className="w-4 h-4 text-slate-700" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-600">
                  Bước {currentStep}/{solutionMoves.length}
                </span>
                <select
                  value={playSpeedMs}
                  onChange={(e) => onSpeedChange(Number(e.target.value))}
                  aria-label="Tốc độ mô phỏng"
                  className="text-xs border border-slate-200 rounded-lg px-2 py-1.5 bg-white text-slate-700 font-medium"
                >
                  <option value={1200}>Chậm (1.2s)</option>
                  <option value={750}>Vừa (0.75s)</option>
                  <option value={400}>Nhanh (0.4s)</option>
                </select>
              </div>
            </div>

            {/* Active Move Description */}
            <div className="rounded-xl bg-sky-50 border border-sky-200 px-3.5 py-2.5 flex items-center justify-between gap-3">
              {activeMove ? (
                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 rounded-xl bg-sky-600 text-white font-mono text-lg font-extrabold flex items-center justify-center shrink-0 shadow-xs">
                    {activeMove}
                  </span>
                  <div>
                    <div className="text-xs font-bold text-sky-900">
                      Bước {currentStep}: {activeMove}
                    </div>
                    <div className="text-xs text-sky-800 mt-0.5">
                      {describeMoveVi(activeMove)}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-xs text-sky-800">
                  Đang ở <strong>trạng thái ban đầu</strong>. Bấm <strong>Sau</strong> hoặc{' '}
                  <strong>Play</strong> để bắt đầu xem từng bước xoay.
                </div>
              )}
              {currentStep > 0 && (
                <button
                  type="button"
                  onClick={() => onStepChange(0)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:text-sky-900 cursor-pointer shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset bước
                </button>
              )}
            </div>

            {/* Collapsible Notation Reference */}
            <div className="border-t border-slate-100 pt-2">
              <button
                type="button"
                onClick={() => setShowGuide((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                {showGuide ? 'Ẩn hướng dẫn ký hiệu xoay' : 'Xem hướng dẫn ký hiệu xoay (R, R\', R2...)'}
              </button>
              {showGuide && (
                <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5 bg-slate-50 rounded-xl p-3 border border-slate-200">
                  {NOTATION_GUIDE.map((item) => (
                    <div key={item.sym} className="text-xs text-slate-600">
                      <span className="font-mono font-bold text-slate-900 mr-1.5">
                        {item.sym}:
                      </span>
                      {item.desc}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      ) : (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center">
          <Sparkles className="w-8 h-8 text-sky-400 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-700">
            Chưa có kết quả cho trạng thái hiện tại
          </p>
          <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
            Sau khi tô đủ màu hợp lệ (hoặc bấm Scramble ngẫu nhiên), hãy nhấn{' '}
            <strong>&ldquo;Giải & Tạo Scramble&rdquo;</strong> để nhận chuỗi đảo ngược và hướng dẫn giải từng bước.
          </p>
        </div>
      )}
    </div>
  );
};
