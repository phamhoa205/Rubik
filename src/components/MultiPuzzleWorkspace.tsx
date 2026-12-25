import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eraser,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  SkipBack,
  SkipForward,
  Sparkles,
} from 'lucide-react';
import { Face, StickerColor } from '../lib/cube/constants';
import { validateCube } from '../lib/cube/validator';
import { solverClient } from '../lib/cube/solverClient';
import { PuzzleMeta } from '../lib/puzzles/catalog';
import {
  applyNxNMove,
  applyNxNMoves,
  createEmptyNxN,
  createSolvedNxN,
  generateNxNScramble,
  invertNxNMove,
  invertNxNMoves,
  isSolvedNxN,
  parseNxNMoves,
  validateNxNColorCounts,
} from '../lib/puzzles/nxn';
import { solve2x2, validate2x2 } from '../lib/puzzles/solver2x2';
import {
  applyPyraminxMove,
  applyPyraminxMoves,
  createSolvedPyraminx,
  generatePyraminxScramble,
  invertPyraminxMove,
  invertPyraminxMoves,
  isSolvedPyraminx,
  parsePyraminxMoves,
  PyraminxState,
  solvePyraminx,
} from '../lib/puzzles/solverPyraminx';
import {
  applyIvyMove,
  applyIvyMoves,
  createSolvedIvy,
  generateIvyScramble,
  invertIvyMove,
  invertIvyMoves,
  isSolvedIvy,
  IvyState,
  parseIvyMoves,
  solveIvy,
} from '../lib/puzzles/solverIvy';
import {
  applySkewbMove,
  applySkewbMoves,
  createSolvedSkewb,
  generateSkewbScramble,
  invertSkewbMove,
  invertSkewbMoves,
  isSolvedSkewb,
  parseSkewbMoves,
  SkewbState,
  solveSkewb,
} from '../lib/puzzles/solverSkewb';
import { AnimatedMove } from './Cube3D';
import { Cube3DNxN } from './Cube3DNxN';
import { ColorPalette } from './ColorPalette';
import { VariantVisualizer } from './VariantVisualizer';

interface MultiPuzzleWorkspaceProps {
  puzzle: PuzzleMeta;
  onToast: (msg: string) => void;
}

