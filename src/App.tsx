import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookmarkPlus,
  Box,
  Camera,
  CheckCircle2,
  Compass,
  Eraser,
  EyeOff,
  History,
  Loader2,
  RotateCcw,
  Shuffle,
  Sparkles,
} from 'lucide-react';
import {
  createEmptyFacelets,
  createSolvedFacelets,
  Face,
  faceletsToString,
  StickerColor,
  stringToFacelets,
} from './lib/cube/constants';
import {
  applyMoves,
  generateRandomScramble,
  invertMove,
  invertMoves,
  parseMoves,
} from './lib/cube/moves';
import { validateCube } from './lib/cube/validator';
import { solverClient, SolverStatus } from './lib/cube/solverClient';
import {
  addHistoryEntry,
  clearHistory,
  deleteHistoryEntry,
  loadHistory,
  SavedCubeEntry,
} from './lib/storage';
import { AnimatedMove, Cube3D } from './components/Cube3D';
import { CameraScannerModal } from './components/CameraScannerModal';
import { ColorPalette } from './components/ColorPalette';
import { SolverPanel } from './components/SolverPanel';
import { BldPanel } from './components/BldPanel';
import { HistoryPanel } from './components/HistoryPanel';

const CURRENT_STATE_KEY = 'rubik_3bld_studio_current_v1';
const SOLVED_STR = faceletsToString(createSolvedFacelets());

type ActiveTab = 'solver' | 'bld' | 'history';

function loadInitialFacelets(): StickerColor[] {
  try {
    const saved = localStorage.getItem(CURRENT_STATE_KEY);
    if (saved && saved.length === 54) {
      return stringToFacelets(saved);
    }
  } catch {
    // ignore
  }
  return createSolvedFacelets();
}

