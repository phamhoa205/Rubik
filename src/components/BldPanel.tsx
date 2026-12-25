import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  GraduationCap,
  Info,
  Repeat,
  XCircle,
} from 'lucide-react';
import { CORNERS, EDGES, StickerColor } from '../lib/cube/constants';
import {
  analyze3BLD,
  BldTarget,
  checkPracticeMemo,
  DEFAULT_CORNER_BUFFER_ID,
  DEFAULT_EDGE_BUFFER_ID,
  PARITY_ALGS,
  PracticeCheckResult,
} from '../lib/cube/bld';
import { CycleBreakGuide } from './CycleBreakGuide';

interface BldPanelProps {
  facelets: StickerColor[];
  showSpeffzOnNet: boolean;
  onToggleSpeffzOnNet: () => void;
}

type DisplayMode = 'both' | 'notation' | 'speffz';

export const BldPanel: React.FC<BldPanelProps> = ({
  facelets,
  showSpeffzOnNet,
  onToggleSpeffzOnNet,
}) => {
  const [displayMode, setDisplayMode] = useState<DisplayMode>('both');
  const [edgeBufferId, setEdgeBufferId] = useState<number>(DEFAULT_EDGE_BUFFER_ID);
  const [cornerBufferId, setCornerBufferId] = useState<number>(DEFAULT_CORNER_BUFFER_ID);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showCbGuide, setShowCbGuide] = useState<boolean>(true);
  const [highlightCbChips, setHighlightCbChips] = useState<boolean>(false);

  // Practice mode state
  const [practiceTarget, setPracticeTarget] = useState<'edges' | 'corners'>('edges');
  const [practiceInput, setPracticeInput] = useState('');
  const [practiceResult, setPracticeResult] = useState<PracticeCheckResult | null>(null);

  const analysis = useMemo(
    () => analyze3BLD(facelets, edgeBufferId, cornerBufferId),
    [facelets, edgeBufferId, cornerBufferId]
  );

  const copyText = async (text: string, key: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // ignore
    }
  };

  const formatTargetListForCopy = (targets: BldTarget[]) => {
    if (displayMode === 'speffz') {
      // Group into standard 2-letter pairs for BLD memo
      const letters = targets.map((t) => t.speffz);
      const pairs: string[] = [];
      for (let i = 0; i < letters.length; i += 2) {
        pairs.push(letters.slice(i, i + 2).join(''));
      }
      return pairs.join(' ');
    }
    return targets.map((t) => t.notation).join(' - ');
  };

  const handleCheckPractice = (e: React.FormEvent) => {
    e.preventDefault();
    const res = checkPracticeMemo(
      facelets,
      practiceTarget,
      practiceInput,
      edgeBufferId,
      cornerBufferId
    );
    setPracticeResult(res);
  };

  if (!analysis.valid || !analysis.edges || !analysis.corners) {
    return (
      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 space-y-2">
        <div className="flex items-center gap-2 text-amber-800 font-bold text-sm">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          Chưa thể dò đường 3BLD vì trạng thái Rubik chưa hợp lệ
        </div>
        <ul className="list-disc list-inside text-xs text-amber-800 space-y-1">
          {analysis.errors.map((err, i) => (
            <li key={i}>{err}</li>
          ))}
        </ul>
      </div>
    );
  }

  const { edges, corners, hasParity } = analysis;

  const renderTargetsSequence = (targets: BldTarget[], isEdgeSection = false) => {
    if (targets.length === 0) {
      return (
        <p className="text-xs text-slate-500 italic">
          Không cần đổi target nào (tất cả viên đã đúng vị trí hoặc chỉ bị lật/xoay tại chỗ).
        </p>
      );
    }

    return (
      <div className="flex flex-wrap items-center gap-y-2 gap-x-1.5">
        {targets.map((t, idx) => {
          const isPairEnd = idx % 2 === 1 && idx < targets.length - 1;
          const isLinkedHighlight = isEdgeSection && t.isCycleBreak && highlightCbChips;
          return (
            <React.Fragment key={`${t.notation}-${idx}`}>
              <div
                onClick={() => {
                  if (isEdgeSection && t.isCycleBreak) {
                    setShowCbGuide(true);
                  }
                }}
                className={[
                  'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-mono font-bold transition-all',
                  t.isCycleBreak
                    ? isLinkedHighlight
                      ? 'bg-amber-200 border-amber-500 text-amber-950 ring-2 ring-amber-400 scale-105 shadow-xs cursor-pointer'
                      : 'bg-amber-100 border-amber-400 text-amber-900 ring-1 ring-amber-300 hover:bg-amber-200/80 cursor-pointer'
                    : t.isCycleClose
                    ? 'bg-indigo-50 border-indigo-300 text-indigo-800'
                    : 'bg-slate-50 border-slate-200 text-slate-800',
                ].join(' ')}
                title={
                  t.isCycleBreak
                    ? `Phá vòng lặp (Cycle Break) tại ${t.notation} (${t.speffz}) — Bấm để xem giải thích bên dưới`
                    : t.isCycleClose
                    ? 'Đóng vòng lặp (Cycle Close)'
                    : `Target #${idx + 1}`
                }
              >
                {t.isCycleBreak && (
                  <span className="text-[10px] font-sans font-extrabold uppercase px-1.5 py-0.2 rounded bg-amber-500 text-white">
                    CB
                  </span>
                )}
                {displayMode === 'notation' && <span>{t.notation}</span>}
                {displayMode === 'speffz' && <span className="text-sm">{t.speffz}</span>}
                {displayMode === 'both' && (
                  <>
                    <span>{t.notation}</span>
                    <span className="text-sky-600 font-extrabold">({t.speffz})</span>
                  </>
                )}
                {t.isCycleBreak && isEdgeSection && (
                  <span className="hidden sm:inline text-[9px] font-sans font-bold text-amber-800 bg-amber-200/80 px-1 rounded">
                    Cycle Break
                  </span>
                )}
              </div>
              {isPairEnd && <span className="text-slate-300 font-bold select-none mx-0.5">·</span>}
            </React.Fragment>
          );
        })}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Top Settings Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Dò đường 3BLD · Old Pochmann
            </h2>
            <p className="text-xs text-slate-500">
              Tự động phân tích vòng lặp, Cycle Break, Parity &amp; ký hiệu Speffz.
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleSpeffzOnNet}
            className={[
              'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer',
              showSpeffzOnNet
                ? 'bg-sky-600 text-white border-sky-700'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100',
            ].join(' ')}
          >
            <Eye className="w-3.5 h-3.5" />
            {showSpeffzOnNet ? 'Đang hiện Speffz trên 3D' : 'Hiện Speffz trên 3D'}
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          {/* Display format switcher */}
          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            {(
              [
                { id: 'both', label: 'Vị trí + Speffz' },
                { id: 'notation', label: 'Vị trí (DL-BR)' },
                { id: 'speffz', label: 'Speffz (A–X)' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDisplayMode(opt.id)}
                className={[
                  'px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer',
                  displayMode === opt.id
                    ? 'bg-white text-sky-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900',
                ].join(' ')}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Buffer selectors */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label className="flex items-center gap-1.5 text-slate-600 font-medium">
              Buffer cạnh:
              <select
                value={edgeBufferId}
                onChange={(e) => {
                  setEdgeBufferId(Number(e.target.value));
                  setPracticeResult(null);
                }}
                className="border border-slate-200 rounded-lg px-2 py-1 bg-white font-mono font-bold text-slate-800"
              >
                {EDGES.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.notations[0]} ({e.speffz[0]}){e.id === DEFAULT_EDGE_BUFFER_ID ? ' ★' : ''}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-1.5 text-slate-600 font-medium">
              Buffer góc:
              <select
                value={cornerBufferId}
                onChange={(e) => {
                  setCornerBufferId(Number(e.target.value));
                  setPracticeResult(null);
                }}
                className="border border-slate-200 rounded-lg px-2 py-1 bg-white font-mono font-bold text-slate-800"
              >
                {CORNERS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.notations[0]} ({c.speffz[0]}){c.id === DEFAULT_CORNER_BUFFER_ID ? ' ★' : ''}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </div>

      {/* Parity Banner */}
      {hasParity ? (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
              <span className="text-sm font-extrabold text-rose-800 uppercase tracking-wide">
                CÓ PARITY (Số target lẻ: {edges.targetCount} cạnh · {corners.targetCount} góc)
              </span>
            </div>
          </div>
          <div className="space-y-2">
            {PARITY_ALGS.map((item, idx) => (
              <div
                key={item.name}
                className="bg-white/90 border border-rose-200/80 rounded-xl p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div>
                  <div className="text-xs font-bold text-rose-900">{item.name}</div>
                  <div className="font-mono text-xs sm:text-sm font-bold text-slate-900 mt-0.5">
                    {item.alg}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">{item.note}</div>
                </div>
                <button
                  type="button"
                  onClick={() => copyText(item.alg, `parity-${idx}`)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-800 cursor-pointer shrink-0 self-start sm:self-center"
                >
                  {copiedKey === `parity-${idx}` ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      Đã copy
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy
                    </>
                  )}
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2.5 flex items-center gap-2 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          Không có Parity — Tổng số target cạnh ({edges.targetCount}) và góc ({corners.targetCount}) đều là số chẵn.
        </div>
      )}

      {/* Edges Tracing Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold text-slate-900">1. Dò đường Cạnh (Edges)</h3>
            <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-sky-100 text-sky-800">
              Buffer: {edges.bufferNotation} ({edges.bufferSpeffz})
            </span>
            <span
              className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                edges.isOdd
                  ? 'bg-rose-100 text-rose-700'
                  : 'bg-emerald-100 text-emerald-700'
              }`}
            >
              {edges.targetCount} targets · {edges.isOdd ? 'Lẻ' : 'Chẵn'}
            </span>
          </div>
          {edges.targets.length > 0 && (
            <button
              type="button"
              onClick={() => copyText(formatTargetListForCopy(edges.targets), 'edges')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 cursor-pointer"
            >
              {copiedKey === 'edges' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              Copy
            </button>
          )}
        </div>

        {renderTargetsSequence(edges.targets, true)}

        {/* Legend & Special Edge States */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-xs">
          <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-100">
            <span className="font-semibold text-slate-700 block mb-1">
              Cạnh đã đúng sẵn ({edges.solvedEdges.length}):
            </span>
            {edges.solvedEdges.length > 0 ? (
              <div className="flex flex-wrap gap-1">
                {edges.solvedEdges.map((name) => (
                  <span
                    key={name}
                    className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-mono font-bold text-[11px]"
                  >
                    {name}
                  </span>
                ))}
              </div>
            ) : (
              <span className="text-slate-400">Không có</span>
            )}
          </div>
          <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-100">
            <span className="font-semibold text-slate-700 block mb-1">
              Cạnh bị lật tại chỗ / Flipped ({edges.flippedEdges.length}):
            </span>
            {edges.flippedEdges.length > 0 ? (
              <div className="flex flex-wrap gap-1">
                {edges.flippedEdges.map((f) => (
                  <span
                    key={f.name}
                    className="px-2 py-0.5 rounded bg-purple-100 text-purple-800 font-mono font-bold text-[11px]"
                    title={`2 bước OP: ${f.notations[0]} → ${f.notations[1]} (${f.speffz[0]} ${f.speffz[1]})`}
                  >
                    {f.name} ({f.speffz[0]}→{f.speffz[1]})
                  </span>
                ))}
              </div>
            ) : (
              <span className="text-slate-400">Không có</span>
            )}
          </div>
        </div>

        {/* Cycle Break Guide & 3BLD Tips */}
        <CycleBreakGuide
          edges={edges}
          isExpanded={showCbGuide}
          onToggleExpand={() => setShowCbGuide((v) => !v)}
          onHighlightCb={setHighlightCbChips}
        />
      </div>

      {/* Corners Tracing Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold text-slate-900">2. Dò đường Góc (Corners)</h3>
            <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-sky-100 text-sky-800">
              Buffer: {corners.bufferNotation} ({corners.bufferSpeffz})
            </span>
            <span
              className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                corners.isOdd
                  ? 'bg-rose-100 text-rose-700'
                  : 'bg-emerald-100 text-emerald-700'
              }`}
            >
              {corners.targetCount} targets · {corners.isOdd ? 'Lẻ' : 'Chẵn'}
            </span>
          </div>
          {corners.targets.length > 0 && (
            <button
              type="button"
              onClick={() => copyText(formatTargetListForCopy(corners.targets), 'corners')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 cursor-pointer"
            >
              {copiedKey === 'corners' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              Copy
            </button>
          )}
        </div>

        {renderTargetsSequence(corners.targets)}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-xs">
          <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-100">
            <span className="font-semibold text-slate-700 block mb-1">
              Góc đã đúng sẵn ({corners.solvedCorners.length}):
            </span>
            {corners.solvedCorners.length > 0 ? (
              <div className="flex flex-wrap gap-1">
                {corners.solvedCorners.map((name) => (
                  <span
                    key={name}
                    className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-mono font-bold text-[11px]"
                  >
                    {name}
                  </span>
                ))}
              </div>
            ) : (
              <span className="text-slate-400">Không có</span>
            )}
          </div>
          <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-100">
            <span className="font-semibold text-slate-700 block mb-1">
              Góc xoay tại chỗ / Twisted ({corners.twistedCorners.length}):
            </span>
            {corners.twistedCorners.length > 0 ? (
              <div className="flex flex-wrap gap-1">
                {corners.twistedCorners.map((t) => (
                  <span
                    key={t.name}
                    className="px-2 py-0.5 rounded bg-purple-100 text-purple-800 font-mono font-bold text-[11px]"
                    title={`2 bước OP: ${t.opShootsNotation[0]} → ${t.opShootsNotation[1]}`}
                  >
                    {t.name} · {t.direction} ({t.opShootsSpeffz[0]}→{t.opShootsSpeffz[1]})
                  </span>
                ))}
              </div>
            ) : (
              <span className="text-slate-400">Không có</span>
            )}
          </div>
        </div>

        {/* Tiny legend */}
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 pt-1">
          <span className="inline-flex items-center gap-1">
            <span className="px-1 rounded bg-amber-500 text-white font-bold text-[10px]">CB</span>
            Phá vòng lặp (Cycle Break)
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded bg-indigo-200 border border-indigo-400 inline-block" />
            Đóng vòng lặp
          </span>
          <span className="inline-flex items-center gap-1">
            <Repeat className="w-3 h-3" />
            Dấu chấm (·) chia cặp 2 chữ để dễ ghép từ ghi nhớ
          </span>
        </div>
      </div>

      {/* Practice Mode */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <GraduationCap className="w-4 h-4 text-sky-600" />
            <h3 className="text-sm font-bold text-slate-900">
              Chế độ tập dò đường (Practice Mode)
            </h3>
          </div>
          <div className="inline-flex rounded-lg bg-slate-100 p-0.5">
            <button
              type="button"
              onClick={() => {
                setPracticeTarget('edges');
                setPracticeResult(null);
              }}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                practiceTarget === 'edges'
                  ? 'bg-white text-sky-700 shadow-xs'
                  : 'text-slate-600'
              }`}
            >
              Tập Cạnh
            </button>
            <button
              type="button"
              onClick={() => {
                setPracticeTarget('corners');
                setPracticeResult(null);
              }}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                practiceTarget === 'corners'
                  ? 'bg-white text-sky-700 shadow-xs'
                  : 'text-slate-600'
              }`}
            >
              Tập Góc
            </button>
          </div>
        </div>

        <form onSubmit={handleCheckPractice} className="space-y-2.5">
          <div className="flex gap-2">
            <input
              type="text"
              value={practiceInput}
              onChange={(e) => setPracticeInput(e.target.value)}
              placeholder={
                practiceTarget === 'edges'
                  ? 'Nhập chuỗi cạnh (VD: DL BR DF FU hoặc X T U I hoặc XTUI...)'
                  : 'Nhập chuỗi góc (VD: RDF UFL DBR hoặc P D W hoặc PDW...)'
              }
              className="flex-1 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-sky-500 focus:ring-2 focus:ring-sky-200 px-3 py-2 text-base sm:text-sm font-mono outline-none"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs sm:text-sm font-semibold cursor-pointer shrink-0"
            >
              Kiểm tra
            </button>
          </div>
        </form>

        {practiceResult && (
          <div
            className={[
              'rounded-xl border p-3 text-xs space-y-1.5',
              practiceResult.status === 'exact'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : practiceResult.status === 'valid_alternative'
                ? 'bg-sky-50 border-sky-200 text-sky-900'
                : 'bg-rose-50 border-rose-200 text-rose-900',
            ].join(' ')}
          >
            <div className="flex items-center gap-1.5 font-bold">
              {practiceResult.status === 'exact' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : practiceResult.status === 'valid_alternative' ? (
                <Info className="w-4 h-4 text-sky-600 shrink-0" />
              ) : (
                <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
              )}
              <span>{practiceResult.summary}</span>
            </div>
            {practiceResult.details.length > 0 && (
              <ul className="list-disc list-inside space-y-0.5 opacity-90">
                {practiceResult.details.map((d, idx) => (
                  <li key={idx}>{d}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