export const MultiPuzzleWorkspace: React.FC<MultiPuzzleWorkspaceProps> = ({
  puzzle,
  onToast,
}) => {
  const isNxN = Boolean(puzzle.nxnSize);
  const n = puzzle.nxnSize ?? 3;

  // NxN state
  const [nxnFacelets, setNxnFacelets] = useState<StickerColor[]>(() => createSolvedNxN(n));
  const [selectedColor, setSelectedColor] = useState<Face>('U');
  const [appliedScrambleHistory, setAppliedScrambleHistory] = useState<string>('');
  const [manualScrambleInput, setManualScrambleInput] = useState<string>('');

  // Variant states
  const [pyraState, setPyraState] = useState<PyraminxState>(() => createSolvedPyraminx());
  const [ivyState, setIvyState] = useState<IvyState>(() => createSolvedIvy());
  const [skewbState, setSkewbState] = useState<SkewbState>(() => createSolvedSkewb());

  // Solver & Playback
  const [rightTab, setRightTab] = useState<'solve' | 'algs'>('solve');
  const [isSolving, setIsSolving] = useState(false);
  const [solveError, setSolveError] = useState<string | null>(null);
  const [solutionMoves, setSolutionMoves] = useState<string[]>([]);
  const [scrambleMoves, setScrambleMoves] = useState<string[]>([]);
  const [hasResult, setHasResult] = useState(false);

  const [currentStep, setCurrentStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playSpeedMs, setPlaySpeedMs] = useState(700);
  const [animatedMove, setAnimatedMove] = useState<AnimatedMove | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Reset cleanly when switching puzzle type
  useEffect(() => {
    setNxnFacelets(createSolvedNxN(puzzle.nxnSize ?? 3));
    setPyraState(createSolvedPyraminx());
    setIvyState(createSolvedIvy());
    setSkewbState(createSolvedSkewb());
    setAppliedScrambleHistory('');
    setManualScrambleInput('');
    setHasResult(false);
    setSolutionMoves([]);
    setScrambleMoves([]);
    setCurrentStep(0);
    setIsPlaying(false);
    setSolveError(null);
    setAnimatedMove(null);
    setRightTab('solve');
  }, [puzzle.id, puzzle.nxnSize]);

  const clearOutput = useCallback(() => {
    setHasResult(false);
    setSolutionMoves([]);
    setScrambleMoves([]);
    setCurrentStep(0);
    setIsPlaying(false);
    setSolveError(null);
    setAnimatedMove(null);
  }, []);

  // Playback timer
  useEffect(() => {
    if (!isPlaying) return;
    if (currentStep >= solutionMoves.length) {
      setIsPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      const nextStep = currentStep + 1;
      const move = solutionMoves[nextStep - 1];
      if (move && isNxN) {
        setAnimatedMove({ move, nonce: Date.now() + Math.random() });
      }
      setCurrentStep(nextStep);
      if (nextStep >= solutionMoves.length) setIsPlaying(false);
    }, playSpeedMs);
    return () => window.clearTimeout(timer);
  }, [isPlaying, currentStep, solutionMoves, playSpeedMs, isNxN]);

  // Validation for NxN / 3x3 variants
  const nxnValidation = useMemo(() => {
    if (!isNxN) return null;
    if (n === 2) return validate2x2(nxnFacelets);
    if (n === 3) return validateCube(nxnFacelets);
    return validateNxNColorCounts(nxnFacelets, n);
  }, [isNxN, n, nxnFacelets]);

  // Displayed state during step-by-step playback
  const displayedNxN = useMemo(() => {
    if (!isNxN || !hasResult || currentStep === 0) return nxnFacelets;
    return applyNxNMoves(nxnFacelets, n, solutionMoves.slice(0, currentStep).join(' '));
  }, [isNxN, nxnFacelets, n, hasResult, currentStep, solutionMoves]);

  const displayedPyra = useMemo(() => {
    if (puzzle.id !== 'pyraminx' || !hasResult || currentStep === 0) return pyraState;
    return applyPyraminxMoves(pyraState, solutionMoves.slice(0, currentStep).join(' '));
  }, [puzzle.id, pyraState, hasResult, currentStep, solutionMoves]);

  const displayedIvy = useMemo(() => {
    if (puzzle.id !== 'ivy' || !hasResult || currentStep === 0) return ivyState;
    return applyIvyMoves(ivyState, solutionMoves.slice(0, currentStep).join(' '));
  }, [puzzle.id, ivyState, hasResult, currentStep, solutionMoves]);

  const displayedSkewb = useMemo(() => {
    if (puzzle.id !== 'skewb' || !hasResult || currentStep === 0) return skewbState;
    return applySkewbMoves(skewbState, solutionMoves.slice(0, currentStep).join(' '));
  }, [puzzle.id, skewbState, hasResult, currentStep, solutionMoves]);

  const handlePaintNxN = useCallback(
    (index: number) => {
      setNxnFacelets((prev) => {
        if (prev[index] === selectedColor) return prev;
        const next = prev.slice();
        next[index] = selectedColor;
        return next;
      });
      setAppliedScrambleHistory('');
      clearOutput();
    },
    [selectedColor, clearOutput]
  );

  const handleRandomScramble = () => {
    clearOutput();
    if (isNxN) {
      const scr = generateNxNScramble(n);
      setNxnFacelets(applyNxNMoves(createSolvedNxN(n), n, scr));
      setAppliedScrambleHistory(scr);
      setManualScrambleInput(scr);
      onToast(`Đã tạo Scramble ngẫu nhiên cho ${puzzle.shortName}`);
    } else if (puzzle.id === 'pyraminx') {
      const scr = generatePyraminxScramble();
      setPyraState(applyPyraminxMoves(createSolvedPyraminx(), scr));
      setManualScrambleInput(scr);
      onToast('Đã tạo Scramble Pyraminx');
    } else if (puzzle.id === 'ivy') {
      const scr = generateIvyScramble();
      setIvyState(applyIvyMoves(createSolvedIvy(), scr));
      setManualScrambleInput(scr);
      onToast('Đã tạo Scramble Ivy Cube');
    } else if (puzzle.id === 'skewb') {
      const scr = generateSkewbScramble();
      setSkewbState(applySkewbMoves(createSolvedSkewb(), scr));
      setManualScrambleInput(scr);
      onToast('Đã tạo Scramble Skewb');
    }
  };

  const handleApplyManualScramble = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = manualScrambleInput.trim();
    if (!raw) return;
    clearOutput();
    if (isNxN) {
      const parsed = parseNxNMoves(raw);
      if (parsed.length === 0) {
        onToast('Chuỗi ký hiệu xoay chưa đúng định dạng');
        return;
      }
      const clean = parsed.join(' ');
      setNxnFacelets(applyNxNMoves(createSolvedNxN(n), n, clean));
      setAppliedScrambleHistory(clean);
      onToast(`Đã áp dụng ${parsed.length} bước trộn`);
    } else if (puzzle.id === 'pyraminx') {
      const parsed = parsePyraminxMoves(raw);
      setPyraState(applyPyraminxMoves(createSolvedPyraminx(), parsed.join(' ')));
      onToast(`Đã áp dụng ${parsed.length} bước Pyraminx`);
    } else if (puzzle.id === 'ivy') {
      const parsed = parseIvyMoves(raw);
      setIvyState(applyIvyMoves(createSolvedIvy(), parsed.join(' ')));
      onToast(`Đã áp dụng ${parsed.length} bước Ivy Cube`);
    } else if (puzzle.id === 'skewb') {
      const parsed = parseSkewbMoves(raw);
      setSkewbState(applySkewbMoves(createSolvedSkewb(), parsed.join(' ')));
      onToast(`Đã áp dụng ${parsed.length} bước Skewb`);
    }
  };

  const handleResetSolved = () => {
    clearOutput();
    setAppliedScrambleHistory('');
    setManualScrambleInput('');
    if (isNxN) setNxnFacelets(createSolvedNxN(n));
    else if (puzzle.id === 'pyraminx') setPyraState(createSolvedPyraminx());
    else if (puzzle.id === 'ivy') setIvyState(createSolvedIvy());
    else if (puzzle.id === 'skewb') setSkewbState(createSolvedSkewb());
  };

  const handleVariantMove = (move: string) => {
    clearOutput();
    if (puzzle.id === 'pyraminx') setPyraState((s) => applyPyraminxMove(s, move));
    else if (puzzle.id === 'ivy') setIvyState((s) => applyIvyMove(s, move));
    else if (puzzle.id === 'skewb') setSkewbState((s) => applySkewbMove(s, move));
  };

  const handleNxNQuickMove = (move: string) => {
    clearOutput();
    setNxnFacelets((prev) => applyNxNMove(prev, n, move));
    setAnimatedMove({ move, nonce: Date.now() + Math.random() });
    setAppliedScrambleHistory((prev) => (prev ? `${prev} ${move}` : move));
  };

  const handleSolve = async () => {
    setIsSolving(true);
    setSolveError(null);
    setCurrentStep(0);
    setIsPlaying(false);
    setAnimatedMove(null);

    try {
      if (puzzle.id === '2x2') {
        const sol = solve2x2(nxnFacelets);
        setSolutionMoves(parseNxNMoves(sol));
        setScrambleMoves(parseNxNMoves(invertNxNMoves(sol)));
        setHasResult(true);
      } else if (n === 3 && isNxN) {
        // Mirror, Fisher, Void all solve via Kociemba 3x3
        const sol = await solverClient.solve(nxnFacelets.join(''));
        setSolutionMoves(parseNxNMoves(sol));
        setScrambleMoves(parseNxNMoves(invertNxNMoves(sol)));
        setHasResult(true);
      } else if (n === 4 || n === 5) {
        if (isSolvedNxN(nxnFacelets, n)) {
          setSolutionMoves([]);
          setScrambleMoves([]);
          setHasResult(true);
        } else if (appliedScrambleHistory) {
          const solStr = invertNxNMoves(appliedScrambleHistory);
          setSolutionMoves(parseNxNMoves(solStr));
          setScrambleMoves(parseNxNMoves(appliedScrambleHistory));
          setHasResult(true);
        } else {
          setSolveError(
            `Với khối ${n}×${n} tự tô màu tay, hãy nhập chuỗi Scramble hoặc dùng nút "Scramble ngẫu nhiên" / nút xoay để tạo lời giải mô phỏng 3D từng bước, hoặc xem bộ công thức Reduction & Parity ở tab "Công thức".`
          );
        }
      } else if (puzzle.id === 'pyraminx') {
        const sol = solvePyraminx(pyraState);
        setSolutionMoves(parsePyraminxMoves(sol));
        setScrambleMoves(parsePyraminxMoves(invertPyraminxMoves(sol)));
        setHasResult(true);
      } else if (puzzle.id === 'ivy') {
        const sol = solveIvy(ivyState);
        setSolutionMoves(parseIvyMoves(sol));
        setScrambleMoves(parseIvyMoves(invertIvyMoves(sol)));
        setHasResult(true);
      } else if (puzzle.id === 'skewb') {
        const sol = solveSkewb(skewbState);
        setSolutionMoves(parseSkewbMoves(sol));
        setScrambleMoves(parseSkewbMoves(invertSkewbMoves(sol)));
        setHasResult(true);
      }
    } catch (err) {
      setSolveError(err instanceof Error ? err.message : 'Không thể giải trạng thái này.');
    } finally {
      setIsSolving(false);
    }
  };

  const handleStepChange = (nextStep: number) => {
    setIsPlaying(false);
    if (isNxN) {
      if (nextStep === currentStep + 1 && solutionMoves[nextStep - 1]) {
        setAnimatedMove({ move: solutionMoves[nextStep - 1], nonce: Date.now() + Math.random() });
      } else if (nextStep === currentStep - 1 && solutionMoves[currentStep - 1]) {
        setAnimatedMove({
          move: invertNxNMove(solutionMoves[currentStep - 1]),
          nonce: Date.now() + Math.random(),
        });
      } else {
        setAnimatedMove(null);
      }
    }
    setCurrentStep(nextStep);
  };

  const copyText = async (text: string, key: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      // ignore
    }
  };

  const isSolvedNow = isNxN
    ? isSolvedNxN(nxnFacelets, n)
    : puzzle.id === 'pyraminx'
    ? isSolvedPyraminx(pyraState)
    : puzzle.id === 'ivy'
    ? isSolvedIvy(ivyState)
    : isSolvedSkewb(skewbState);

  const isPreviewMode = hasResult && currentStep > 0;
  const bigCubeQuickMoves =
    n === 4 || n === 5
      ? ['U', "U'", 'R', "R'", 'F', "F'", 'Uw', "Uw'", 'Rw', "Rw'", 'Fw', "Fw'"]
      : [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 p-2.5 sm:p-4 items-start">
      {/* LEFT COLUMN: 3D / Variant Interactive Stage */}
      <section className="lg:col-span-5 space-y-3">
        <div className="bg-white rounded-xl border border-slate-200/90 p-3 sm:p-4 space-y-3">
          {/* Puzzle Info Header */}
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">{puzzle.name}</h2>
              <p className="text-[11px] text-slate-500">{puzzle.tagline}</p>
            </div>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200 shrink-0">
              {puzzle.solverLabel}
            </span>
          </div>

          {isPreviewMode && (
            <div className="flex items-center justify-between gap-2 bg-slate-100 border border-slate-200 rounded-lg px-3 py-1.5 text-xs text-slate-700">
              <span>
                Đang mô phỏng bước <strong>{currentStep}/{solutionMoves.length}</strong>
              </span>
              <button
                type="button"
                onClick={() => handleStepChange(0)}
                className="font-semibold text-slate-900 underline cursor-pointer"
              >
                Thoát xem bước
              </button>
            </div>
          )}

          {/* Main Visualizer */}
          {isNxN ? (
            <Cube3DNxN
              size={n}
              facelets={displayedNxN}
              onPaintSticker={handlePaintNxN}
              readOnly={isPreviewMode}
              cubeStyle={puzzle.cubeStyle ?? 'standard'}
              animatedMove={animatedMove}
            />
          ) : (
            <VariantVisualizer
              type={puzzle.id as 'pyraminx' | 'ivy' | 'skewb'}
              pyraminx={displayedPyra}
              ivy={displayedIvy}
              skewb={displayedSkewb}
              onApplyMove={handleVariantMove}
            />
          )}

          {/* Quick Wide/Outer Move Pad for 4x4 & 5x5 */}
          {bigCubeQuickMoves.length > 0 && !isPreviewMode && (
            <div className="space-y-1.5">
              <span className="text-[11px] font-semibold text-slate-500">
                Xoay thử trực tiếp (gồm tầng rộng Uw / Rw / Fw):
              </span>
              <div className="flex flex-wrap gap-1">
                {bigCubeQuickMoves.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => handleNxNQuickMove(m)}
                    className="px-2 py-1 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-900 hover:text-white text-[11px] font-mono font-bold text-slate-700 transition-colors cursor-pointer"
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Color Palette for Paintable Cubes */}
          {isNxN && nxnValidation && (
            <div className="space-y-1.5 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700">
                  Bảng màu (mỗi màu {n * n} ô)
                </span>
                {nxnValidation.missingCount > 0 && (
                  <span className="text-[11px] text-slate-400">
                    Thiếu {nxnValidation.missingCount} ô
                  </span>
                )}
              </div>
              <ColorPalette
                selectedColor={selectedColor}
                onSelectColor={setSelectedColor}
                colorCounts={nxnValidation.colorCounts}
                expectedPerColor={n * n}
              />
            </div>
          )}

          {/* Action Bar */}
          <div className="flex flex-wrap gap-1.5 pt-1">
            <button
              type="button"
              onClick={handleRandomScramble}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white transition-colors cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5" />
              Scramble ngẫu nhiên
            </button>
            <button
              type="button"
              onClick={handleResetSolved}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Hoàn chỉnh
            </button>
            {isNxN && (
              <button
                type="button"
                onClick={() => {
                  setNxnFacelets(createEmptyNxN(n));
                  setAppliedScrambleHistory('');
                  clearOutput();
                }}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 transition-colors cursor-pointer"
              >
                <Eraser className="w-3.5 h-3.5" />
                Xóa màu
              </button>
            )}
          </div>

          {/* Paste Scramble Input */}
          <form onSubmit={handleApplyManualScramble} className="flex gap-1.5 pt-1">
            <input
              type="text"
              value={manualScrambleInput}
              onChange={(e) => setManualScrambleInput(e.target.value)}
              placeholder={`Dán chuỗi Scramble ${puzzle.shortName} vào đây...`}
              className="flex-1 min-w-0 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-slate-400 px-2.5 py-1.5 text-base sm:text-xs font-mono outline-none"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer shrink-0"
            >
              Áp dụng
            </button>
          </form>
        </div>

        {/* Minimalist Validation Status */}
        {isNxN && nxnValidation && (
          <div
            className={`rounded-xl border px-3.5 py-2.5 text-xs ${
              nxnValidation.valid
                ? 'bg-white border-slate-200 text-slate-700'
                : 'bg-rose-50/60 border-rose-200 text-rose-800'
            }`}
          >
            {nxnValidation.valid ? (
              <div className="flex items-center gap-2 font-medium">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                Trạng thái hợp lệ — Sẵn sàng tính lời giải.
              </div>
            ) : (
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 font-semibold">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  Trạng thái chưa hợp lệ ({nxnValidation.errors.length} lỗi):
                </div>
                <ul className="list-disc list-inside text-[11px] space-y-0.5">
                  {nxnValidation.errors.slice(0, 4).map((e, i) => (
                    <li key={i}>{e}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </section>

      {/* RIGHT COLUMN: Solver & Key Algorithms */}
      <section className="lg:col-span-7 space-y-3">
        {/* Clean Minimal Tabs */}
        <div className="bg-white rounded-xl border border-slate-200/90 p-1 grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={() => setRightTab('solve')}
            className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
              rightTab === 'solve'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Giải &amp; Mô phỏng
          </button>
          <button
            type="button"
            onClick={() => setRightTab('algs')}
            className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
              rightTab === 'algs'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            Công thức ({puzzle.keyAlgorithms.length})
          </button>
        </div>

        {rightTab === 'solve' ? (
          <div className="space-y-3">
            {/* Solve Action Card */}
            <div className="bg-white rounded-xl border border-slate-200/90 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Bộ giải {puzzle.name}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tính toán chuỗi lời giải, tạo Scramble đảo ngược và mô phỏng từng bước.
                </p>
              </div>
              <button
                type="button"
                disabled={isSolving || (isNxN && nxnValidation ? !nxnValidation.valid : false)}
                onClick={handleSolve}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0"
              >
                {isSolving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Đang tính...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    Giải ngay
                  </>
                )}
              </button>
            </div>

            {solveError && (
              <div className="bg-rose-50/70 border border-rose-200 rounded-xl p-3.5 text-xs text-rose-800">
                {solveError}
              </div>
            )}

            {hasResult && isSolvedNow && solutionMoves.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-6 text-center">
                <p className="text-sm font-semibold text-slate-800">
                  Khối {puzzle.shortName} đã hoàn chỉnh!
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Hãy bấm &ldquo;Scramble ngẫu nhiên&rdquo; hoặc nhập chuỗi trộn để thử giải.
                </p>
              </div>
            ) : hasResult ? (
              <>
                {/* Scramble Box */}
                <div className="bg-white rounded-xl border border-slate-200/90 p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-900">Scramble</span>
                      <span className="text-xs text-slate-400">{scrambleMoves.length} bước</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText(scrambleMoves.join(' '), 'scr')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-700 cursor-pointer"
                    >
                      {copiedKey === 'scr' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      Copy
                    </button>
                  </div>
                  <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-3 font-mono text-xs sm:text-sm font-semibold text-slate-800 break-words leading-relaxed">
                    {scrambleMoves.join(' ')}
                  </div>
                </div>

                {/* Solution + Step-by-Step */}
                <div className="bg-white rounded-xl border border-slate-200/90 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-900">Lời giải (Solution)</span>
                      <span className="text-xs text-slate-400">{solutionMoves.length} bước</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText(solutionMoves.join(' '), 'sol')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-700 cursor-pointer"
                    >
                      {copiedKey === 'sol' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      Copy
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5 bg-slate-50 border border-slate-200/80 rounded-lg p-3">
                    {solutionMoves.map((move, idx) => {
                      const stepNum = idx + 1;
                      const isCurrent = currentStep === stepNum;
                      const isDone = currentStep > stepNum;
                      return (
                        <button
                          key={`${move}-${idx}`}
                          type="button"
                          onClick={() => handleStepChange(stepNum)}
                          className={[
                            'px-2.5 py-1 rounded-md font-mono text-xs sm:text-sm font-bold border transition-colors cursor-pointer',
                            isCurrent
                              ? 'bg-slate-900 text-white border-slate-900'
                              : isDone
                              ? 'bg-slate-200/70 text-slate-500 border-slate-200'
                              : 'bg-white text-slate-800 border-slate-200 hover:border-slate-400',
                          ].join(' ')}
                        >
                          {move}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleStepChange(0)}
                        disabled={currentStep === 0}
                        className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                      >
                        <SkipBack className="w-3.5 h-3.5 text-slate-700" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStepChange(Math.max(0, currentStep - 1))}
                        disabled={currentStep === 0}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 disabled:opacity-40 cursor-pointer"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                        Trước
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (isPlaying) setIsPlaying(false);
                          else {
                            if (currentStep >= solutionMoves.length) setCurrentStep(0);
                            setIsPlaying(true);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                      >
                        {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                        {isPlaying ? 'Dừng' : 'Play'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStepChange(Math.min(solutionMoves.length, currentStep + 1))}
                        disabled={currentStep >= solutionMoves.length}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 disabled:opacity-40 cursor-pointer"
                      >
                        Sau
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStepChange(solutionMoves.length)}
                        disabled={currentStep >= solutionMoves.length}
                        className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                      >
                        <SkipForward className="w-3.5 h-3.5 text-slate-700" />
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-500 font-medium">
                        {currentStep}/{solutionMoves.length}
                      </span>
                      <select
                        value={playSpeedMs}
                        onChange={(e) => setPlaySpeedMs(Number(e.target.value))}
                        className="text-xs border border-slate-200 rounded-lg px-2 py-1 bg-white text-slate-700"
                      >
                        <option value={1100}>Chậm</option>
                        <option value={700}>Vừa</option>
                        <option value={380}>Nhanh</option>
                      </select>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div className="bg-white rounded-xl border border-dashed border-slate-300 p-8 text-center">
                <p className="text-sm font-semibold text-slate-700">
                  Sẵn sàng giải {puzzle.name}
                </p>
                <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                  Bấm <strong>Scramble ngẫu nhiên</strong>, dán chuỗi trộn, hoặc tự thao tác trên mô hình bên trái rồi nhấn <strong>Giải ngay</strong>.
                </p>
              </div>
            )}
          </div>
        ) : (
          /* Algorithms Reference Tab */
          <div className="space-y-2.5">
            {puzzle.keyAlgorithms.map((item, idx) => (
              <div
                key={item.name}
                className="bg-white rounded-xl border border-slate-200/90 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900">{item.name}</div>
                  <div className="font-mono text-xs sm:text-sm font-semibold text-slate-800 mt-1 break-words">
                    {item.alg}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">{item.note}</div>
                </div>
                <button
                  type="button"
                  onClick={() => copyText(item.alg, `alg-${idx}`)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-700 cursor-pointer shrink-0 self-start sm:self-center"
                >
                  {copiedKey === `alg-${idx}` ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  Copy
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
