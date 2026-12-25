import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  Check,
  CheckCircle2,
  FlipHorizontal2,
  RefreshCw,
  RotateCcw,
  Sparkles,
  SwitchCamera,
  Wand2,
  X,
} from 'lucide-react';
import {
  COLOR_META,
  FACE_OFFSET,
  FACES,
  Face,
  PALETTE_ORDER,
  StickerColor,
} from '../lib/cube/constants';
import {
  autoOrientFacelets,
  AutoOrientResult,
  calibrateScannedCube,
  classifyLiveRgb,
  RGB,
  sampleGridFromCanvas,
  SCAN_ORDER,
} from '../lib/cube/cameraScanner';
import { validateCube } from '../lib/cube/validator';

interface CameraScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyFacelets: (facelets: StickerColor[]) => void;
}

const ROI_FRACTION = 0.64;

export const CameraScannerModal: React.FC<CameraScannerModalProps> = ({
  isOpen,
  onClose,
  onApplyFacelets,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // If null => Free-Order mode (scan ANY uncaptured face at ANY rotation!)
  // If set => User tapped a specific face pill to re-scan that face
  const [lockedFace, setLockedFace] = useState<Face | null>(null);
  const [detectedFace, setDetectedFace] = useState<Face>('F');

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [isMirrored, setIsMirrored] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isStartingCamera, setIsStartingCamera] = useState<boolean>(false);

  // Raw sampled 9 RGBs for each captured face
  const [capturedRaw, setCapturedRaw] = useState<Partial<Record<Face, RGB[]>>>({});
  const [liveRgbs, setLiveRgbs] = useState<RGB[] | null>(null);
  const [liveColors, setLiveColors] = useState<Face[] | null>(null);

  // Auto-capture state
  const [autoCaptureEnabled, setAutoCaptureEnabled] = useState<boolean>(true);
  const [stabilityProgress, setStabilityProgress] = useState<number>(0);
  const stableStateRef = useRef<{
    targetFace: Face | null;
    lastColorsKey: string;
    lastRgbs: RGB[] | null;
    streak: number;
    cooldownUntil: number;
  }>({
    targetFace: null,
    lastColorsKey: '',
    lastRgbs: null,
    streak: 0,
    cooldownUntil: 0,
  });

  // Review mode after all 6 faces are scanned
  const [isReviewMode, setIsReviewMode] = useState<boolean>(false);
  const [reviewFacelets, setReviewFacelets] = useState<StickerColor[] | null>(null);
  const [orientMeta, setOrientMeta] = useState<AutoOrientResult | null>(null);
  const [flashEffect, setFlashEffect] = useState<boolean>(false);

  const capturedCount = SCAN_ORDER.filter((f) => Boolean(capturedRaw[f])).length;

  const capturedCenters = useMemo(() => {
    const centers: Partial<Record<Face, RGB>> = {};
    for (const f of SCAN_ORDER) {
      if (capturedRaw[f]) {
        centers[f] = capturedRaw[f]![4];
      }
    }
    return centers;
  }, [capturedRaw]);

  const playCaptureBeep = useCallback(() => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.08);
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.14);
      setTimeout(() => void ctx.close(), 220);
    } catch {
      // ignore
    }
  }, []);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startCamera = useCallback(
    async (requestedMode: 'environment' | 'user') => {
      stopCamera();
      setCameraError(null);
      setIsStartingCamera(true);

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setIsStartingCamera(false);
        setCameraError(
          'Trình duyệt không hỗ trợ mở Camera (hoặc trang đang chạy HTTP không bảo mật trên điện thoại). Hãy mở qua link HTTPS (Vercel) hoặc localhost.'
        );
        return;
      }

      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: requestedMode },
              width: { ideal: 720 },
              height: { ideal: 720 },
            },
            audio: false,
          });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          });
        }

        streamRef.current = stream;

        const track = stream.getVideoTracks()[0];
        const settings = track?.getSettings?.();
        const actualFacing = settings?.facingMode;
        if (actualFacing === 'environment') {
          setIsMirrored(false);
        } else if (actualFacing === 'user') {
          setIsMirrored(true);
        } else {
          const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
          setIsMirrored(!isMobile || requestedMode === 'user');
        }

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
      } catch (err) {
        const name = err instanceof Error ? err.name : '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setCameraError(
            'Bạn chưa cấp quyền Camera. Hãy bấm cho phép quyền Camera trên thanh địa chỉ trình duyệt rồi thử lại.'
          );
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          setCameraError('Không tìm thấy thiết bị Camera trên máy này.');
        } else {
          setCameraError(
            'Không thể khởi động Camera. Hãy kiểm tra xem có ứng dụng khác đang dùng Camera không.'
          );
        }
      } finally {
        setIsStartingCamera(false);
      }
    },
    [stopCamera]
  );

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      return;
    }
    if (!isReviewMode) {
      void startCamera(facingMode);
    } else {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [isOpen, isReviewMode, facingMode, startCamera, stopCamera]);

  const finalizeAndAutoOrient = useCallback((allRaw: Record<Face, RGB[]>) => {
    const calibrated = calibrateScannedCube(allRaw);
    const oriented = autoOrientFacelets(calibrated);
    setReviewFacelets(oriented.facelets);
    setOrientMeta(oriented);
    setIsReviewMode(true);
  }, []);

  const captureFaceWithRgbs = useCallback(
    (faceToSave: Face, rgbs: RGB[]) => {
      if (rgbs.length !== 9) return;

      stableStateRef.current = {
        targetFace: null,
        lastColorsKey: '',
        lastRgbs: null,
        streak: 0,
        cooldownUntil: performance.now() + 900,
      };
      setStabilityProgress(0);
      playCaptureBeep();

      setFlashEffect(true);
      setTimeout(() => setFlashEffect(false), 180);

      const nextCaptured: Partial<Record<Face, RGB[]>> = {
        ...capturedRaw,
        [faceToSave]: rgbs,
      };
      setCapturedRaw(nextCaptured);
      setLockedFace(null);

      const allCaptured = SCAN_ORDER.every((f) => Boolean(nextCaptured[f]));
      if (allCaptured) {
        finalizeAndAutoOrient(nextCaptured as Record<Face, RGB[]>);
      }
    },
    [capturedRaw, playCaptureBeep, finalizeAndAutoOrient]
  );

  const activeTargetFace = lockedFace ?? detectedFace;

  const handleManualCapture = useCallback(() => {
    if (!liveRgbs || liveRgbs.length !== 9) return;
    captureFaceWithRgbs(activeTargetFace, liveRgbs);
  }, [liveRgbs, activeTargetFace, captureFaceWithRgbs]);

  useEffect(() => {
    stableStateRef.current.streak = 0;
    stableStateRef.current.lastColorsKey = '';
    stableStateRef.current.lastRgbs = null;
    stableStateRef.current.targetFace = null;
    setStabilityProgress(0);
  }, [lockedFace]);

  // Live 10 FPS frame sampling + free-order auto-capture stability loop
  useEffect(() => {
    if (!isOpen || isReviewMode || cameraError) return;

    const REQUIRED_STREAK = 8; // ~880ms steady recognition

    const interval = window.setInterval(() => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas || video.readyState < 2 || video.videoWidth === 0) return;

      const scale = Math.min(1, 360 / Math.min(video.videoWidth, video.videoHeight));
      const w = Math.max(120, Math.round(video.videoWidth * scale));
      const h = Math.max(120, Math.round(video.videoHeight * scale));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }

      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;

      ctx.drawImage(video, 0, 0, w, h);
      const rgbs = sampleGridFromCanvas(ctx, w, h, ROI_FRACTION);

      const rawClassified = rgbs.map((rgb) => classifyLiveRgb(rgb, capturedCenters));
      const centerFace = rawClassified[4];

      setDetectedFace(centerFace);
      setLiveRgbs(rgbs);
      setLiveColors(rawClassified);

      const st = stableStateRef.current;
      const now = performance.now();

      // Determine whether this face is eligible for auto-capture
      const isEligible = lockedFace
        ? centerFace === lockedFace
        : !capturedRaw[centerFace];

      if (!autoCaptureEnabled || now < st.cooldownUntil || !isEligible) {
        if (st.streak !== 0) {
          st.streak = 0;
          st.lastColorsKey = '';
          st.lastRgbs = null;
          st.targetFace = null;
          setStabilityProgress(0);
        }
        return;
      }

      const colorsKey = rawClassified.join('');
      let isPixelSteady = true;
      if (st.lastRgbs && st.lastRgbs.length === 9) {
        for (let i = 0; i < 9; i++) {
          const dr = Math.abs(rgbs[i].r - st.lastRgbs[i].r);
          const dg = Math.abs(rgbs[i].g - st.lastRgbs[i].g);
          const db = Math.abs(rgbs[i].b - st.lastRgbs[i].b);
          if (Math.max(dr, dg, db) > 18) {
            isPixelSteady = false;
            break;
          }
        }
      }

      if (st.targetFace === centerFace && colorsKey === st.lastColorsKey && isPixelSteady) {
        st.streak += 1;
      } else {
        st.targetFace = centerFace;
        st.streak = 1;
        st.lastColorsKey = colorsKey;
      }
      st.lastRgbs = rgbs;

      const pct = Math.min(100, Math.round((st.streak / REQUIRED_STREAK) * 100));
      setStabilityProgress(pct);

      if (st.streak >= REQUIRED_STREAK) {
        captureFaceWithRgbs(centerFace, rgbs);
      }
    }, 110);

    return () => window.clearInterval(interval);
  }, [
    isOpen,
    isReviewMode,
    cameraError,
    lockedFace,
    capturedRaw,
    capturedCenters,
    autoCaptureEnabled,
    captureFaceWithRgbs,
  ]);

  // Spacebar shortcut on laptop
  useEffect(() => {
    if (!isOpen || isReviewMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        handleManualCapture();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isReviewMode, handleManualCapture]);

  const handleCycleReviewSticker = (globalIdx: number) => {
    setReviewFacelets((prev) => {
      if (!prev) return prev;
      const next = prev.slice();
      const curr = next[globalIdx] as Face;
      const idx = PALETTE_ORDER.indexOf(curr);
      next[globalIdx] = PALETTE_ORDER[(idx + 1) % PALETTE_ORDER.length];
      return next;
    });
  };

  const handleReRunAutoOrient = () => {
    if (!reviewFacelets) return;
    const oriented = autoOrientFacelets(reviewFacelets);
    setReviewFacelets(oriented.facelets);
    setOrientMeta(oriented);
  };

  const handleResetAll = () => {
    setCapturedRaw({});
    setReviewFacelets(null);
    setOrientMeta(null);
    setIsReviewMode(false);
    setLockedFace(null);
  };

  const reviewValidation = useMemo(
    () => (reviewFacelets ? validateCube(reviewFacelets) : null),
    [reviewFacelets]
  );

  if (!isOpen) return null;

  const isDetectedAlreadyScanned = !lockedFace && Boolean(capturedRaw[detectedFace]);
  const rotatedSummary = orientMeta
    ? FACES.filter((f) => orientMeta.rotations[f] !== 0)
        .map((f) => `${f} +${orientMeta.rotations[f] * 90}°`)
        .join(', ')
    : '';

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg max-h-[95vh] flex flex-col overflow-hidden my-auto">
        {/* Modal Header */}
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2 bg-slate-50/80 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-sky-600 text-white flex items-center justify-center shrink-0">
              <Camera className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold text-slate-900 truncate">
                Quét Camera tự do · Tự xoay đúng góc cạnh
              </h3>
              <p className="text-[11px] text-slate-500">
                Đã quét {capturedCount}/6 mặt · Giơ mặt nào cũng được, không cần căn chiều
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-200/70 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 6-Face Progress Pills */}
        <div className="px-3 py-2 border-b border-slate-100 bg-white grid grid-cols-6 gap-1.5 shrink-0">
          {SCAN_ORDER.map((face) => {
            const done = Boolean(capturedRaw[face]);
            const isLocked = !isReviewMode && lockedFace === face;
            const isLiveTarget = !isReviewMode && !lockedFace && detectedFace === face && !done;
            const meta = COLOR_META[face];
            return (
              <button
                key={face}
                type="button"
                title={done ? `Bấm để quét lại mặt ${face}` : `Bấm để chọn quét mặt ${face}`}
                onClick={() => {
                  setIsReviewMode(false);
                  setLockedFace((prev) => (prev === face ? null : face));
                }}
                className={[
                  'flex items-center justify-center gap-1 py-1.5 px-1 rounded-lg border text-xs font-bold transition-all cursor-pointer',
                  isLocked || isLiveTarget
                    ? 'bg-sky-600 text-white border-sky-700 shadow-xs'
                    : done
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100',
                ].join(' ')}
              >
                <span
                  style={{ backgroundColor: meta.hex }}
                  className={`w-3 h-3 rounded-xs border shrink-0 ${
                    face === 'U' ? 'border-slate-300' : 'border-black/20'
                  }`}
                />
                <span>{face}</span>
                {done && !isLocked && <Check className="w-3 h-3 text-emerald-600 shrink-0" />}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="p-3 sm:p-4 overflow-y-auto space-y-3 flex-1">
          {!isReviewMode ? (
            <>
              {/* Smart Free-Order Instruction Banner */}
              <div className="rounded-xl bg-sky-50 border border-sky-200 px-3 py-2 flex items-start justify-between gap-2">
                <div className="flex items-start gap-2 text-xs leading-snug">
                  <Sparkles className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
                  <div>
                    {lockedFace ? (
                      <>
                        <div className="font-bold text-sky-950">
                          Đang chọn quét lại mặt {lockedFace} ({COLOR_META[lockedFace].nameVi})
                        </div>
                        <div className="text-sky-800 mt-0.5">
                          Giơ mặt có tâm <strong>{COLOR_META[lockedFace].nameVi}</strong> vào khung ở bất kỳ góc xoay nào.
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="font-bold text-sky-950">
                          Quét tự do: Giơ lần lượt 6 mặt bất kỳ vào khung 3×3
                        </div>
                        <div className="text-sky-800 mt-0.5">
                          Không cần nhớ thứ tự hay chiều xoay — xong 6 mặt app sẽ tự xoay đúng góc &amp; cạnh 100%.
                        </div>
                      </>
                    )}
                  </div>
                </div>
                {lockedFace && (
                  <button
                    type="button"
                    onClick={() => setLockedFace(null)}
                    className="text-[11px] font-bold text-sky-700 hover:underline shrink-0 cursor-pointer"
                  >
                    Tự do
                  </button>
                )}
              </div>

              {/* Camera Viewport */}
              <div className="relative w-full max-w-[340px] mx-auto aspect-square rounded-2xl overflow-hidden bg-slate-900 border border-slate-300 shadow-inner">
                {cameraError ? (
                  <div className="absolute inset-0 flex flex-col items-center justify-center p-5 text-center text-white space-y-3">
                    <AlertCircle className="w-8 h-8 text-rose-400" />
                    <p className="text-xs leading-relaxed text-slate-200">{cameraError}</p>
                    <button
                      type="button"
                      onClick={() => void startCamera(facingMode)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-xs font-semibold cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Thử lại
                    </button>
                  </div>
                ) : (
                  <div className={`relative w-full h-full ${isMirrored ? '-scale-x-100' : ''}`}>
                    <video
                      ref={videoRef}
                      playsInline
                      muted
                      autoPlay
                      className="w-full h-full object-cover"
                    />

                    {/* 3x3 Alignment Guide Box */}
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                      <div
                        style={{
                          width: `${ROI_FRACTION * 100}%`,
                          height: `${ROI_FRACTION * 100}%`,
                        }}
                        className={[
                          'grid grid-cols-3 grid-rows-3 gap-1.5 p-1 rounded-xl border-2 transition-colors shadow-[0_0_0_9999px_rgba(15,23,42,0.42)]',
                          autoCaptureEnabled && stabilityProgress > 0
                            ? 'border-emerald-400 ring-2 ring-emerald-400/50'
                            : isDetectedAlreadyScanned
                            ? 'border-amber-300/90'
                            : 'border-white/90',
                        ].join(' ')}
                      >
                        {Array.from({ length: 9 }).map((_, idx) => {
                          const detected = liveColors?.[idx];
                          const dotHex = detected ? COLOR_META[detected].hex : 'transparent';
                          const isCenter = idx === 4;
                          return (
                            <div
                              key={idx}
                              className={`relative rounded-lg border flex items-center justify-center ${
                                isCenter
                                  ? stabilityProgress > 0
                                    ? 'border-emerald-400 border-2'
                                    : 'border-amber-300 border-2'
                                  : 'border-white/75 border'
                              }`}
                            >
                              {detected && (
                                <span
                                  style={{ backgroundColor: dotHex }}
                                  className="w-4 h-4 rounded-full border-2 border-white shadow-md"
                                />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* Auto-capture status & progress overlay */}
                {!cameraError && !isStartingCamera && autoCaptureEnabled && (
                  <div className="pointer-events-none absolute bottom-2 left-3 right-3 bg-slate-900/82 backdrop-blur-xs rounded-xl px-3 py-1.5 text-white space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-semibold">
                      <span>
                        {stabilityProgress > 0
                          ? `Nhận diện mặt ${COLOR_META[detectedFace].nameVi} (${detectedFace}) · Giữ yên...`
                          : isDetectedAlreadyScanned
                          ? `Mặt ${COLOR_META[detectedFace].nameVi} (${detectedFace}) đã xong ✓ · Xoay sang mặt khác`
                          : lockedFace
                          ? `Đưa tâm màu ${COLOR_META[lockedFace].nameVi} (${lockedFace}) vào giữa`
                          : `Đưa 1 mặt chưa quét vào khung 3×3`}
                      </span>
                      {stabilityProgress > 0 && (
                        <span className="text-emerald-300 font-mono">{stabilityProgress}%</span>
                      )}
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-white/20 overflow-hidden">
                      <div
                        style={{ width: `${stabilityProgress}%` }}
                        className="h-full bg-emerald-400 transition-all duration-100"
                      />
                    </div>
                  </div>
                )}

                {isStartingCamera && (
                  <div className="absolute inset-0 bg-slate-900/75 flex items-center justify-center text-white text-xs font-semibold">
                    Đang mở Camera...
                  </div>
                )}

                {flashEffect && (
                  <div className="pointer-events-none absolute inset-0 bg-white/60 transition-opacity" />
                )}

                <canvas ref={canvasRef} className="hidden" />
              </div>

              {/* Camera Controls */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                  >
                    <SwitchCamera className="w-3.5 h-3.5" />
                    Đổi cam
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsMirrored((v) => !v)}
                    className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                      isMirrored
                        ? 'bg-sky-50 border-sky-300 text-sky-800'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <FlipHorizontal2 className="w-3.5 h-3.5" />
                    Gương
                  </button>
                  <button
                    type="button"
                    onClick={() => setAutoCaptureEnabled((v) => !v)}
                    className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                      autoCaptureEnabled
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {autoCaptureEnabled ? 'Tự chụp: Bật' : 'Tự chụp: Tắt'}
                  </button>
                </div>

                <button
                  type="button"
                  disabled={!liveRgbs || Boolean(cameraError) || isStartingCamera}
                  onClick={handleManualCapture}
                  className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:bg-slate-300 text-white text-xs sm:text-sm font-bold shadow-xs cursor-pointer disabled:cursor-not-allowed"
                >
                  <Camera className="w-4 h-4" />
                  Chụp ngay ({activeTargetFace})
                </button>
              </div>

              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>Bấm vào bất kỳ nút mặt nào ở trên nếu muốn quét lại riêng mặt đó.</span>
                {capturedCount === 6 && (
                  <button
                    type="button"
                    onClick={() => finalizeAndAutoOrient(capturedRaw as Record<Face, RGB[]>)}
                    className="font-bold text-sky-700 hover:underline cursor-pointer shrink-0 ml-2"
                  >
                    Xem kết quả →
                  </button>
                )}
              </div>
            </>
          ) : (
            /* REVIEW & FINE-TUNE MODE */
            <div className="space-y-3">
              {/* Auto-orientation status */}
              {reviewValidation &&
                (reviewValidation.valid ? (
                  <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2.5 text-xs text-emerald-900 space-y-0.5">
                    <div className="flex items-center gap-2 font-bold">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      Đã tự động xoay đúng góc &amp; cạnh 6 mặt (hợp lệ 100%)!
                    </div>
                    {rotatedSummary && (
                      <div className="text-[11px] text-emerald-700 pl-6">
                        Tự căn chỉnh hướng mặt: <span className="font-mono font-bold">{rotatedSummary}</span>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-2.5 text-xs text-amber-900 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-bold flex items-center gap-1.5">
                        <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                        Chưa khớp hoàn toàn ({reviewValidation.errors.length} lỗi)
                      </div>
                      <button
                        type="button"
                        onClick={handleReRunAutoOrient}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-200/80 hover:bg-amber-300/80 text-amber-950 text-[11px] font-bold cursor-pointer shrink-0"
                      >
                        <Wand2 className="w-3 h-3" />
                        Tự căn góc lại
                      </button>
                    </div>
                    <p className="text-[11px] text-amber-800">
                      Nếu có 1–2 ô bị lóa đèn nhận sai màu, hãy chạm vào ô đó để sửa rồi bấm{' '}
                      <strong>Tự căn góc lại</strong> (hoặc bấm Quét lại mặt bị lệch).
                    </p>
                  </div>
                ))}

              {reviewFacelets && (
                <div className="grid grid-cols-3 gap-2.5">
                  {SCAN_ORDER.map((face) => {
                    const base = FACE_OFFSET[face];
                    return (
                      <div
                        key={face}
                        className="bg-slate-50 border border-slate-200 rounded-xl p-2 flex flex-col items-center gap-1.5"
                      >
                        <div className="w-full flex items-center justify-between text-[11px]">
                          <span className="font-bold text-slate-700">
                            {face} · {COLOR_META[face].nameVi}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setIsReviewMode(false);
                              setLockedFace(face);
                            }}
                            className="text-sky-600 hover:underline font-semibold cursor-pointer"
                          >
                            Quét lại
                          </button>
                        </div>
                        <div className="w-full grid grid-cols-3 gap-1 bg-slate-800 p-1 rounded-lg">
                          {Array.from({ length: 9 }).map((_, localIdx) => {
                            const globalIdx = base + localIdx;
                            const isCenter = localIdx === 4;
                            const c = reviewFacelets[globalIdx];
                            const meta = COLOR_META[c];
                            return (
                              <button
                                key={globalIdx}
                                type="button"
                                disabled={isCenter}
                                onClick={() => handleCycleReviewSticker(globalIdx)}
                                style={{ backgroundColor: meta.hex }}
                                className={`w-full aspect-square rounded-[4px] flex items-center justify-center text-[10px] font-extrabold ${
                                  isCenter ? 'cursor-default' : 'cursor-pointer hover:brightness-90'
                                } ${meta.textClass}`}
                              >
                                {isCenter ? face : ''}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleResetAll}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Quét lại từ đầu
                </button>
                <button
                  type="button"
                  disabled={!reviewFacelets}
                  onClick={() => {
                    if (reviewFacelets) {
                      onApplyFacelets(reviewFacelets);
                      onClose();
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs sm:text-sm font-bold shadow-xs cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  Áp dụng lên khối 3D
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
