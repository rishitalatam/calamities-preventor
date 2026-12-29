import {useCallback, useEffect, useRef, useState, type ChangeEvent, type DragEvent} from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  CameraOff,
  CheckCircle2,
  Loader2,
  Recycle,
  RefreshCw,
  ScanLine,
  SwitchCamera,
  Trash2,
  Upload,
} from 'lucide-react';
import {PageHeaderBox, SectionHeaderBox, MiniHeaderBox} from '../components/HeaderBox';
import {useAuth} from '../context/AuthContext';
import {useEcoShield} from '../context/EcoShieldContext';
import type {NavPage, WasteAnalysisResult} from '../types';
import {prepareImageFile, type PreparedImage} from '../utils/image';
import {formatShortDate, generateUniqueId} from '../utils/risk';

interface ScannerPageProps {
  onNavigate: (page: NavPage) => void;
}

type CameraPermissionState = 'checking' | 'prompt' | 'granted' | 'denied' | 'unsupported';
type FacingMode = 'environment' | 'user';

function getConfidenceColor(level: WasteAnalysisResult['confidence']): string {
  if (level === 'High') return 'text-[#047857]';
  if (level === 'Moderate') return 'text-[#b45309]';
  return 'text-[#b91c1c]';
}

export function ScannerPage({onNavigate}: ScannerPageProps) {
  const {token} = useAuth();
  const {scans, addScanRecord, deleteScanRecord, clearScanHistory, setPrefillDraft, showToast} =
    useEcoShield();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [permissionState, setPermissionState] = useState<CameraPermissionState>('checking');
  const [facingMode, setFacingMode] = useState<FacingMode>('environment');
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [isStartingCamera, setIsStartingCamera] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const [capturedImage, setCapturedImage] = useState<PreparedImage | null>(null);
  const [imageSource, setImageSource] = useState<'camera' | 'upload' | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [notes, setNotes] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<WasteAnalysisResult | null>(null);
  const [analyzedAt, setAnalyzedAt] = useState<string | null>(null);

  const stopCameraTracks = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
  }, []);

  // Check current site camera permission status on mount
  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setPermissionState('unsupported');
      return;
    }

    let cancelled = false;
    let permStatus: PermissionStatus | null = null;

    const handleChange = () => {
      if (!cancelled && permStatus) {
        setPermissionState(permStatus.state as CameraPermissionState);
      }
    };

    if (navigator.permissions?.query) {
      navigator.permissions
        .query({name: 'camera' as PermissionName})
        .then((status) => {
          if (cancelled) return;
          permStatus = status;
          setPermissionState(status.state as CameraPermissionState);
          status.addEventListener('change', handleChange);
        })
        .catch(() => {
          if (!cancelled) setPermissionState('prompt');
        });
    } else {
      setPermissionState('prompt');
    }

    return () => {
      cancelled = true;
      if (permStatus) {
        permStatus.removeEventListener('change', handleChange);
      }
      stopCameraTracks();
    };
  }, [stopCameraTracks]);

  const startCamera = useCallback(
    async (requestedFacing: FacingMode = facingMode) => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setPermissionState('unsupported');
        setCameraError(
          'This browser does not expose camera access. Open EcoShield in a modern HTTPS browser.',
        );
        return;
      }

      setIsStartingCamera(true);
      setCameraError(null);
      setError(null);
      stopCameraTracks();

      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: {ideal: requestedFacing},
              width: {ideal: 1280},
              height: {ideal: 720},
            },
            audio: false,
          });
        } catch {
          // Fallback if requested facingMode isn't supported on desktop webcams
          stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          });
        }

        streamRef.current = stream;
        setPermissionState('granted');
        setIsCameraActive(true);
        setCapturedImage(null);

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {
            // Autoplay fallback handled by muted + playsInline attributes
          });
        }
      } catch (err) {
        const domErr = err as {name?: string; message?: string};
        if (domErr?.name === 'NotAllowedError' || domErr?.name === 'PermissionDeniedError') {
          setPermissionState('denied');
          setCameraError(
            'Camera permission was denied. Allow camera access in your browser site settings, then try again.',
          );
        } else if (domErr?.name === 'NotFoundError' || domErr?.name === 'DevicesNotFoundError') {
          setCameraError(
            'No camera lens was detected on this device. Connect a webcam or open EcoShield on a mobile device.',
          );
        } else if (domErr?.name === 'NotReadableError' || domErr?.name === 'TrackStartError') {
          setCameraError(
            'Your camera is currently being used by another application. Close it and try again.',
          );
        } else {
          setCameraError(
            domErr?.message || 'Unable to start the camera lens. Please check site permissions.',
          );
        }
      } finally {
        setIsStartingCamera(false);
      }
    },
    [facingMode, stopCameraTracks],
  );

  // Re-attach live stream whenever video element visibility updates
  useEffect(() => {
    if (isCameraActive && streamRef.current && videoRef.current) {
      if (videoRef.current.srcObject !== streamRef.current) {
        videoRef.current.srcObject = streamRef.current;
      }
      void videoRef.current.play().catch(() => {});
    }
  }, [isCameraActive, capturedImage]);

  const handleFlipLens = async () => {
    const nextFacing: FacingMode = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(nextFacing);
    if (isCameraActive) {
      await startCamera(nextFacing);
    }
  };

  const runAnalysis = useCallback(
    async (image: PreparedImage) => {
      setIsAnalyzing(true);
      setError(null);
      setResult(null);

      try {
        const headers: Record<string, string> = {'Content-Type': 'application/json'};
        if (token) {
          headers.Authorization = `Bearer ${token}`;
        }
        const response = await fetch('/api/waste/analyze', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            imageBase64: image.base64,
            mimeType: image.mimeType,
            notes: notes.trim(),
          }),
        });

        const payload = (await response.json().catch(() => ({}))) as {
          analysis?: WasteAnalysisResult;
          analyzedAt?: string;
          model?: string;
          error?: string;
        };

        if (!response.ok || !payload.analysis) {
          throw new Error(
            payload.error || 'Classification failed. Please retake a clearer frame and try again.',
          );
        }

        setResult(payload.analysis);
        const stamp = payload.analyzedAt ?? new Date().toISOString();
        setAnalyzedAt(stamp);

        addScanRecord({
          id: generateUniqueId('SCN', new Set(scans.map((s) => s.id))),
          imageDataUrl: image.dataUrl,
          analysis: payload.analysis,
          analyzedAt: stamp,
          model: payload.model ?? 'Gemini Vision Analysis',
        });

        showToast(`Scan complete: classified as ${payload.analysis.category}.`);
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Network error while reaching the AI classification service.';
        setError(message);
      } finally {
        setIsAnalyzing(false);
      }
    },
    [addScanRecord, notes, scans, showToast, token],
  );

  const handleCaptureAndScan = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !isCameraActive) {
      setCameraError('Start the camera lens before capturing a scan.');
      return;
    }

    const sourceWidth = video.videoWidth;
    const sourceHeight = video.videoHeight;
    if (!sourceWidth || !sourceHeight) {
      setCameraError('Camera stream is still warming up. Wait a moment and capture again.');
      return;
    }

    const maxDim = 1280;
    const scale = Math.min(1, maxDim / Math.max(sourceWidth, sourceHeight));
    const width = Math.max(1, Math.round(sourceWidth * scale));
    const height = Math.max(1, Math.round(sourceHeight * scale));

    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setCameraError('Could not read a frame from the camera viewfinder.');
      return;
    }

    ctx.drawImage(video, 0, 0, width, height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    const base64 = dataUrl.split(',')[1] ?? '';
    const frame: PreparedImage = {dataUrl, base64, mimeType: 'image/jpeg'};

    setImageSource('camera');
    setCapturedImage(frame);
    void runAnalysis(frame);
  };

  const handleImageFile = useCallback(
    async (file: File) => {
      setError(null);
      setCameraError(null);
      setResult(null);
      try {
        const prepared = await prepareImageFile(file);
        stopCameraTracks();
        setImageSource('upload');
        setCapturedImage(prepared);
        void runAnalysis(prepared);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load the selected image.');
      }
    },
    [runAnalysis, stopCameraTracks],
  );

  const handleFileInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      void handleImageFile(file);
    }
    event.target.value = '';
  };

  const handleDropImage = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      void handleImageFile(file);
    }
  };

  const handleRetake = async () => {
    setCapturedImage(null);
    setImageSource(null);
    setResult(null);
    setError(null);
    setAnalyzedAt(null);
    if (!isCameraActive) {
      await startCamera(facingMode);
    }
  };

  const handleCreateReport = () => {
    if (!result || !capturedImage) return;
    const drainageHint = result.drainageRiskNote.toLowerCase();
    const drainageBlockage =
      drainageHint.includes('block') || drainageHint.includes('obstruct') || drainageHint.includes('grate')
        ? 'Partial blockage'
        : 'None reported';

    stopCameraTracks();
    setPrefillDraft({
      title: result.title,
      category: result.category,
      description: `${result.description}${
        result.observations.length > 0 ? ` Observations: ${result.observations.join('; ')}.` : ''
      }`,
      imageUrl: capturedImage.dataUrl,
      drainageBlockage,
      aiConfidence: result.confidence,
      aiSummary: `${result.category} · Recyclability: ${result.recyclability}. ${result.drainageRiskNote}`,
    });
    onNavigate('report');
  };

  const permissionLabel =
    permissionState === 'granted'
      ? 'Camera access allowed'
      : permissionState === 'denied'
        ? 'Camera access blocked'
        : permissionState === 'unsupported'
          ? 'Camera unavailable'
          : 'Camera permission required';

  return (
    <div className="space-y-6">
      <PageHeaderBox
        accent="teal"
        icon={ScanLine}
        eyebrow="Real-Time Vision Classification"
        title="Live AI Camera Scanner"
        subtitle="Point your camera lens at waste items, or drop and browse an image from your desktop to classify it in real time with Gemini AI."
        right={
          <div className="px-3.5 py-2 rounded-lg bg-white/12 border border-white/20 text-xs text-white whitespace-nowrap">
            <span className="font-semibold">
              {permissionLabel}
            </span>
            {isCameraActive && (
              <span className="text-[#99f6e4]">
                {' '}
                · {facingMode === 'environment' ? 'Rear lens' : 'Front lens'}
              </span>
            )}
          </div>
        }
      />

      {/* Hidden frame capture canvas */}
      <canvas ref={canvasRef} className="hidden" />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Camera Viewfinder Column */}
        <div className="lg:col-span-5 bg-white border border-[#dce4df] rounded-xl overflow-hidden ecoshield-card">
          <SectionHeaderBox
            accent="teal"
            icon={Camera}
            title="Camera Lens & Upload"
            subtitle="Live frame capture or desktop image drop"
          />
          <div className="p-5 space-y-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDropImage}
            className={`relative aspect-[4/3] w-full rounded-xl overflow-hidden bg-[#082b20] transition-shadow ${
              isDragging ? 'ring-2 ring-[#059669] ring-offset-2' : ''
            }`}
          >
            {/* Live video stream */}
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`w-full h-full object-cover ${
                isCameraActive && !capturedImage ? 'block' : 'hidden'
              } ${facingMode === 'user' ? 'scale-x-[-1]' : ''}`}
            />

            {/* Captured frame freeze preview */}
            {capturedImage && (
              <img
                src={capturedImage.dataUrl}
                alt="Captured camera frame for AI waste scanning"
                className="w-full h-full object-cover"
              />
            )}

            {/* Idle / Permission Prompt Overlay */}
            {!isCameraActive && !capturedImage && (
              <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center text-white">
                <span className="w-12 h-12 rounded-xl bg-white/10 text-[#6ee7b7] flex items-center justify-center mb-3">
                  {permissionState === 'denied' || permissionState === 'unsupported' ? (
                    <CameraOff className="w-6 h-6" strokeWidth={1.7} />
                  ) : (
                    <Camera className="w-6 h-6" strokeWidth={1.7} />
                  )}
                </span>
                <p className="font-display text-base font-semibold">
                  {permissionState === 'denied'
                    ? 'Camera permission blocked'
                    : permissionState === 'unsupported'
                      ? 'Camera lens unavailable'
                      : 'Enable camera lens to scan'}
                </p>
                <p className="text-xs text-[#b7dfd0] mt-1.5 max-w-xs leading-relaxed">
                  {permissionState === 'denied'
                    ? 'Open your browser lock or site settings menu, allow Camera for this site, and click Start Camera again.'
                    : permissionState === 'unsupported'
                      ? 'Use a browser with camera support on HTTPS to run live lens waste scanning.'
                      : 'Grant site camera permission when prompted so EcoShield can stream your lens and analyze frames.'}
                </p>
              </div>
            )}

            {/* Subtle viewfinder corner framing guides when live */}
            {isCameraActive && !capturedImage && (
              <div className="pointer-events-none absolute inset-6">
                <span className="absolute top-0 left-0 w-6 h-6 border-t-2 border-l-2 border-[#6ee7b7]" />
                <span className="absolute top-0 right-0 w-6 h-6 border-t-2 border-r-2 border-[#6ee7b7]" />
                <span className="absolute bottom-0 left-0 w-6 h-6 border-b-2 border-l-2 border-[#6ee7b7]" />
                <span className="absolute bottom-0 right-0 w-6 h-6 border-b-2 border-r-2 border-[#6ee7b7]" />
              </div>
            )}

            {/* Scanning indicator overlay while analyzing */}
            {isAnalyzing && (
              <div className="absolute inset-0 bg-[#062118]/55 flex flex-col items-center justify-center text-white">
                <Loader2 className="w-7 h-7 text-[#6ee7b7] animate-spin mb-2" />
                <span className="text-xs font-medium">Classifying captured frame...</span>
              </div>
            )}
          </div>

          {cameraError && (
            <div className="p-3.5 rounded-lg bg-[#fef2f2] border border-[#fecaca] text-xs text-[#991b1b] flex items-start gap-2.5 leading-relaxed">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#dc2626]" />
              <span>{cameraError}</span>
            </div>
          )}

          {/* Optional context note */}
          <div>
            <label htmlFor="scan-notes" className="block text-xs font-medium text-[#425a51] mb-1.5">
              Optional observation note
            </label>
            <textarea
              id="scan-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., Next to roadside storm grate, wet packaging..."
              className="w-full px-3 py-2 text-sm bg-white border border-[#dce4df] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#059669]/30 focus:border-[#059669] resize-none"
            />
          </div>

          {/* Primary Camera Controls */}
          <div className="flex flex-wrap items-center gap-2.5">
            {!isCameraActive && !capturedImage && (
              <button
                type="button"
                onClick={() => void startCamera(facingMode)}
                disabled={isStartingCamera || permissionState === 'unsupported'}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#0a3326] hover:bg-[#0f4735] disabled:bg-[#8fa69d] rounded-lg transition-colors"
              >
                {isStartingCamera ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Requesting camera...
                  </>
                ) : (
                  <>
                    <Camera className="w-4 h-4" />
                    Start Camera
                  </>
                )}
              </button>
            )}

            {isCameraActive && !capturedImage && (
              <>
                <button
                  type="button"
                  onClick={handleCaptureAndScan}
                  disabled={isAnalyzing}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#059669] hover:bg-[#047857] disabled:bg-[#8fa69d] rounded-lg transition-colors"
                >
                  <ScanLine className="w-4 h-4" />
                  Capture &amp; Scan
                </button>
                <button
                  type="button"
                  onClick={() => void handleFlipLens()}
                  disabled={isStartingCamera}
                  className="px-3.5 py-2.5 text-sm font-medium text-[#10231c] bg-white hover:bg-[#eef3f0] border border-[#dce4df] rounded-lg transition-colors"
                  aria-label="Switch camera lens"
                  title="Switch rear / front lens"
                >
                  <SwitchCamera className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={stopCameraTracks}
                  className="px-3.5 py-2.5 text-sm font-medium text-[#b91c1c] bg-white hover:bg-[#fef2f2] border border-[#fecaca] rounded-lg transition-colors"
                  aria-label="Stop camera"
                  title="Stop camera"
                >
                  <CameraOff className="w-4 h-4" />
                </button>
              </>
            )}

            {capturedImage && (
              <>
                <button
                  type="button"
                  onClick={() => void handleRetake()}
                  disabled={isAnalyzing}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#0a3326] hover:bg-[#0f4735] disabled:bg-[#8fa69d] rounded-lg transition-colors"
                >
                  <RefreshCw className="w-4 h-4" />
                  {imageSource === 'upload' ? 'Switch to Camera' : 'Retake with Camera'}
                </button>
                <button
                  type="button"
                  onClick={() => void runAnalysis(capturedImage)}
                  disabled={isAnalyzing}
                  className="px-4 py-2.5 text-sm font-medium text-[#10231c] bg-white hover:bg-[#eef3f0] border border-[#dce4df] rounded-lg transition-colors disabled:opacity-50"
                >
                  Re-analyze
                </button>
              </>
            )}
          </div>

          {/* Desktop Drop & Browse Image Box Tool */}
          <div className="pt-3 border-t border-[#eef3f0]">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDropImage}
              onClick={() => {
                if (!isAnalyzing) fileInputRef.current?.click();
              }}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && !isAnalyzing) {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              role="button"
              tabIndex={0}
              aria-label="Drop or browse an image to scan"
              className={`border-2 border-dashed rounded-xl px-4 py-4 flex items-center gap-3.5 cursor-pointer transition-all backdrop-blur-md ${
                isDragging
                  ? 'border-[#059669] bg-[#ecfdf5]/80'
                  : 'border-[#bdd3c7] hover:border-[#059669] bg-white/55 hover:bg-white/75'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handleFileInputChange}
                className="hidden"
                aria-label="Browse waste images from device"
              />
              <span className="w-10 h-10 rounded-lg bg-[#e4f2eb] text-[#059669] flex items-center justify-center shrink-0">
                <Upload className="w-5 h-5" strokeWidth={1.8} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-[#10231c]">
                  {isDragging ? 'Drop image to scan now' : 'Browse or drop image'}
                </p>
                <p className="text-xs text-[#647a71] mt-0.5 leading-snug">
                  Desktop upload option · JPEG, PNG, WebP, or GIF up to 12 MB
                </p>
              </div>
              <span className="px-3 py-1.5 text-xs font-medium text-[#0a3326] bg-white border border-[#dce4df] rounded-md whitespace-nowrap shrink-0">
                Browse
              </span>
            </div>
          </div>

          <p className="text-xs text-[#647a71] leading-relaxed">
            Live video stays inside your browser. Only the single frame you capture or image you
            select is sent to the server for Gemini waste classification.
          </p>
          </div>
        </div>

        {/* Result Column */}
        <div className="lg:col-span-7 bg-white border border-[#dce4df] rounded-xl overflow-hidden min-h-[420px] flex flex-col ecoshield-card">
          <SectionHeaderBox
            accent="emerald"
            icon={Recycle}
            title="AI Classification Result"
            subtitle="Category, observations, recyclability, and disposal guidance"
          />
          <div className="p-6 flex-1 flex flex-col">
          {error && (
            <div className="mb-5 p-4 rounded-lg bg-[#fef2f2] border border-[#fecaca] text-[#991b1b] flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-[#dc2626]" />
              <div className="flex-1 text-sm">
                <p className="font-semibold">Classification Error</p>
                <p className="mt-1 leading-relaxed">{error}</p>
                {capturedImage && (
                  <button
                    type="button"
                    onClick={() => void runAnalysis(capturedImage)}
                    className="mt-2.5 text-xs font-semibold underline hover:no-underline"
                  >
                    Retry analysis
                  </button>
                )}
              </div>
            </div>
          )}

          {isAnalyzing && (
            <div className="flex-1 flex flex-col items-center justify-center py-12 text-center">
              <Loader2 className="w-8 h-8 text-[#059669] animate-spin mb-3" />
              <p className="font-display text-base font-semibold text-[#10231c]">
                Inspecting camera frame
              </p>
              <p className="text-xs text-[#647a71] mt-1 max-w-sm">
                Identifying material category, recyclability, disposal guidance, and visible
                drainage-risk indicators.
              </p>
            </div>
          )}

          {!isAnalyzing && !result && !error && (
            <div className="flex-1 flex flex-col items-center justify-center py-12 text-center">
              <span className="w-12 h-12 rounded-xl bg-[#eaf4ef] text-[#155d45] flex items-center justify-center mb-3">
                <Recycle className="w-6 h-6" strokeWidth={1.7} />
              </span>
              <h3 className="font-display text-base font-semibold text-[#10231c]">
                Ready to scan from camera lens
              </h3>
              <p className="text-sm text-[#647a71] mt-1.5 max-w-md leading-relaxed">
                Click Start Camera and allow site permission, frame the item inside the guides, and
                press Capture &amp; Scan to identify plastic, paper, metal, glass, organic waste,
                electronic waste, or mixed waste.
              </p>
            </div>
          )}

          {!isAnalyzing && result && (
            <div className="space-y-5">
              {!result.isWasteClear && (
                <div className="p-4 rounded-lg bg-[#fffbeb] border border-[#fde68a] text-[#92400e] flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-[#d97706]" />
                  <div className="text-sm">
                    <p className="font-semibold">Frame clarity warning</p>
                    <p className="mt-0.5 leading-relaxed">
                      {result.unclearReason ||
                        'The captured frame is unclear or does not clearly show identifiable waste. Move closer in brighter lighting and retake.'}
                    </p>
                  </div>
                </div>
              )}

              {/* Header */}
              <div className="pb-4 border-b border-[#eef3f0] flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[#647a71]">
                    Detected category ·{' '}
                    <span className="text-[#059669] font-semibold">{result.category}</span>
                    {result.secondaryCategories.length > 0 && (
                      <span> · Also visible: {result.secondaryCategories.join(', ')}</span>
                    )}
                  </p>
                  <h3 className="font-display text-xl font-bold text-[#10231c] mt-1">
                    {result.title}
                  </h3>
                </div>
                <div className="text-left sm:text-right shrink-0">
                  <p className="text-xs text-[#647a71]">Confidence</p>
                  <p className={`text-sm font-semibold ${getConfidenceColor(result.confidence)}`}>
                    {result.confidence}
                  </p>
                </div>
              </div>

              {/* Description */}
              <div>
                <MiniHeaderBox accent="teal" title="Description" className="mb-2" />
                <p className="text-sm text-[#10231c] leading-relaxed">{result.description}</p>
                <p className="text-xs text-[#647a71] mt-1.5">{result.confidenceRationale}</p>
              </div>

              {/* Recyclability & Drainage Note */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-4 border-y border-[#eef3f0]">
                <div>
                  <MiniHeaderBox accent="emerald" title="Recyclability" className="mb-2" />
                  <p className="text-sm font-semibold text-[#0a3326] mt-0.5">
                    {result.recyclability}
                  </p>
                  <p className="text-xs text-[#425a51] mt-1 leading-relaxed">
                    {result.recyclabilityNotes}
                  </p>
                </div>
                <div>
                  <MiniHeaderBox accent="amber" title="Drainage & Environment Note" className="mb-2" />
                  <p className="text-xs text-[#425a51] mt-1 leading-relaxed">
                    {result.drainageRiskNote}
                  </p>
                </div>
              </div>

              {/* Observations & Recommendations */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <MiniHeaderBox accent="sky" title="Key Observations" className="mb-2.5" />
                  <ul className="space-y-1.5 text-sm text-[#425a51]">
                    {result.observations.map((obs, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="text-[#059669] mt-0.5 shrink-0">•</span>
                        <span>{obs}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <MiniHeaderBox accent="lime" title="Disposal Recommendations" className="mb-2.5" />
                  <ul className="space-y-1.5 text-sm text-[#425a51]">
                    {result.disposalRecommendations.map((step, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-[#059669] mt-0.5 shrink-0" />
                        <span>{step}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {result.reuseIdeas.length > 0 && (
                <div className="ecoshield-glass-soft border rounded-lg p-4">
                  <MiniHeaderBox accent="forest" title="Reuse & Repurposing Ideas" className="mb-2" />
                  <ul className="space-y-1 text-xs text-[#425a51]">
                    {result.reuseIdeas.map((idea, idx) => (
                      <li key={idx}>• {idea}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Footer Actions */}
              <div className="pt-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <p className="text-xs text-[#647a71] font-mono tabular-nums">
                  {analyzedAt ? `Analyzed ${formatShortDate(analyzedAt)}` : 'Analysis complete'}
                </p>
                <button
                  type="button"
                  onClick={handleCreateReport}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#059669] hover:bg-[#047857] rounded-lg transition-colors whitespace-nowrap"
                >
                  Create Report from Scan
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
          </div>
        </div>
      </div>

      {/* Scan History */}
      {scans.length > 0 && (
        <section className="bg-white border border-[#dce4df] rounded-xl overflow-hidden ecoshield-card">
          <SectionHeaderBox
            accent="sage"
            icon={ScanLine}
            title={`Recent Scans (${scans.length})`}
            subtitle="Deleted photos move safely to the Recycle Bin"
            right={
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate('recycle-bin')}
                  className="text-xs font-semibold text-[#047857] hover:underline"
                >
                  Open Recycle Bin
                </button>
                <button
                  type="button"
                  onClick={clearScanHistory}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4d695f] hover:text-[#b91c1c]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Move all to bin
                </button>
              </div>
            }
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 p-4">
            {scans.slice(0, 8).map((item) => (
              <div
                key={item.id}
                className="group ecoshield-glass ecoshield-card-hover border rounded-lg overflow-hidden flex flex-col"
              >
                <button
                  type="button"
                  onClick={() => {
                    setCapturedImage({
                      dataUrl: item.imageDataUrl,
                      base64: item.imageDataUrl.split(',')[1] ?? '',
                      mimeType: 'image/jpeg',
                    });
                    setImageSource('upload');
                    setResult(item.analysis);
                    setAnalyzedAt(item.analyzedAt);
                    setError(null);
                    window.scrollTo({top: 0, behavior: 'smooth'});
                  }}
                  className="text-left flex-1 flex flex-col"
                >
                  <div className="aspect-[16/10] w-full bg-[#e5eee9] overflow-hidden">
                    <img
                      src={item.imageDataUrl}
                      alt={item.analysis.title}
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform"
                    />
                  </div>
                  <div className="p-3">
                    <p className="text-xs font-medium text-[#059669]">{item.analysis.category}</p>
                    <p className="text-sm font-medium text-[#10231c] truncate mt-0.5">
                      {item.analysis.title}
                    </p>
                    <p className="text-xs text-[#647a71] mt-0.5">
                      {item.analysis.confidence} confidence · {formatShortDate(item.analyzedAt)}
                    </p>
                  </div>
                </button>
                <div className="px-3 pb-2.5 pt-1 border-t border-[#eef3f0] flex justify-end">
                  <button
                    type="button"
                    onClick={() => deleteScanRecord(item.id)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#647a71] hover:text-[#b91c1c] transition-colors"
                    aria-label={`Move ${item.analysis.title} to Recycle Bin`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Recycle Bin
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