export function App() {
  const [facelets, setFacelets] = useState<StickerColor[]>(loadInitialFacelets);
  const [selectedColor, setSelectedColor] = useState<Face>('U');
  const [activeTab, setActiveTab] = useState<ActiveTab>('solver');
  const [showSpeffzOnNet, setShowSpeffzOnNet] = useState(false);
  const [isCameraOpen, setIsCameraOpen] = useState(false);

  // Solver state
  const [solverStatus, setSolverStatus] = useState<SolverStatus>(solverClient.getStatus());
  const [isSolving, setIsSolving] = useState(false);
  const [solveError, setSolveError] = useState<string | null>(null);
  const [solutionMoves, setSolutionMoves] = useState<string[]>([]);
  const [scrambleMoves, setScrambleMoves] = useState<string[]>([]);
  const [hasResult, setHasResult] = useState(false);

  // Step-by-step simulation
  const [currentStep, setCurrentStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playSpeedMs, setPlaySpeedMs] = useState(750);
  const [animatedMove, setAnimatedMove] = useState<AnimatedMove | null>(null);

  // History
  const [history, setHistory] = useState<SavedCubeEntry[]>(() => loadHistory());
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 2400);
  }, []);

  // Init Kociemba solver in Web Worker on mount
  useEffect(() => {
    const unsub = solverClient.subscribe((status) => {
      setSolverStatus(status);
    });
    solverClient.init();
    return unsub;
  }, []);

  // Persist current facelets so reload never loses user's painted cube
  useEffect(() => {
    try {
      localStorage.setItem(CURRENT_STATE_KEY, faceletsToString(facelets));
    } catch {
      // ignore
    }
  }, [facelets]);

  // Step-by-step playback timer
  useEffect(() => {
    if (!isPlaying) return;
    if (currentStep >= solutionMoves.length) {
      setIsPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      const nextStep = currentStep + 1;
      const move = solutionMoves[nextStep - 1];
      if (move) {
        setAnimatedMove({ move, nonce: Date.now() + Math.random() });
      }
      setCurrentStep(nextStep);
      if (nextStep >= solutionMoves.length) {
        setIsPlaying(false);
      }
    }, playSpeedMs);
    return () => window.clearTimeout(timer);
  }, [isPlaying, currentStep, solutionMoves, playSpeedMs]);

  const validation = useMemo(() => validateCube(facelets), [facelets]);
  const faceletsStr = useMemo(() => faceletsToString(facelets), [facelets]);
  const isSolvedCube = faceletsStr === SOLVED_STR;

  // Displayed facelets (shows animated step preview if currentStep > 0)
  const displayedFacelets = useMemo(() => {
    if (!hasResult || currentStep === 0 || solutionMoves.length === 0) {
      return facelets;
    }
    const applied = solutionMoves.slice(0, currentStep).join(' ');
    return applyMoves(facelets, applied);
  }, [facelets, hasResult, currentStep, solutionMoves]);

  const clearSolverOutput = useCallback(() => {
    setHasResult(false);
    setSolutionMoves([]);
    setScrambleMoves([]);
    setCurrentStep(0);
    setIsPlaying(false);
    setSolveError(null);
  }, []);

  const handlePaintSticker = useCallback(
    (index: number) => {
      setFacelets((prev) => {
        if (prev[index] === selectedColor) return prev;
        const next = prev.slice();
        next[index] = selectedColor;
        return next;
      });
      clearSolverOutput();
    },
    [selectedColor, clearSolverOutput]
  );

  const handleSetSolved = () => {
    setFacelets(createSolvedFacelets());
    clearSolverOutput();
  };

  const handleResetGray = () => {
    setFacelets(createEmptyFacelets());
    clearSolverOutput();
  };

  const handleRandomScramble = () => {
    const scr = generateRandomScramble(20);
    const next = applyMoves(createSolvedFacelets(), scr);
    setFacelets(next);
    clearSolverOutput();
    showToast('Đã tạo thế Rubik ngẫu nhiên (20 bước)');
  };

  const handleSolve = async () => {
    if (!validation.valid) return;
    setIsSolving(true);
    setSolveError(null);
    setCurrentStep(0);
    setIsPlaying(false);

    try {
      const sol = await solverClient.solve(faceletsStr);
      const solMoves = parseMoves(sol);
      const scrStr = invertMoves(sol);
      const scrMoves = parseMoves(scrStr);

      setSolutionMoves(solMoves);
      setScrambleMoves(scrMoves);
      setHasResult(true);

      // Save to history automatically if non-solved
      if (solMoves.length > 0) {
        setHistory((prev) => {
          // Avoid duplicate top entry for the exact same facelets
          if (prev[0]?.facelets === faceletsStr) return prev;
          return addHistoryEntry(prev, {
            label: `Thế Rubik (${solMoves.length} bước)`,
            facelets: faceletsStr,
            scramble: scrStr,
            solution: sol,
          });
        });
      }
    } catch (err) {
      setSolveError(err instanceof Error ? err.message : 'Không thể giải trạng thái này.');
    } finally {
      setIsSolving(false);
    }
  };

  const handleSaveManualHistory = () => {
    const scrStr = scrambleMoves.length > 0 ? scrambleMoves.join(' ') : undefined;
    const solStr = solutionMoves.length > 0 ? solutionMoves.join(' ') : undefined;
    setHistory((prev) =>
      addHistoryEntry(prev, {
        label: isSolvedCube
          ? 'Trạng thái hoàn chỉnh'
          : scrStr
          ? `Đã lưu (${scrambleMoves.length} bước)`
          : 'Thế Rubik đã nhập',
        facelets: faceletsStr,
        scramble: scrStr,
        solution: solStr,
      })
    );
    showToast('Đã lưu trạng thái hiện tại vào lịch sử');
  };

  const handleLoadHistory = (entry: SavedCubeEntry) => {
    setFacelets(stringToFacelets(entry.facelets));
    setCurrentStep(0);
    setIsPlaying(false);
    setSolveError(null);
    if (entry.solution) {
      const solMoves = parseMoves(entry.solution);
      const scrMoves = parseMoves(entry.scramble || invertMoves(entry.solution));
      setSolutionMoves(solMoves);
      setScrambleMoves(scrMoves);
      setHasResult(true);
    } else {
      clearSolverOutput();
    }
    setActiveTab('solver');
    showToast('Đã mở lại trạng thái từ lịch sử');
  };

  const handleStepChange = useCallback(
    (nextStep: number) => {
      setIsPlaying(false);
      if (nextStep === currentStep + 1 && solutionMoves[nextStep - 1]) {
        setAnimatedMove({
          move: solutionMoves[nextStep - 1],
          nonce: Date.now() + Math.random(),
        });
      } else if (nextStep === currentStep - 1 && solutionMoves[currentStep - 1]) {
        setAnimatedMove({
          move: invertMove(solutionMoves[currentStep - 1]),
          nonce: Date.now() + Math.random(),
        });
      } else {
        setAnimatedMove(null);
      }
      setCurrentStep(nextStep);
    },
    [currentStep, solutionMoves]
  );

  const handleTogglePlay = () => {
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    if (currentStep >= solutionMoves.length) {
      setAnimatedMove(null);
      setCurrentStep(0);
    }
    setIsPlaying(true);
  };

  const isPreviewMode = hasResult && currentStep > 0;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col overflow-x-hidden pb-6">
      {/* Top Navbar - Full Width */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="w-full px-3 sm:px-4 h-13 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-sky-500 to-blue-600 text-white flex items-center justify-center shadow-xs shrink-0">
              <Box className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-extrabold tracking-tight text-slate-900 truncate">
                Rubik 3x3 Solver &amp; 3BLD Studio
              </h1>
              <p className="text-[11px] text-slate-500 hidden md:block leading-none mt-0.5">
                Giải Kociemba · Tạo lại Scramble · Dò đường bịt mắt Old Pochmann
              </p>
            </div>
          </div>

          {/* Solver Status Pill */}
          <div className="flex items-center gap-2 shrink-0">
            {solverStatus === 'ready' ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span className="hidden sm:inline">Kociemba sẵn sàng</span>
                <span className="sm:hidden">Sẵn sàng</span>
              </span>
            ) : solverStatus === 'error' ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                <AlertCircle className="w-3.5 h-3.5" />
                Lỗi solver
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-sky-50 text-sky-700 border border-sky-200">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span className="hidden sm:inline">Đang khởi tạo solver...</span>
                <span className="sm:hidden">Khởi tạo...</span>
              </span>
            )}
          </div>
        </div>
      </header>

      {/* Main Content - Full Screen Edge-to-Edge */}
      <main className="w-full flex-1">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 sm:gap-3 p-2 sm:p-3 items-start">
          {/* LEFT COLUMN: 3D Cube (Top) + Compact 2D Net (Below) + Palette + Validation */}
          <section className="lg:col-span-5 space-y-2.5">
            <div className="bg-white rounded-xl border border-slate-200 p-3 shadow-xs space-y-3">
              {/* Orientation Guide Banner */}
              <div className="flex flex-wrap items-center justify-between gap-1.5 bg-sky-50/80 border border-sky-200/80 rounded-lg px-2.5 py-1.5">
                <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-sky-900">
                  <Compass className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                  <span>
                    Cầm khối: <strong>Trắng (U) trên</strong> · <strong>Xanh lá (F) trước</strong>
                  </span>
                </div>
                <span className="text-[11px] font-medium text-sky-700">
                  Chọn màu bên dưới rồi chạm lên khối 3D
                </span>
              </div>

              {/* Preview mode banner */}
              {isPreviewMode && (
                <div className="flex items-center justify-between gap-2 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5 text-xs text-amber-900">
                  <span className="font-semibold">
                    Đang mô phỏng bước {currentStep}/{solutionMoves.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setCurrentStep(0);
                      setIsPlaying(false);
                    }}
                    className="font-bold text-amber-800 hover:text-amber-950 underline cursor-pointer shrink-0"
                  >
                    Quay lại trạng thái nhập
                  </button>
                </div>
              )}

              {/* Interactive 3D Rubik's Cube */}
              <Cube3D
                facelets={displayedFacelets}
                onPaintSticker={handlePaintSticker}
                readOnly={isPreviewMode}
                showSpeffz={showSpeffzOnNet}
                animatedMove={animatedMove}
              />

              {/* Color Palette */}
              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700">
                    Bảng màu &amp; Bộ đếm (mỗi màu đúng 9 ô)
                  </span>
                  {validation.missingCount > 0 && (
                    <span className="text-[11px] font-semibold text-slate-500">
                      Còn {validation.missingCount} ô trống
                    </span>
                  )}
                </div>
                <ColorPalette
                  selectedColor={selectedColor}
                  onSelectColor={setSelectedColor}
                  colorCounts={validation.colorCounts}
                />
              </div>

              {/* Quick Actions */}
              <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => setIsCameraOpen(true)}
                  className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white shadow-xs transition-colors cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5 shrink-0" />
                  Quét Camera
                </button>
                <button
                  type="button"
                  onClick={handleRandomScramble}
                  className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-semibold bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 transition-colors cursor-pointer"
                >
                  <Shuffle className="w-3.5 h-3.5 shrink-0" />
                  Scramble ngẫu nhiên
                </button>
                <button
                  type="button"
                  onClick={handleSetSolved}
                  className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-semibold bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                  Hoàn chỉnh
                </button>
                <button
                  type="button"
                  onClick={handleResetGray}
                  className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-semibold bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 transition-colors cursor-pointer"
                >
                  <Eraser className="w-3.5 h-3.5 shrink-0" />
                  Xóa màu
                </button>
                <button
                  type="button"
                  onClick={handleSaveManualHistory}
                  className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-semibold bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 transition-colors cursor-pointer sm:ml-auto"
                >
                  <BookmarkPlus className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                  Lưu thế này
                </button>
              </div>
            </div>

            {/* Real-time Validation Card */}
            {validation.valid ? (
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2.5 flex items-center gap-2 text-xs font-semibold text-emerald-800">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  Trạng thái Rubik hợp lệ (đủ 9 ô mỗi màu, hợp lệ về cạnh, góc &amp; hoán vị).
                </span>
              </div>
            ) : (
              <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 space-y-1">
                <div className="flex items-center gap-2 text-xs font-bold text-rose-800">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  Trạng thái Rubik chưa hợp lệ ({validation.errors.length} lỗi):
                </div>
                <ul className="list-disc list-inside text-xs text-rose-700 space-y-0.5">
                  {validation.errors.map((err, idx) => (
                    <li key={idx}>{err}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* RIGHT COLUMN: Tabs (Solver / 3BLD / History) */}
          <section className="lg:col-span-7 space-y-2.5">
            {/* Tab Switcher */}
            <div className="bg-white rounded-2xl border border-slate-200 p-1.5 shadow-xs grid grid-cols-3 gap-1">
              <button
                type="button"
                onClick={() => setActiveTab('solver')}
                className={[
                  'inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer',
                  activeTab === 'solver'
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900',
                ].join(' ')}
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                <span className="truncate">Giải &amp; Scramble</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('bld')}
                className={[
                  'inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer',
                  activeTab === 'bld'
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900',
                ].join(' ')}
              >
                <EyeOff className="w-4 h-4 shrink-0" />
                <span className="truncate">3BLD (OP)</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('history')}
                className={[
                  'inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer',
                  activeTab === 'history'
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900',
                ].join(' ')}
              >
                <History className="w-4 h-4 shrink-0" />
                <span className="truncate">Lịch sử ({history.length})</span>
              </button>
            </div>

            {/* Active Tab Body */}
            {activeTab === 'solver' && (
              <SolverPanel
                isValidCube={validation.valid}
                isSolvedCube={isSolvedCube}
                solverStatus={solverStatus}
                isSolving={isSolving}
                solveError={solveError}
                solutionMoves={solutionMoves}
                scrambleMoves={scrambleMoves}
                hasResult={hasResult}
                currentStep={currentStep}
                isPlaying={isPlaying}
                playSpeedMs={playSpeedMs}
                onSolve={handleSolve}
                onStepChange={handleStepChange}
                onTogglePlay={handleTogglePlay}
                onSpeedChange={setPlaySpeedMs}
              />
            )}

            {activeTab === 'bld' && (
              <BldPanel
                facelets={facelets}
                showSpeffzOnNet={showSpeffzOnNet}
                onToggleSpeffzOnNet={() => setShowSpeffzOnNet((v) => !v)}
              />
            )}

            {activeTab === 'history' && (
              <HistoryPanel
                entries={history}
                onLoad={handleLoadHistory}
                onDelete={(id) => setHistory((prev) => deleteHistoryEntry(prev, id))}
                onClearAll={() => setHistory(clearHistory())}
              />
            )}
          </section>
        </div>
      </main>

      {/* Camera Scanner Modal */}
      <CameraScannerModal
        isOpen={isCameraOpen}
        onClose={() => setIsCameraOpen(false)}
        onApplyFacelets={(scanned) => {
          setFacelets(scanned);
          clearSolverOutput();
          showToast('Đã áp dụng trạng thái quét từ Camera lên khối 3D');
        }}
      />

      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-lg flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}
    </div>
  );
}

export default App;
