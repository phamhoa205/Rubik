import React, { useState } from 'react';
import { Check, Clock, Copy, FolderOpen, Trash2 } from 'lucide-react';
import { SavedCubeEntry } from '../lib/storage';

interface HistoryPanelProps {
  entries: SavedCubeEntry[];
  onLoad: (entry: SavedCubeEntry) => void;
  onDelete: (id: string) => void;
  onClearAll: () => void;
}

export const HistoryPanel: React.FC<HistoryPanelProps> = ({
  entries,
  onLoad,
  onDelete,
  onClearAll,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copyScramble = async (entry: SavedCubeEntry) => {
    const text = entry.scramble || entry.facelets;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(entry.id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // ignore
    }
  };

  if (entries.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center">
        <Clock className="w-8 h-8 text-slate-300 mx-auto mb-2" />
        <p className="text-sm font-semibold text-slate-700">Chưa có lịch sử nào được lưu</p>
        <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
          Khi bạn bấm &ldquo;Giải &amp; Tạo Scramble&rdquo; hoặc &ldquo;Lưu thế này&rdquo;, trạng thái Rubik sẽ tự động lưu vào trình duyệt (localStorage) để bạn mở lại bất cứ lúc nào.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-slate-800">
          Lịch sử đã lưu ({entries.length})
        </h2>
        <button
          type="button"
          onClick={onClearAll}
          className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-800 cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Xóa tất cả
        </button>
      </div>

      <div className="space-y-2.5">
        {entries.map((entry) => (
          <div
            key={entry.id}
            className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-xs hover:border-sky-300 transition-colors"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 truncate">
                  {entry.label}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  {new Date(entry.createdAt).toLocaleString('vi-VN')}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onLoad(entry)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 text-xs font-semibold border border-sky-200 cursor-pointer"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  Mở lại
                </button>
                {entry.scramble && (
                  <button
                    type="button"
                    onClick={() => copyScramble(entry)}
                    title="Copy Scramble"
                    className="p-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 cursor-pointer"
                  >
                    {copiedId === entry.id ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onDelete(entry.id)}
                  title="Xóa mục này"
                  className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 text-slate-400 hover:text-rose-600 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            {entry.scramble && (
              <div className="mt-2 bg-slate-50 border border-slate-100 rounded-lg px-2.5 py-1.5 font-mono text-xs text-slate-700 break-words">
                {entry.scramble}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
