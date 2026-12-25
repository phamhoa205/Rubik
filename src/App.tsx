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
import { MultiPuzzleWorkspace } from './components/MultiPuzzleWorkspace';
import { getPuzzleMeta, PUZZLE_CATALOG, PuzzleId } from './lib/puzzles/catalog';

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
  const [selectedPuzzleId, setSelectedPuzzleId] = useState<PuzzleId>('3x3');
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
  const activePuzzle = useMemo(() => getPuzzleMeta(selectedPuzzleId), [selectedPuzzleId]);
  const nxnPuzzles = useMemo(() => PUZZLE_CATALOG.filter((p) => p.category === 'nxn'), []);
  const variantPuzzles = useMemo(() => PUZZLE_CATALOG.filter((p) => p.category === 'variant'), []);

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col overflow-x-hidden pb-6">
      {/* Minimalist Top Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/90">
        <div className="w-full px-3 sm:px-5 h-12 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
              <Box className="w-4 h-4" />
            </div>
            <h1 className="text-sm font-bold tracking-tight text-slate-900 truncate">
              Rubik Studio
            </h1>
            <span className="hidden md:inline text-xs text-slate-400 font-normal">
              / {activePuzzle.name}
            </span>
          </div>

          {/* Subtle Solver Status Indicator */}
          <div className="flex items-center gap-2 shrink-0">
            {solverStatus === 'ready' ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-slate-100 text-slate-700">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                Sẵn sàng
              </span>
            ) : solverStatus === 'error' ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-rose-50 text-rose-700">
                <AlertCircle className="w-3 h-3" />
                Lỗi solver
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-slate-100 text-slate-600">
                <Loader2 className="w-3 h-3 animate-spin" />
                Khởi tạo...
              </span>
            )}
          </div>
        </div>

        {/* Clean Horizontal Puzzle Switcher (Responsive on Desktop & Mobile) */}
        <div className="w-full border-t border-slate-100 bg-white px-2.5 sm:px-5 py-1.5 overflow-x-auto">
          <div className="flex items-center gap-1 min-w-max">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mr-1">
              NxN
            </span>
            {nxnPuzzles.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedPuzzleId(p.id)}
                className={[
                  'px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap',
                  selectedPuzzleId === p.id
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                ].join(' ')}
              >
                {p.shortName}
              </button>
            ))}

            <span className="w-px h-4 bg-slate-200 mx-1.5 shrink-0" />

            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mr-1">
              Biến thể
            </span>
            {variantPuzzles.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedPuzzleId(p.id)}
                className={[
                  'px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap',
                  selectedPuzzleId === p.id
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                ].join(' ')}
              >
                {p.shortName}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="w-full flex-1">
        {selectedPuzzleId !== '3x3' ? (
          <MultiPuzzleWorkspace puzzle={activePuzzle} onToast={showToast} />
        ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 p-2.5 sm:p-4 items-start">
          {/* LEFT COLUMN: 3D Cube + Palette + Validation */}
          <section className="lg:col-span-5 space-y-3">
            <div className="bg-white rounded-xl border border-slate-200/90 p-3 sm:p-4 space-y-3">
              {/* Subtle Orientation Line */}
              <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] text-slate-500">
                <div className="flex items-center gap-1.5">
                  <Compass className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>
                    Cầm khối: <strong className="text-slate-800">Trắng (U) trên</strong> ·{' '}
                    <strong className="text-slate-800">Xanh lá (F) trước</strong>
                  </span>
                </div>
                <span className="text-slate-400">Chạm ô trên 3D để tô</span>
              </div>

              {/* Preview mode banner */}
              {isPreviewMode && (
                <div className="flex items-center justify-between gap-2 bg-slate-100 border border-slate-200 rounded-lg px-3 py-1.5 text-xs text-slate-700">
                  <span className="font-medium">
                    Đang mô phỏng bước <strong>{currentStep}/{solutionMoves.length}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setCurrentStep(0);
                      setIsPlaying(false);
                    }}
                    className="font-semibold text-slate-900 underline cursor-pointer shrink-0"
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
                  <span className="text-xs font-semibold text-slate-700">
                    Bảng màu (mỗi màu 9 ô)
                  </span>
                  {validation.missingCount > 0 && (
                    <span className="text-[11px] text-slate-400">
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

              {/* Quick Actions - Minimalist Monochrome */}
              <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => setIsCameraOpen(true)}
                  className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white transition-colors cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5 shrink-0" />
                  Quét Camera
                </button>
                <button
                  type="button"
                  onClick={handleRandomScramble}
                  className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-semibold bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 transition-colors cursor-pointer"
                >
                  <Shuffle className="w-3.5 h-3.5 shrink-0" />
                  Scramble
                </button>
                <button
                  type="button"
                  onClick={handleSetSolved}
                  className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-semibold bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                  Hoàn chỉnh
                </button>
                <button
                  type="button"
                  onClick={handleResetGray}
                  className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-semibold bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 transition-colors cursor-pointer"
                >
                  <Eraser className="w-3.5 h-3.5 shrink-0" />
                  Xóa màu
                </button>
                <button
                  type="button"
                  onClick={handleSaveManualHistory}
                  className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-semibold bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 transition-colors cursor-pointer sm:ml-auto"
                >
                  <BookmarkPlus className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  Lưu
                </button>
              </div>
            </div>

            {/* Real-time Validation Card - Clean & Restrained */}
            {validation.valid ? (
              <div className="bg-white border border-slate-200/90 rounded-xl px-3.5 py-2.5 flex items-center gap-2 text-xs font-medium text-slate-700">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  Trạng thái Rubik 3×3 hợp lệ — sẵn sàng giải &amp; dò đường 3BLD.
                </span>
              </div>
            ) : (
              <div className="bg-rose-50/70 border border-rose-200 rounded-xl p-3 space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-rose-800">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  Trạng thái chưa hợp lệ ({validation.errors.length} lỗi):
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
          <section className="lg:col-span-7 space-y-3">
            {/* Minimal Tab Switcher */}
            <div className="bg-white rounded-xl border border-slate-200/90 p-1 grid grid-cols-3 gap-1">
              <button
                type="button"
                onClick={() => setActiveTab('solver')}
                className={[
                  'inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer',
                  activeTab === 'solver'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                ].join(' ')}
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Giải &amp; Scramble</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('bld')}
                className={[
                  'inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer',
                  activeTab === 'bld'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                ].join(' ')}
              >
                <EyeOff className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">3BLD (OP)</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('history')}
                className={[
                  'inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer',
                  activeTab === 'history'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                ].join(' ')}
              >
                <History className="w-3.5 h-3.5 shrink-0" />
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
        )}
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
