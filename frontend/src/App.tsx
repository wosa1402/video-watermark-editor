import {
  ChevronLeft,
  ChevronRight,
  Download,
  Image as ImageIcon,
  Loader2,
  Play,
  RotateCcw,
  Upload,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type Konva from "konva";
import {
  ChangeEvent,
  DragEvent as ReactDragEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Ellipse as KonvaEllipse,
  Image as KonvaImage,
  Layer,
  Rect,
  Stage,
  Text as KonvaText,
  Transformer,
} from "react-konva";

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000";

interface FontOption {
  value: string;
  label: string;
  cssFamily: string;
  fontUrl: string;
}

const BUILT_IN_FONT_OPTIONS: readonly FontOption[] = [
  {
    value: "metropolis_medium",
    label: "Metropolis Medium",
    cssFamily: '"Watermark Metropolis Medium", Arial, sans-serif',
    fontUrl: `${API_BASE}/api/fonts/metropolis_medium`,
  },
  {
    value: "metropolis_regular",
    label: "Metropolis Regular",
    cssFamily: '"Watermark Metropolis Regular", Arial, sans-serif',
    fontUrl: `${API_BASE}/api/fonts/metropolis_regular`,
  },
  {
    value: "metropolis_semibold",
    label: "Metropolis SemiBold",
    cssFamily: '"Watermark Metropolis SemiBold", Arial, sans-serif',
    fontUrl: `${API_BASE}/api/fonts/metropolis_semibold`,
  },
  {
    value: "metropolis_bold",
    label: "Metropolis Bold",
    cssFamily: '"Watermark Metropolis Bold", Arial, sans-serif',
    fontUrl: `${API_BASE}/api/fonts/metropolis_bold`,
  },
  {
    value: "dejavu_sans",
    label: "DejaVu Sans Regular",
    cssFamily: '"Watermark DejaVu Sans Regular", Arial, sans-serif',
    fontUrl: `${API_BASE}/api/fonts/dejavu_sans`,
  },
  {
    value: "dejavu_sans_bold",
    label: "DejaVu Sans Bold",
    cssFamily: '"Watermark DejaVu Sans Bold", Arial, sans-serif',
    fontUrl: `${API_BASE}/api/fonts/dejavu_sans_bold`,
  },
  {
    value: "dejavu_serif",
    label: "DejaVu Serif Regular",
    cssFamily: '"Watermark DejaVu Serif Regular", Georgia, serif',
    fontUrl: `${API_BASE}/api/fonts/dejavu_serif`,
  },
  {
    value: "dejavu_serif_bold",
    label: "DejaVu Serif Bold",
    cssFamily: '"Watermark DejaVu Serif Bold", Georgia, serif',
    fontUrl: `${API_BASE}/api/fonts/dejavu_serif_bold`,
  },
  {
    value: "dejavu_mono",
    label: "DejaVu Mono Regular",
    cssFamily: '"Watermark DejaVu Mono Regular", "Courier New", monospace',
    fontUrl: `${API_BASE}/api/fonts/dejavu_mono`,
  },
  {
    value: "dejavu_mono_bold",
    label: "DejaVu Mono Bold",
    cssFamily: '"Watermark DejaVu Mono Bold", "Courier New", monospace',
    fontUrl: `${API_BASE}/api/fonts/dejavu_mono_bold`,
  },
  {
    value: "liberation_sans",
    label: "Liberation Sans Regular",
    cssFamily: '"Watermark Liberation Sans Regular", Arial, sans-serif',
    fontUrl: `${API_BASE}/api/fonts/liberation_sans`,
  },
  {
    value: "liberation_sans_bold",
    label: "Liberation Sans Bold",
    cssFamily: '"Watermark Liberation Sans Bold", Arial, sans-serif',
    fontUrl: `${API_BASE}/api/fonts/liberation_sans_bold`,
  },
  {
    value: "liberation_sans_italic",
    label: "Liberation Sans Italic",
    cssFamily: '"Watermark Liberation Sans Italic", Arial, sans-serif',
    fontUrl: `${API_BASE}/api/fonts/liberation_sans_italic`,
  },
  {
    value: "liberation_sans_bold_italic",
    label: "Liberation Sans Bold Italic",
    cssFamily: '"Watermark Liberation Sans Bold Italic", Arial, sans-serif',
    fontUrl: `${API_BASE}/api/fonts/liberation_sans_bold_italic`,
  },
  {
    value: "liberation_sans_narrow",
    label: "Liberation Sans Narrow Regular",
    cssFamily: '"Watermark Liberation Sans Narrow Regular", "Arial Narrow", Arial, sans-serif',
    fontUrl: `${API_BASE}/api/fonts/liberation_sans_narrow`,
  },
  {
    value: "liberation_sans_narrow_bold",
    label: "Liberation Sans Narrow Bold",
    cssFamily: '"Watermark Liberation Sans Narrow Bold", "Arial Narrow", Arial, sans-serif',
    fontUrl: `${API_BASE}/api/fonts/liberation_sans_narrow_bold`,
  },
  {
    value: "liberation_sans_narrow_italic",
    label: "Liberation Sans Narrow Italic",
    cssFamily: '"Watermark Liberation Sans Narrow Italic", "Arial Narrow", Arial, sans-serif',
    fontUrl: `${API_BASE}/api/fonts/liberation_sans_narrow_italic`,
  },
  {
    value: "liberation_sans_narrow_bold_italic",
    label: "Liberation Sans Narrow Bold Italic",
    cssFamily: '"Watermark Liberation Sans Narrow Bold Italic", "Arial Narrow", Arial, sans-serif',
    fontUrl: `${API_BASE}/api/fonts/liberation_sans_narrow_bold_italic`,
  },
  {
    value: "liberation_serif",
    label: "Liberation Serif Regular",
    cssFamily: '"Watermark Liberation Serif Regular", "Times New Roman", serif',
    fontUrl: `${API_BASE}/api/fonts/liberation_serif`,
  },
  {
    value: "liberation_serif_bold",
    label: "Liberation Serif Bold",
    cssFamily: '"Watermark Liberation Serif Bold", "Times New Roman", serif',
    fontUrl: `${API_BASE}/api/fonts/liberation_serif_bold`,
  },
  {
    value: "liberation_serif_italic",
    label: "Liberation Serif Italic",
    cssFamily: '"Watermark Liberation Serif Italic", "Times New Roman", serif',
    fontUrl: `${API_BASE}/api/fonts/liberation_serif_italic`,
  },
  {
    value: "liberation_serif_bold_italic",
    label: "Liberation Serif Bold Italic",
    cssFamily: '"Watermark Liberation Serif Bold Italic", "Times New Roman", serif',
    fontUrl: `${API_BASE}/api/fonts/liberation_serif_bold_italic`,
  },
  {
    value: "liberation_mono",
    label: "Liberation Mono Regular",
    cssFamily: '"Watermark Liberation Mono Regular", "Courier New", monospace',
    fontUrl: `${API_BASE}/api/fonts/liberation_mono`,
  },
  {
    value: "liberation_mono_bold",
    label: "Liberation Mono Bold",
    cssFamily: '"Watermark Liberation Mono Bold", "Courier New", monospace',
    fontUrl: `${API_BASE}/api/fonts/liberation_mono_bold`,
  },
  {
    value: "liberation_mono_italic",
    label: "Liberation Mono Italic",
    cssFamily: '"Watermark Liberation Mono Italic", "Courier New", monospace',
    fontUrl: `${API_BASE}/api/fonts/liberation_mono_italic`,
  },
  {
    value: "liberation_mono_bold_italic",
    label: "Liberation Mono Bold Italic",
    cssFamily: '"Watermark Liberation Mono Bold Italic", "Courier New", monospace',
    fontUrl: `${API_BASE}/api/fonts/liberation_mono_bold_italic`,
  },
  {
    value: "noto_sans_cjk",
    label: "Noto Sans CJK Regular",
    cssFamily: '"Watermark Noto Sans CJK Regular", "Microsoft YaHei", "PingFang SC", sans-serif',
    fontUrl: `${API_BASE}/api/fonts/noto_sans_cjk`,
  },
  {
    value: "noto_sans_cjk_bold",
    label: "Noto Sans CJK Bold",
    cssFamily: '"Watermark Noto Sans CJK Bold", "Microsoft YaHei", "PingFang SC", sans-serif',
    fontUrl: `${API_BASE}/api/fonts/noto_sans_cjk_bold`,
  },
  {
    value: "noto_serif_cjk",
    label: "Noto Serif CJK Regular",
    cssFamily: '"Watermark Noto Serif CJK Regular", "Songti SC", SimSun, serif',
    fontUrl: `${API_BASE}/api/fonts/noto_serif_cjk`,
  },
  {
    value: "noto_serif_cjk_bold",
    label: "Noto Serif CJK Bold",
    cssFamily: '"Watermark Noto Serif CJK Bold", "Songti SC", SimSun, serif',
    fontUrl: `${API_BASE}/api/fonts/noto_serif_cjk_bold`,
  },
  {
    value: "wqy_microhei",
    label: "文泉驿微米黑",
    cssFamily: '"Watermark WenQuanYi Micro Hei", "Microsoft YaHei", "PingFang SC", sans-serif',
    fontUrl: `${API_BASE}/api/fonts/wqy_microhei`,
  },
  {
    value: "wqy_zenhei",
    label: "文泉驿正黑",
    cssFamily: '"Watermark WenQuanYi Zen Hei", "Microsoft YaHei", "PingFang SC", sans-serif',
    fontUrl: `${API_BASE}/api/fonts/wqy_zenhei`,
  },
] as const;

type FontFamily = string;
type ShapeKind = "rectangle" | "ellipse";
type JobStatus = "queued" | "processing" | "completed" | "failed";
type WatermarkSelection = "text" | "image" | "shape" | null;
type ControlTab = Exclude<WatermarkSelection, null>;
type UploadDropTarget = "video" | "image";
const fontFaceLoadPromises = new Map<string, Promise<void>>();

interface PreviewZoomAnchor {
  pointerFrameX: number;
  pointerFrameY: number;
  stageRatioX: number;
  stageRatioY: number;
}
type ShapeCornerRadiusKey =
  | "cornerRadiusTopLeft"
  | "cornerRadiusTopRight"
  | "cornerRadiusBottomRight"
  | "cornerRadiusBottomLeft";

const MIN_TEXT_WIDTH = 40;
const MIN_FONT_SIZE = 8;
const MIN_WATERMARK_SIZE = 12;
const MIN_PREVIEW_ZOOM_PERCENT = 25;
const MAX_PREVIEW_ZOOM_PERCENT = 400;
const PREVIEW_ZOOM_STEP = 10;
const DEFAULT_PREVIEW_ZOOM_PERCENT = 100;
const WHEEL_ZOOM_PERCENT_PER_PIXEL = 0.2;
const MAX_WHEEL_ZOOM_DELTA_PERCENT = 30;
const PREVIEW_FRAME_DEBOUNCE_MS = 350;
const DEFAULT_PREVIEW_FRAME_STEP_SECONDS = 0.1;
const TRANSFORMER_ANCHOR_SIZE = 16;
const TRANSFORMER_STROKE_WIDTH = 1.5;
const WATERMARK_NUDGE_STEP = 1;
const WATERMARK_NUDGE_FAST_STEP = 10;
const VIDEO_FILE_EXTENSIONS = [".mp4", ".mov", ".m4v", ".avi", ".mkv", ".webm"];

const SHAPE_CORNER_RADIUS_FIELDS: Array<{ key: ShapeCornerRadiusKey; label: string }> = [
  { key: "cornerRadiusTopLeft", label: "左上" },
  { key: "cornerRadiusTopRight", label: "右上" },
  { key: "cornerRadiusBottomRight", label: "右下" },
  { key: "cornerRadiusBottomLeft", label: "左下" },
];

interface UploadVideoResponse {
  video_id: string;
  filename: string;
  preview_url: string;
  duration_seconds: number;
  frame_rate?: number | null;
  frame_count?: number | null;
  preview_time_seconds: number;
}

interface PreviewFrameResponse {
  video_id: string;
  preview_url: string;
  duration_seconds: number;
  frame_rate?: number | null;
  frame_count?: number | null;
  preview_time_seconds: number;
}

interface UploadWatermarkImageResponse {
  image_asset_id: string;
  filename: string;
  image_url: string;
}

interface UploadWatermarkFontResponse {
  font_asset_id: string;
  filename: string;
  font_family: string;
  font_url: string;
}

interface JobResponse {
  job_id: string;
  video_id: string;
  status: JobStatus;
  message?: string;
  output_url?: string;
  download_url?: string;
}

interface TextWatermarkState {
  enabled: boolean;
  x: number;
  y: number;
  width: number;
  opacity: number;
  text: string;
  fontSize: number;
  fontFamily: FontFamily;
  color: string;
}

interface ImageWatermarkState {
  enabled: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
  opacity: number;
  imageAssetId?: string;
  imageUrl?: string;
}

interface ShapeWatermarkState {
  enabled: boolean;
  shape: ShapeKind;
  x: number;
  y: number;
  width: number;
  height: number;
  opacity: number;
  color: string;
  cornerRadiusTopLeft: number;
  cornerRadiusTopRight: number;
  cornerRadiusBottomRight: number;
  cornerRadiusBottomLeft: number;
}

const initialTextWatermark: TextWatermarkState = {
  enabled: true,
  x: 64,
  y: 64,
  width: 280,
  opacity: 0.85,
  text: "Watermark",
  fontSize: 48,
  fontFamily: "metropolis_medium",
  color: "#ffffff",
};

const initialImageWatermark: ImageWatermarkState = {
  enabled: false,
  x: 120,
  y: 120,
  width: 0,
  height: 0,
  opacity: 0.85,
};

const initialShapeWatermark: ShapeWatermarkState = {
  enabled: false,
  shape: "rectangle",
  x: 180,
  y: 180,
  width: 220,
  height: 120,
  opacity: 0.5,
  color: "#22c55e",
  cornerRadiusTopLeft: 0,
  cornerRadiusTopRight: 0,
  cornerRadiusBottomRight: 0,
  cornerRadiusBottomLeft: 0,
};

function App() {
  const [video, setVideo] = useState<UploadVideoResponse | null>(null);
  const [textWatermark, setTextWatermark] = useState<TextWatermarkState>(initialTextWatermark);
  const [imageWatermark, setImageWatermark] = useState<ImageWatermarkState>(initialImageWatermark);
  const [shapeWatermark, setShapeWatermark] = useState<ShapeWatermarkState>(initialShapeWatermark);
  const [customFontOptions, setCustomFontOptions] = useState<FontOption[]>([]);
  const [job, setJob] = useState<JobResponse | null>(null);
  const [isUploadingVideo, setIsUploadingVideo] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isUploadingFont, setIsUploadingFont] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isUpdatingPreviewFrame, setIsUpdatingPreviewFrame] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [canvasWidth, setCanvasWidth] = useState(720);
  const [previewZoomPercent, setPreviewZoomPercent] = useState(DEFAULT_PREVIEW_ZOOM_PERCENT);
  const [previewTimeSeconds, setPreviewTimeSeconds] = useState(0);
  const [dragUploadTarget, setDragUploadTarget] = useState<UploadDropTarget | null>(null);
  const [selectedWatermark, setSelectedWatermark] = useState<WatermarkSelection>("text");
  const [activeControlTab, setActiveControlTab] = useState<ControlTab>("text");

  const editorRef = useRef<HTMLDivElement | null>(null);
  const dragDepthRef = useRef(0);
  const previewImageRef = useRef<HTMLImageElement | null>(null);
  const previewZoomPercentRef = useRef(DEFAULT_PREVIEW_ZOOM_PERCENT);
  const pendingPreviewZoomAnchorRef = useRef<PreviewZoomAnchor | null>(null);
  const pendingPreviewWheelZoomDeltaRef = useRef(0);
  const pendingPreviewWheelPointerRef = useRef<{ clientX: number; clientY: number } | null>(null);
  const previewZoomAnimationFrameRef = useRef<number | null>(null);
  const textRef = useRef<Konva.Text | null>(null);
  const imageRef = useRef<Konva.Image | null>(null);
  const shapeRectRef = useRef<Konva.Rect | null>(null);
  const shapeEllipseRef = useRef<Konva.Ellipse | null>(null);
  const transformerRef = useRef<Konva.Transformer | null>(null);
  const previewFrameRequestRef = useRef(0);
  const fontOptions = useMemo(() => [...BUILT_IN_FONT_OPTIONS, ...customFontOptions], [customFontOptions]);
  const selectedFontOption = useMemo(
    () => fontOptions.find((font) => font.value === textWatermark.fontFamily) ?? BUILT_IN_FONT_OPTIONS[0],
    [fontOptions, textWatermark.fontFamily],
  );
  const fontLoadVersion = useWatermarkFontFace(selectedFontOption);

  const previewUrl = video ? toAbsoluteUrl(video.preview_url) : undefined;
  const [previewImage, previewSize] = useHtmlImage(previewUrl);
  const [watermarkImage, watermarkImageSize] = useHtmlImage(imageWatermark.imageUrl);
  const previewDurationSeconds = video?.duration_seconds ?? 0;
  const previewFrameStep = getPreviewFrameStep(video?.frame_rate);
  const previewFrameCount = getPreviewFrameCount(video);
  const previewFrameIndex = getPreviewFrameIndex(previewTimeSeconds, video?.frame_rate, previewFrameCount);
  const previewMaxFrameIndex = getMaxPreviewFrameIndex(video);
  const hasPreviewTimeline = Boolean(video && previewDurationSeconds > 0);
  const hasFrameNumberControl = previewFrameIndex !== null && Boolean(video?.frame_rate);
  const canNudgePreviewBackward = hasPreviewTimeline && previewTimeSeconds > 0;
  const canNudgePreviewForward =
    hasPreviewTimeline && previewTimeSeconds < Math.max(0, previewDurationSeconds - previewFrameStep / 2);

  const fitStageScale = useMemo(() => {
    if (!previewSize.width || !previewSize.height) {
      return 1;
    }
    return Math.min(1, canvasWidth / previewSize.width);
  }, [canvasWidth, previewSize.height, previewSize.width]);
  const stageScale = Math.max(
    0.001,
    getFiniteNumber(fitStageScale * (previewZoomPercent / DEFAULT_PREVIEW_ZOOM_PERCENT), 1),
  );

  const stageWidth = Math.max(1, Math.round((previewSize.width || canvasWidth) * stageScale));
  const stageHeight = Math.max(1, Math.round((previewSize.height || 420) * stageScale));

  const hasTextWatermark = textWatermark.enabled && textWatermark.text.trim().length > 0;
  const canShowImageWatermark = imageWatermark.enabled && Boolean(imageWatermark.imageAssetId);
  const hasImageWatermark =
    canShowImageWatermark && imageWatermark.width >= 1 && imageWatermark.height >= 1;
  const hasShapeWatermark = shapeWatermark.enabled && shapeWatermark.width >= 1 && shapeWatermark.height >= 1;
  const canProcess = Boolean(video) && (hasTextWatermark || hasImageWatermark || hasShapeWatermark);
  const maxShapeCornerRadius = getMaxShapeCornerRadius(shapeWatermark.width, shapeWatermark.height);
  const uniformShapeCornerRadius = getUniformShapeCornerRadius(shapeWatermark);

  useEffect(() => {
    if (!editorRef.current) {
      return;
    }

    const observer = new ResizeObserver(([entry]) => {
      setCanvasWidth(Math.max(320, Math.floor(entry.contentRect.width)));
    });
    observer.observe(editorRef.current);

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    previewImageRef.current = previewImage;
  }, [previewImage]);

  useEffect(() => {
    textRef.current?.getLayer()?.batchDraw();
  }, [fontLoadVersion, textWatermark.fontFamily]);

  useEffect(() => {
    previewZoomPercentRef.current = previewZoomPercent;
  }, [previewZoomPercent]);

  useLayoutEffect(() => {
    const anchor = pendingPreviewZoomAnchorRef.current;
    const frame = editorRef.current;
    const stageElement = frame?.querySelector<HTMLElement>(".konvajs-content");
    if (!anchor || !frame || !stageElement) {
      return;
    }

    const frameRect = frame.getBoundingClientRect();
    const stageRect = stageElement.getBoundingClientRect();
    const targetClientX = frameRect.left + anchor.pointerFrameX;
    const targetClientY = frameRect.top + anchor.pointerFrameY;
    const anchoredStageClientX = stageRect.left + stageRect.width * anchor.stageRatioX;
    const anchoredStageClientY = stageRect.top + stageRect.height * anchor.stageRatioY;

    frame.scrollLeft += anchoredStageClientX - targetClientX;
    frame.scrollTop += anchoredStageClientY - targetClientY;
    pendingPreviewZoomAnchorRef.current = null;
  }, [previewZoomPercent, stageHeight, stageWidth]);

  useEffect(() => {
    if (!video) {
      previewFrameRequestRef.current += 1;
      setIsUpdatingPreviewFrame(false);
      return;
    }

    const targetTimeSeconds = clampPreviewTimeSeconds(previewTimeSeconds, previewDurationSeconds);
    if (!arePreviewTimesEqual(targetTimeSeconds, previewTimeSeconds, previewFrameStep)) {
      setPreviewTimeSeconds(targetTimeSeconds);
      return;
    }

    if (arePreviewTimesEqual(targetTimeSeconds, video.preview_time_seconds, previewFrameStep)) {
      previewFrameRequestRef.current += 1;
      setIsUpdatingPreviewFrame(false);
      return;
    }

    setIsUpdatingPreviewFrame(true);
    const requestId = previewFrameRequestRef.current + 1;
    previewFrameRequestRef.current = requestId;
    const timeoutId = window.setTimeout(async () => {
      try {
        const response = await requestJson<PreviewFrameResponse>(
          `${API_BASE}/api/videos/${video.video_id}/preview-frame`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ time_seconds: targetTimeSeconds }),
          },
        );

        if (previewFrameRequestRef.current !== requestId) {
          return;
        }

        setVideo((current) =>
          current?.video_id === response.video_id
            ? {
                ...current,
                preview_url: response.preview_url,
                duration_seconds: response.duration_seconds,
                frame_rate: response.frame_rate,
                frame_count: response.frame_count,
                preview_time_seconds: response.preview_time_seconds,
              }
            : current,
        );
        setPreviewTimeSeconds(response.preview_time_seconds);
        setError(null);
      } catch (requestError) {
        if (previewFrameRequestRef.current === requestId) {
          setError(getErrorMessage(requestError));
        }
      } finally {
        if (previewFrameRequestRef.current === requestId) {
          setIsUpdatingPreviewFrame(false);
        }
      }
    }, PREVIEW_FRAME_DEBOUNCE_MS);

    return () => window.clearTimeout(timeoutId);
  }, [
    previewDurationSeconds,
    previewFrameStep,
    previewTimeSeconds,
    video?.preview_time_seconds,
    video?.video_id,
  ]);

  useEffect(() => {
    if (!previewSize.width || !previewSize.height || !video) {
      return;
    }

    setTextWatermark((current) => ({
      ...current,
      x: Math.round(previewSize.width * 0.08),
      y: Math.round(previewSize.height * 0.08),
      width: Math.round(previewSize.width * 0.28),
      fontSize: Math.max(24, Math.round(previewSize.width * 0.045)),
    }));

    setImageWatermark((current) => ({
      ...current,
      x: current.x || Math.round(previewSize.width * 0.62),
      y: current.y || Math.round(previewSize.height * 0.08),
    }));

    setShapeWatermark((current) => ({
      ...current,
      x: Math.round(previewSize.width * 0.64),
      y: Math.round(previewSize.height * 0.64),
      width: Math.max(1, Math.round(previewSize.width * 0.22)),
      height: Math.max(1, Math.round(previewSize.height * 0.14)),
    }));
  }, [previewSize.height, previewSize.width, video?.video_id]);

  useEffect(() => {
    if (!watermarkImageSize.width || !watermarkImageSize.height || !previewSize.width) {
      return;
    }

    setImageWatermark((current) => {
      if (current.width > 0 && current.height > 0) {
        return current;
      }

      const width = Math.round(previewSize.width * 0.22);
      const height = Math.round(width * (watermarkImageSize.height / watermarkImageSize.width));
      return {
        ...current,
        width,
        height,
      };
    });
  }, [previewSize.width, watermarkImageSize.height, watermarkImageSize.width]);

  useEffect(() => {
    if (!job || job.status === "completed" || job.status === "failed") {
      return;
    }

    const intervalId = window.setInterval(async () => {
      try {
        const nextJob = await requestJson<JobResponse>(`${API_BASE}/api/jobs/${job.job_id}`);
        setJob(nextJob);
        if (nextJob.status === "completed" || nextJob.status === "failed") {
          setIsProcessing(false);
        }
      } catch (requestError) {
        setError(getErrorMessage(requestError));
        setIsProcessing(false);
      }
    }, 1500);

    return () => window.clearInterval(intervalId);
  }, [job]);

  useEffect(() => {
    if (
      (selectedWatermark === "text" && !hasTextWatermark) ||
      (selectedWatermark === "image" && !canShowImageWatermark) ||
      (selectedWatermark === "shape" && !hasShapeWatermark)
    ) {
      setSelectedWatermark(null);
    }
  }, [canShowImageWatermark, hasShapeWatermark, hasTextWatermark, selectedWatermark]);

  useEffect(() => {
    if (selectedWatermark) {
      setActiveControlTab(selectedWatermark);
    }
  }, [selectedWatermark]);

  useEffect(() => {
    const transformer = transformerRef.current;
    if (!transformer) {
      return;
    }

    const selectedNode =
      selectedWatermark === "text"
        ? textRef.current
        : selectedWatermark === "image"
          ? imageRef.current
          : selectedWatermark === "shape" && shapeWatermark.shape === "rectangle"
            ? shapeRectRef.current
            : selectedWatermark === "shape"
              ? shapeEllipseRef.current
              : null;

    transformer.nodes(selectedNode ? [selectedNode] : []);
    transformer.getLayer()?.batchDraw();
  }, [
    selectedWatermark,
    shapeWatermark.shape,
    hasTextWatermark,
    canShowImageWatermark,
    hasShapeWatermark,
    stageScale,
    previewImage,
    watermarkImage,
  ]);

  const updateTextWatermark = useCallback((updates: Partial<TextWatermarkState>) => {
    setTextWatermark((current) => normalizeTextWatermark({ ...current, ...updates }, current));
  }, []);

  const updateImageWatermark = useCallback((updates: Partial<ImageWatermarkState>) => {
    setImageWatermark((current) => normalizeImageWatermark({ ...current, ...updates }, current));
  }, []);

  const updateShapeWatermark = useCallback((updates: Partial<ShapeWatermarkState>) => {
    setShapeWatermark((current) => normalizeShapeWatermark({ ...current, ...updates }, current));
  }, []);

  const nudgeSelectedWatermark = useCallback(
    (deltaX: number, deltaY: number) => {
      if (selectedWatermark === "text" && hasTextWatermark) {
        setTextWatermark((current) =>
          normalizeTextWatermark(
            {
              ...current,
              x: current.x + deltaX,
              y: current.y + deltaY,
            },
            current,
          ),
        );
        return;
      }

      if (selectedWatermark === "image" && canShowImageWatermark) {
        setImageWatermark((current) =>
          normalizeImageWatermark(
            {
              ...current,
              x: current.x + deltaX,
              y: current.y + deltaY,
            },
            current,
          ),
        );
        return;
      }

      if (selectedWatermark === "shape" && hasShapeWatermark) {
        setShapeWatermark((current) =>
          normalizeShapeWatermark(
            {
              ...current,
              x: current.x + deltaX,
              y: current.y + deltaY,
            },
            current,
          ),
        );
      }
    },
    [canShowImageWatermark, hasShapeWatermark, hasTextWatermark, selectedWatermark],
  );

  useEffect(() => {
    function handleWatermarkKeyDown(event: KeyboardEvent) {
      if (!selectedWatermark || isEditableKeyboardTarget(event.target)) {
        return;
      }

      const nudgeDelta = getWatermarkKeyboardNudgeDelta(event);
      if (!nudgeDelta) {
        return;
      }

      event.preventDefault();
      nudgeSelectedWatermark(nudgeDelta.x, nudgeDelta.y);
    }

    window.addEventListener("keydown", handleWatermarkKeyDown);
    return () => window.removeEventListener("keydown", handleWatermarkKeyDown);
  }, [nudgeSelectedWatermark, selectedWatermark]);

  const updateShapeCornerRadius = useCallback(
    (key: ShapeCornerRadiusKey, value: number) => {
      updateShapeWatermark({ [key]: value } as Partial<ShapeWatermarkState>);
    },
    [updateShapeWatermark],
  );

  const updateAllShapeCornerRadii = useCallback(
    (value: number) => {
      updateShapeWatermark({
        cornerRadiusTopLeft: value,
        cornerRadiusTopRight: value,
        cornerRadiusBottomRight: value,
        cornerRadiusBottomLeft: value,
      });
    },
    [updateShapeWatermark],
  );

  const updatePreviewZoom = useCallback((value: number) => {
    const nextZoomPercent = clampPreviewZoomPercent(value);
    previewZoomPercentRef.current = nextZoomPercent;
    setPreviewZoomPercent(nextZoomPercent);
  }, []);

  const updatePreviewTimeSeconds = useCallback(
    (value: number) => {
      setPreviewTimeSeconds(clampPreviewTimeSeconds(value, previewDurationSeconds));
    },
    [previewDurationSeconds],
  );

  const updatePreviewFrameNumber = useCallback(
    (frameNumber: number) => {
      if (!video?.frame_rate) {
        return;
      }

      const maxFrameIndex = getMaxPreviewFrameIndex(video);
      const nextFrameIndex = clampFrameIndex(frameNumber - 1, maxFrameIndex);
      updatePreviewTimeSeconds(nextFrameIndex / video.frame_rate);
    },
    [updatePreviewTimeSeconds, video],
  );

  const nudgePreviewFrame = useCallback(
    (delta: number) => {
      if (!hasPreviewTimeline) {
        return;
      }
      if (previewFrameIndex !== null && video?.frame_rate) {
        updatePreviewFrameNumber(previewFrameIndex + 1 + delta);
        return;
      }
      updatePreviewTimeSeconds(previewTimeSeconds + delta * previewFrameStep);
    },
    [
      hasPreviewTimeline,
      previewFrameIndex,
      previewFrameStep,
      previewTimeSeconds,
      updatePreviewFrameNumber,
      updatePreviewTimeSeconds,
      video?.frame_rate,
    ],
  );

  const handleStagePointerDown = useCallback((event: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
    if (event.target === event.target.getStage()) {
      setSelectedWatermark(null);
    }
  }, []);

  const flushPendingPreviewWheelZoom = useCallback(() => {
    previewZoomAnimationFrameRef.current = null;

    const zoomDelta = pendingPreviewWheelZoomDeltaRef.current;
    const pointer = pendingPreviewWheelPointerRef.current;
    pendingPreviewWheelZoomDeltaRef.current = 0;
    pendingPreviewWheelPointerRef.current = null;

    const frame = editorRef.current;
    const stageElement = frame?.querySelector<HTMLElement>(".konvajs-content");
    if (!pointer || !frame || zoomDelta === 0) {
      return;
    }

    const frameRect = frame.getBoundingClientRect();
    const stageRect = stageElement?.getBoundingClientRect();
    const pointerFrameX = pointer.clientX - frameRect.left;
    const pointerFrameY = pointer.clientY - frameRect.top;
    const pointerStageX = stageRect ? pointer.clientX - stageRect.left : pointerFrameX;
    const pointerStageY = stageRect ? pointer.clientY - stageRect.top : pointerFrameY;
    const currentZoomPercent = previewZoomPercentRef.current;
    const nextZoomPercent = clampPreviewZoomPercent(currentZoomPercent + zoomDelta);
    if (Math.abs(nextZoomPercent - currentZoomPercent) < 0.01) {
      return;
    }

    pendingPreviewZoomAnchorRef.current = {
      pointerFrameX,
      pointerFrameY,
      stageRatioX: clampUnitValue(stageRect?.width ? pointerStageX / stageRect.width : 0.5),
      stageRatioY: clampUnitValue(stageRect?.height ? pointerStageY / stageRect.height : 0.5),
    };
    previewZoomPercentRef.current = nextZoomPercent;
    setPreviewZoomPercent(nextZoomPercent);
  }, []);

  const handlePreviewWheel = useCallback(
    (event: WheelEvent) => {
      if (!previewImageRef.current || !editorRef.current) {
        return;
      }

      const frame = editorRef.current;
      if (event.ctrlKey || event.metaKey) {
        event.preventDefault();
        event.stopPropagation();

        const zoomDelta = getWheelZoomPercent(event.deltaY, event.deltaMode);
        if (zoomDelta === 0) {
          return;
        }

        pendingPreviewWheelPointerRef.current = {
          clientX: event.clientX,
          clientY: event.clientY,
        };
        pendingPreviewWheelZoomDeltaRef.current = clampWheelZoomDeltaPercent(
          pendingPreviewWheelZoomDeltaRef.current + zoomDelta,
        );

        if (previewZoomAnimationFrameRef.current === null) {
          previewZoomAnimationFrameRef.current = window.requestAnimationFrame(flushPendingPreviewWheelZoom);
        }
        return;
      }

      const shouldPanHorizontally = event.shiftKey || Math.abs(event.deltaX) > Math.abs(event.deltaY);
      const wheelDelta = shouldPanHorizontally
        ? getWheelDeltaPixels(event.deltaX || event.deltaY, event.deltaMode)
        : getWheelDeltaPixels(event.deltaY, event.deltaMode);

      if (wheelDelta === 0) {
        return;
      }

      event.preventDefault();
      frame.scrollBy({
        left: shouldPanHorizontally ? wheelDelta : 0,
        top: shouldPanHorizontally ? 0 : wheelDelta,
        behavior: "auto",
      });
    },
    [flushPendingPreviewWheelZoom],
  );

  useEffect(() => {
    const frame = editorRef.current;
    if (!frame) {
      return;
    }

    frame.addEventListener("wheel", handlePreviewWheel, { passive: false });
    return () => frame.removeEventListener("wheel", handlePreviewWheel);
  }, [handlePreviewWheel]);

  useEffect(() => {
    return () => {
      if (previewZoomAnimationFrameRef.current !== null) {
        window.cancelAnimationFrame(previewZoomAnimationFrameRef.current);
      }
    };
  }, []);

  const handleUploadDragEnter = useCallback((event: ReactDragEvent<HTMLDivElement>) => {
    if (!hasDraggedFiles(event.dataTransfer)) {
      return;
    }

    event.preventDefault();
    dragDepthRef.current += 1;
    setDragUploadTarget(getDataTransferUploadTarget(event.dataTransfer));
  }, []);

  const handleUploadDragOver = useCallback((event: ReactDragEvent<HTMLDivElement>) => {
    if (!hasDraggedFiles(event.dataTransfer)) {
      return;
    }

    event.preventDefault();
    const nextTarget = getDataTransferUploadTarget(event.dataTransfer);
    event.dataTransfer.dropEffect = "copy";
    setDragUploadTarget(nextTarget);
  }, []);

  const handleUploadDragLeave = useCallback((event: ReactDragEvent<HTMLDivElement>) => {
    if (!hasDraggedFiles(event.dataTransfer)) {
      return;
    }

    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setDragUploadTarget(null);
    }
  }, []);

  const handleUploadDrop = useCallback(
    async (event: ReactDragEvent<HTMLDivElement>) => {
      if (!hasDraggedFiles(event.dataTransfer)) {
        return;
      }

      event.preventDefault();
      dragDepthRef.current = 0;
      setDragUploadTarget(null);

      const uploadFile = getDroppedUploadFile(event.dataTransfer.files);
      if (!uploadFile) {
        setError("请拖入视频文件或 PNG 水印文件");
        return;
      }

      if (uploadFile.target === "video") {
        await uploadVideoFile(uploadFile.file);
        return;
      }

      await uploadWatermarkImageFile(uploadFile.file);
    },
    [isUploadingImage, isUploadingVideo],
  );

  const handleTextDragEnd = useCallback(
    (event: Konva.KonvaEventObject<DragEvent>) => {
      setSelectedWatermark("text");
      updateTextWatermark({
        x: roundFiniteNumber(event.target.x(), textWatermark.x),
        y: roundFiniteNumber(event.target.y(), textWatermark.y),
      });
    },
    [textWatermark.x, textWatermark.y, updateTextWatermark],
  );

  const handleImageDragEnd = useCallback(
    (event: Konva.KonvaEventObject<DragEvent>) => {
      setSelectedWatermark("image");
      updateImageWatermark({
        x: roundFiniteNumber(event.target.x(), imageWatermark.x),
        y: roundFiniteNumber(event.target.y(), imageWatermark.y),
      });
    },
    [imageWatermark.x, imageWatermark.y, updateImageWatermark],
  );

  const handleRectDragEnd = useCallback(
    (event: Konva.KonvaEventObject<DragEvent>) => {
      setSelectedWatermark("shape");
      updateShapeWatermark({
        x: roundFiniteNumber(event.target.x(), shapeWatermark.x),
        y: roundFiniteNumber(event.target.y(), shapeWatermark.y),
      });
    },
    [shapeWatermark.x, shapeWatermark.y, updateShapeWatermark],
  );

  const handleEllipseDragEnd = useCallback(
    (event: Konva.KonvaEventObject<DragEvent>) => {
      setSelectedWatermark("shape");
      const nextCenterX = getFiniteNumber(event.target.x(), shapeWatermark.x + shapeWatermark.width / 2);
      const nextCenterY = getFiniteNumber(event.target.y(), shapeWatermark.y + shapeWatermark.height / 2);
      updateShapeWatermark({
        x: Math.round(nextCenterX - shapeWatermark.width / 2),
        y: Math.round(nextCenterY - shapeWatermark.height / 2),
      });
    },
    [shapeWatermark.height, shapeWatermark.width, shapeWatermark.x, shapeWatermark.y, updateShapeWatermark],
  );

  const handleTextTransformEnd = useCallback(() => {
    const node = textRef.current;
    if (!node) {
      return;
    }

    const nextWidth = Math.max(
      MIN_TEXT_WIDTH,
      getFiniteNumber(node.width(), textWatermark.width) * getFiniteNumber(node.scaleX(), 1),
    );
    const nextFontSize = Math.max(MIN_FONT_SIZE, textWatermark.fontSize * getFiniteNumber(node.scaleY(), 1));
    node.scaleX(1);
    node.scaleY(1);

    updateTextWatermark({
      x: roundFiniteNumber(node.x(), textWatermark.x),
      y: roundFiniteNumber(node.y(), textWatermark.y),
      width: Math.round(nextWidth),
      fontSize: Math.round(nextFontSize),
    });
  }, [textWatermark.fontSize, textWatermark.width, textWatermark.x, textWatermark.y, updateTextWatermark]);

  const handleImageTransformEnd = useCallback(() => {
    const node = imageRef.current;
    if (!node) {
      return;
    }

    const nextWidth = Math.max(
      MIN_WATERMARK_SIZE,
      getFiniteNumber(node.width(), imageWatermark.width || MIN_WATERMARK_SIZE) * getFiniteNumber(node.scaleX(), 1),
    );
    const nextHeight = Math.max(
      MIN_WATERMARK_SIZE,
      getFiniteNumber(node.height(), imageWatermark.height || MIN_WATERMARK_SIZE) * getFiniteNumber(node.scaleY(), 1),
    );
    node.scaleX(1);
    node.scaleY(1);

    updateImageWatermark({
      x: roundFiniteNumber(node.x(), imageWatermark.x),
      y: roundFiniteNumber(node.y(), imageWatermark.y),
      width: Math.round(nextWidth),
      height: Math.round(nextHeight),
    });
  }, [imageWatermark.height, imageWatermark.width, imageWatermark.x, imageWatermark.y, updateImageWatermark]);

  const handleRectTransformEnd = useCallback(() => {
    const node = shapeRectRef.current;
    if (!node) {
      return;
    }

    const nextWidth = Math.max(
      MIN_WATERMARK_SIZE,
      getFiniteNumber(node.width(), shapeWatermark.width) * getFiniteNumber(node.scaleX(), 1),
    );
    const nextHeight = Math.max(
      MIN_WATERMARK_SIZE,
      getFiniteNumber(node.height(), shapeWatermark.height) * getFiniteNumber(node.scaleY(), 1),
    );
    node.scaleX(1);
    node.scaleY(1);

    updateShapeWatermark({
      x: roundFiniteNumber(node.x(), shapeWatermark.x),
      y: roundFiniteNumber(node.y(), shapeWatermark.y),
      width: Math.round(nextWidth),
      height: Math.round(nextHeight),
    });
  }, [shapeWatermark.height, shapeWatermark.width, shapeWatermark.x, shapeWatermark.y, updateShapeWatermark]);

  const handleEllipseTransformEnd = useCallback(() => {
    const node = shapeEllipseRef.current;
    if (!node) {
      return;
    }

    const nextWidth = Math.max(MIN_WATERMARK_SIZE, shapeWatermark.width * getFiniteNumber(node.scaleX(), 1));
    const nextHeight = Math.max(MIN_WATERMARK_SIZE, shapeWatermark.height * getFiniteNumber(node.scaleY(), 1));
    const nextCenterX = getFiniteNumber(node.x(), shapeWatermark.x + shapeWatermark.width / 2);
    const nextCenterY = getFiniteNumber(node.y(), shapeWatermark.y + shapeWatermark.height / 2);
    node.scaleX(1);
    node.scaleY(1);

    updateShapeWatermark({
      x: Math.round(nextCenterX - nextWidth / 2),
      y: Math.round(nextCenterY - nextHeight / 2),
      width: Math.round(nextWidth),
      height: Math.round(nextHeight),
    });
  }, [shapeWatermark.height, shapeWatermark.width, shapeWatermark.x, shapeWatermark.y, updateShapeWatermark]);

  async function uploadVideoFile(file: File) {
    if (isUploadingVideo) {
      return;
    }

    setIsUploadingVideo(true);
    setError(null);
    setJob(null);

    try {
      const formData = new FormData();
      formData.append("file", file);
      const uploaded = await requestJson<UploadVideoResponse>(`${API_BASE}/api/videos`, {
        method: "POST",
        body: formData,
      });
      const normalizedVideo = normalizeUploadVideoResponse(uploaded);
      previewFrameRequestRef.current += 1;
      setIsUpdatingPreviewFrame(false);
      setPreviewTimeSeconds(normalizedVideo.preview_time_seconds);
      setVideo(normalizedVideo);
      setSelectedWatermark("text");
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setIsUploadingVideo(false);
    }
  }

  async function handleVideoUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    try {
      await uploadVideoFile(file);
    } finally {
      event.target.value = "";
    }
  }

  async function uploadWatermarkImageFile(file: File) {
    if (isUploadingImage) {
      return;
    }

    setIsUploadingImage(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("file", file);
      const uploaded = await requestJson<UploadWatermarkImageResponse>(`${API_BASE}/api/watermarks/images`, {
        method: "POST",
        body: formData,
      });
      setImageWatermark((current) => ({
        ...current,
        enabled: true,
        imageAssetId: uploaded.image_asset_id,
        imageUrl: toAbsoluteUrl(uploaded.image_url),
        width: 0,
        height: 0,
      }));
      setSelectedWatermark("image");
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setIsUploadingImage(false);
    }
  }

  async function handleImageUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    try {
      await uploadWatermarkImageFile(file);
    } finally {
      event.target.value = "";
    }
  }

  async function uploadWatermarkFontFile(file: File) {
    if (isUploadingFont) {
      return;
    }

    setIsUploadingFont(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("file", file);
      const uploaded = await requestJson<UploadWatermarkFontResponse>(`${API_BASE}/api/watermarks/fonts`, {
        method: "POST",
        body: formData,
      });
      const customFontOption: FontOption = {
        value: uploaded.font_family,
        label: `自定义：${uploaded.filename}`,
        cssFamily: `"Watermark Custom ${uploaded.font_asset_id}", Arial, sans-serif`,
        fontUrl: toAbsoluteUrl(uploaded.font_url),
      };

      setCustomFontOptions((current) => [
        ...current.filter((font) => font.value !== customFontOption.value),
        customFontOption,
      ]);
      updateTextWatermark({
        enabled: true,
        fontFamily: customFontOption.value,
      });
      setSelectedWatermark("text");
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setIsUploadingFont(false);
    }
  }

  async function handleFontUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    try {
      await uploadWatermarkFontFile(file);
    } finally {
      event.target.value = "";
    }
  }

  async function handleProcessVideo() {
    if (!video || !canProcess) {
      return;
    }

    setIsProcessing(true);
    setError(null);
    setJob(null);

    try {
      const response = await requestJson<{ job_id: string; status_url: string }>(
        `${API_BASE}/api/videos/${video.video_id}/process`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text_watermark: hasTextWatermark
              ? {
                  x: Math.round(textWatermark.x),
                  y: Math.round(textWatermark.y),
                  width: Math.round(textWatermark.width),
                  opacity: textWatermark.opacity,
                  text: textWatermark.text,
                  font_size: Math.round(textWatermark.fontSize),
                  font_family: textWatermark.fontFamily,
                  color: textWatermark.color,
                }
              : null,
            image_watermark: hasImageWatermark
              ? {
                  x: Math.round(imageWatermark.x),
                  y: Math.round(imageWatermark.y),
                  width: Math.round(imageWatermark.width),
                  height: Math.round(imageWatermark.height),
                  opacity: imageWatermark.opacity,
                  image_asset_id: imageWatermark.imageAssetId,
                }
              : null,
            shape_watermark: hasShapeWatermark
              ? {
                  x: Math.round(shapeWatermark.x),
                  y: Math.round(shapeWatermark.y),
                  width: Math.round(shapeWatermark.width),
                  height: Math.round(shapeWatermark.height),
                  opacity: shapeWatermark.opacity,
                  shape: shapeWatermark.shape,
                  color: shapeWatermark.color,
                  corner_radius_top_left: Math.round(shapeWatermark.cornerRadiusTopLeft),
                  corner_radius_top_right: Math.round(shapeWatermark.cornerRadiusTopRight),
                  corner_radius_bottom_right: Math.round(shapeWatermark.cornerRadiusBottomRight),
                  corner_radius_bottom_left: Math.round(shapeWatermark.cornerRadiusBottomLeft),
                }
              : null,
          }),
        },
      );

      setJob({
        job_id: response.job_id,
        video_id: video.video_id,
        status: "queued",
      });
    } catch (requestError) {
      setError(getErrorMessage(requestError));
      setIsProcessing(false);
    }
  }

  return (
    <div
      className={`app-shell${dragUploadTarget ? ` is-dragging-${dragUploadTarget}` : ""}`}
      onDragEnter={handleUploadDragEnter}
      onDragOver={handleUploadDragOver}
      onDragLeave={handleUploadDragLeave}
      onDrop={handleUploadDrop}
    >
      <header className="topbar">
        <div>
          <h1>视频水印编辑器</h1>
          <p>上传视频，选择预览帧后调整文字、图片和形状水印，再由 FFmpeg 生成可下载成片。</p>
        </div>
        <label className={`primary-upload${dragUploadTarget === "video" ? " drop-active" : ""}`}>
          <Upload size={18} aria-hidden="true" />
          <span>{isUploadingVideo ? "上传中..." : "上传视频"}</span>
          <input type="file" accept="video/*" onChange={handleVideoUpload} disabled={isUploadingVideo} />
        </label>
      </header>

      {error ? <div className="error-banner">{error}</div> : null}

      <div className="workspace">
        <aside className="control-panel">
          <section className="control-section watermark-tabs-section">
            <div className="segmented-control watermark-tabs" aria-label="水印类型">
              <button
                type="button"
                className={activeControlTab === "text" ? "active" : ""}
                aria-pressed={activeControlTab === "text"}
                onClick={() => {
                  setActiveControlTab("text");
                  if (hasTextWatermark) {
                    setSelectedWatermark("text");
                  }
                }}
              >
                文字
              </button>
              <button
                type="button"
                className={activeControlTab === "image" ? "active" : ""}
                aria-pressed={activeControlTab === "image"}
                onClick={() => {
                  setActiveControlTab("image");
                  if (canShowImageWatermark) {
                    setSelectedWatermark("image");
                  }
                }}
              >
                图片
              </button>
              <button
                type="button"
                className={activeControlTab === "shape" ? "active" : ""}
                aria-pressed={activeControlTab === "shape"}
                onClick={() => {
                  setActiveControlTab("shape");
                  if (hasShapeWatermark) {
                    setSelectedWatermark("shape");
                  }
                }}
              >
                形状
              </button>
            </div>
          </section>

          {activeControlTab === "text" ? (
          <section className="control-section">
            <div className="section-heading">
              <span>文字水印</span>
              <label className="toggle-inline">
                <input
                  type="checkbox"
                  checked={textWatermark.enabled}
                  onChange={(event) => {
                    updateTextWatermark({ enabled: event.target.checked });
                    setSelectedWatermark(event.target.checked ? "text" : null);
                  }}
                />
                <span>启用</span>
              </label>
            </div>
            <label className="field">
              <span>文字内容</span>
              <input
                value={textWatermark.text}
                onChange={(event) => updateTextWatermark({ text: event.target.value })}
                maxLength={300}
                disabled={!textWatermark.enabled}
              />
            </label>
            <label className="field">
              <span>字体</span>
              <select
                value={textWatermark.fontFamily}
                onChange={(event) => updateTextWatermark({ fontFamily: event.target.value as FontFamily })}
                disabled={!textWatermark.enabled}
              >
                {fontOptions.map((font) => (
                  <option key={font.value} value={font.value}>
                    {font.label}
                  </option>
                ))}
              </select>
            </label>
            <label
              className={`secondary-upload font-upload${!textWatermark.enabled || isUploadingFont ? " disabled" : ""}`}
            >
              <Upload size={16} aria-hidden="true" />
              <span>{isUploadingFont ? "上传中..." : "上传字体文件"}</span>
              <input
                type="file"
                accept=".ttf,.otf,.ttc,font/ttf,font/otf"
                onChange={handleFontUpload}
                disabled={!textWatermark.enabled || isUploadingFont}
              />
            </label>
            <div className="field-grid">
              <label className="field">
                <span>字号</span>
                <input
                  type="number"
                  min={8}
                  max={500}
                  value={textWatermark.fontSize}
                  onChange={(event) => updateTextWatermark({ fontSize: Number(event.target.value) })}
                  disabled={!textWatermark.enabled}
                />
              </label>
              <label className="field">
                <span>颜色</span>
                <input
                  className="color-input"
                  type="color"
                  value={textWatermark.color}
                  onChange={(event) => updateTextWatermark({ color: event.target.value })}
                  disabled={!textWatermark.enabled}
                />
              </label>
            </div>
            <div className="field-grid">
              <label className="field">
                <span>X</span>
                <input
                  type="number"
                  min={0}
                  value={Math.round(textWatermark.x)}
                  onChange={(event) => updateTextWatermark({ x: Number(event.target.value) })}
                  disabled={!textWatermark.enabled}
                />
              </label>
              <label className="field">
                <span>Y</span>
                <input
                  type="number"
                  min={0}
                  value={Math.round(textWatermark.y)}
                  onChange={(event) => updateTextWatermark({ y: Number(event.target.value) })}
                  disabled={!textWatermark.enabled}
                />
              </label>
            </div>
            <label className="field">
              <span>文字宽度</span>
              <input
                type="number"
                min={40}
                value={Math.round(textWatermark.width)}
                onChange={(event) => updateTextWatermark({ width: Number(event.target.value) })}
                disabled={!textWatermark.enabled}
              />
            </label>
            <label className="field">
              <span>透明度 {Math.round(textWatermark.opacity * 100)}%</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={textWatermark.opacity}
                onChange={(event) => updateTextWatermark({ opacity: Number(event.target.value) })}
                disabled={!textWatermark.enabled}
              />
            </label>
          </section>
          ) : null}

          {activeControlTab === "image" ? (
          <section className="control-section">
            <div className="section-heading">
              <span>图片水印</span>
              <label className="toggle-inline">
                <input
                  type="checkbox"
                  checked={imageWatermark.enabled}
                  onChange={(event) => {
                    updateImageWatermark({ enabled: event.target.checked });
                    setSelectedWatermark(event.target.checked ? "image" : null);
                  }}
                  disabled={!imageWatermark.imageAssetId}
                />
                <span>启用</span>
              </label>
            </div>
            <label className={`secondary-upload${dragUploadTarget === "image" ? " drop-active" : ""}`}>
              <ImageIcon size={17} aria-hidden="true" />
              <span>{isUploadingImage ? "上传中..." : "上传 PNG 水印"}</span>
              <input type="file" accept="image/png" onChange={handleImageUpload} disabled={isUploadingImage} />
            </label>
            <div className="field-grid">
              <label className="field">
                <span>X</span>
                <input
                  type="number"
                  min={0}
                  value={Math.round(imageWatermark.x)}
                  onChange={(event) => updateImageWatermark({ x: Number(event.target.value) })}
                  disabled={!imageWatermark.enabled}
                />
              </label>
              <label className="field">
                <span>Y</span>
                <input
                  type="number"
                  min={0}
                  value={Math.round(imageWatermark.y)}
                  onChange={(event) => updateImageWatermark({ y: Number(event.target.value) })}
                  disabled={!imageWatermark.enabled}
                />
              </label>
            </div>
            <div className="field-grid">
              <label className="field">
                <span>宽度</span>
                <input
                  type="number"
                  min={20}
                  value={Math.round(imageWatermark.width)}
                  onChange={(event) => updateImageWatermark({ width: Number(event.target.value) })}
                  disabled={!imageWatermark.enabled}
                />
              </label>
              <label className="field">
                <span>高度</span>
                <input
                  type="number"
                  min={20}
                  value={Math.round(imageWatermark.height)}
                  onChange={(event) => updateImageWatermark({ height: Number(event.target.value) })}
                  disabled={!imageWatermark.enabled}
                />
              </label>
            </div>
            <label className="field">
              <span>透明度 {Math.round(imageWatermark.opacity * 100)}%</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={imageWatermark.opacity}
                onChange={(event) => updateImageWatermark({ opacity: Number(event.target.value) })}
                disabled={!imageWatermark.enabled}
              />
            </label>
          </section>
          ) : null}

          {activeControlTab === "shape" ? (
          <section className="control-section">
            <div className="section-heading">
              <span>形状水印</span>
              <label className="toggle-inline">
                <input
                  type="checkbox"
                  checked={shapeWatermark.enabled}
                  onChange={(event) => {
                    updateShapeWatermark({ enabled: event.target.checked });
                    setSelectedWatermark(event.target.checked ? "shape" : null);
                  }}
                />
                <span>启用</span>
              </label>
            </div>
            <label className="field">
              <span>形状</span>
              <select
                value={shapeWatermark.shape}
                onChange={(event) => updateShapeWatermark({ shape: event.target.value as ShapeKind })}
                disabled={!shapeWatermark.enabled}
              >
                <option value="rectangle">矩形</option>
                <option value="ellipse">椭圆</option>
              </select>
            </label>
            <div className="field-grid">
              <label className="field">
                <span>颜色</span>
                <input
                  className="color-input"
                  type="color"
                  value={shapeWatermark.color}
                  onChange={(event) => updateShapeWatermark({ color: event.target.value })}
                  disabled={!shapeWatermark.enabled}
                />
              </label>
              <label className="field">
                <span>透明度 {Math.round(shapeWatermark.opacity * 100)}%</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={shapeWatermark.opacity}
                  onChange={(event) => updateShapeWatermark({ opacity: Number(event.target.value) })}
                  disabled={!shapeWatermark.enabled}
                />
              </label>
            </div>
            <div className="field-grid">
              <label className="field">
                <span>X</span>
                <input
                  type="number"
                  min={0}
                  value={Math.round(shapeWatermark.x)}
                  onChange={(event) => updateShapeWatermark({ x: Number(event.target.value) })}
                  disabled={!shapeWatermark.enabled}
                />
              </label>
              <label className="field">
                <span>Y</span>
                <input
                  type="number"
                  min={0}
                  value={Math.round(shapeWatermark.y)}
                  onChange={(event) => updateShapeWatermark({ y: Number(event.target.value) })}
                  disabled={!shapeWatermark.enabled}
                />
              </label>
            </div>
            <div className="field-grid">
              <label className="field">
                <span>宽度</span>
                <input
                  type="number"
                  min={1}
                  value={Math.round(shapeWatermark.width)}
                  onChange={(event) => updateShapeWatermark({ width: Number(event.target.value) })}
                  disabled={!shapeWatermark.enabled}
                />
              </label>
              <label className="field">
                <span>高度</span>
                <input
                  type="number"
                  min={1}
                  value={Math.round(shapeWatermark.height)}
                  onChange={(event) => updateShapeWatermark({ height: Number(event.target.value) })}
                  disabled={!shapeWatermark.enabled}
                />
              </label>
            </div>
            {shapeWatermark.shape === "rectangle" ? (
              <div className="corner-radius-controls">
                <span className="subsection-label">圆角半径，最大 {maxShapeCornerRadius}</span>
                <label className="field">
                  <span>全部</span>
                  <input
                    type="number"
                    min={0}
                    max={maxShapeCornerRadius}
                    value={uniformShapeCornerRadius ?? ""}
                    placeholder="混合"
                    onChange={(event) => updateAllShapeCornerRadii(Number(event.target.value))}
                    disabled={!shapeWatermark.enabled}
                  />
                </label>
                <div className="field-grid">
                  {SHAPE_CORNER_RADIUS_FIELDS.map((field) => (
                    <label className="field" key={field.key}>
                      <span>{field.label}</span>
                      <input
                        type="number"
                        min={0}
                        max={maxShapeCornerRadius}
                        value={Math.round(shapeWatermark[field.key])}
                        onChange={(event) => updateShapeCornerRadius(field.key, Number(event.target.value))}
                        disabled={!shapeWatermark.enabled}
                      />
                    </label>
                  ))}
                </div>
              </div>
            ) : null}
          </section>
          ) : null}

          <section className="control-section">
            <button className="process-button" type="button" onClick={handleProcessVideo} disabled={!canProcess || isProcessing}>
              {isProcessing ? <Loader2 className="spin" size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}
              生成水印视频
            </button>
            {job ? (
              <div className="job-panel">
                <div className="job-row">
                  <span>任务状态</span>
                  <strong>{translateJobStatus(job.status)}</strong>
                </div>
                {job.message ? <p>{job.message}</p> : null}
                {job.download_url ? (
                  <a className="download-link" href={toAbsoluteUrl(job.download_url)}>
                    <Download size={17} aria-hidden="true" />
                    下载处理后视频
                  </a>
                ) : null}
              </div>
            ) : null}
          </section>
        </aside>

        <main className="preview-pane">
          <div className="preview-toolbar">
            <div>
              <span className="eyebrow">预览帧</span>
              <strong>{video?.filename ?? "尚未上传视频"}</strong>
            </div>
            <div className="preview-toolbar-actions">
              {previewSize.width && previewSize.height ? (
                <span>
                  {previewSize.width} x {previewSize.height}
                </span>
              ) : null}
              <div className="zoom-control" aria-label="画面大小">
                <button
                  type="button"
                  className="icon-button"
                  onClick={() => updatePreviewZoom(previewZoomPercent - PREVIEW_ZOOM_STEP)}
                  disabled={!previewImage || previewZoomPercent <= MIN_PREVIEW_ZOOM_PERCENT}
                  title="缩小"
                >
                  <ZoomOut size={16} aria-hidden="true" />
                </button>
                <label>
                  <span>画面大小 {previewZoomPercent}%</span>
                  <input
                    type="range"
                    min={MIN_PREVIEW_ZOOM_PERCENT}
                    max={MAX_PREVIEW_ZOOM_PERCENT}
                    step={PREVIEW_ZOOM_STEP}
                    value={previewZoomPercent}
                    onChange={(event) => updatePreviewZoom(Number(event.target.value))}
                    disabled={!previewImage}
                  />
                </label>
                <button
                  type="button"
                  className="icon-button"
                  onClick={() => updatePreviewZoom(previewZoomPercent + PREVIEW_ZOOM_STEP)}
                  disabled={!previewImage || previewZoomPercent >= MAX_PREVIEW_ZOOM_PERCENT}
                  title="放大"
                >
                  <ZoomIn size={16} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="icon-button"
                  onClick={() => updatePreviewZoom(DEFAULT_PREVIEW_ZOOM_PERCENT)}
                  disabled={!previewImage || previewZoomPercent === DEFAULT_PREVIEW_ZOOM_PERCENT}
                  title="重置"
                >
                  <RotateCcw size={16} aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          <div className="canvas-frame" ref={editorRef}>
            {previewImage ? (
              <div className="stage-scroll-area">
                <Stage
                  width={stageWidth}
                  height={stageHeight}
                  scaleX={stageScale}
                  scaleY={stageScale}
                  onMouseDown={handleStagePointerDown}
                  onTouchStart={handleStagePointerDown}
                >
                  <Layer>
                    <KonvaImage image={previewImage} width={previewSize.width} height={previewSize.height} listening={false} />
                    <Rect
                      x={0}
                      y={0}
                      width={previewSize.width}
                      height={previewSize.height}
                      stroke="#1f2937"
                      strokeWidth={1 / stageScale}
                      listening={false}
                    />
                    {canShowImageWatermark && watermarkImage ? (
                      <KonvaImage
                        ref={imageRef}
                        image={watermarkImage}
                        x={imageWatermark.x}
                        y={imageWatermark.y}
                        width={imageWatermark.width || watermarkImageSize.width}
                        height={imageWatermark.height || watermarkImageSize.height}
                        opacity={imageWatermark.opacity}
                        draggable
                        onClick={() => setSelectedWatermark("image")}
                        onTap={() => setSelectedWatermark("image")}
                        onDragStart={() => setSelectedWatermark("image")}
                        onDragEnd={handleImageDragEnd}
                        onTransformEnd={handleImageTransformEnd}
                      />
                    ) : null}
                    {hasShapeWatermark && shapeWatermark.shape === "rectangle" ? (
                      <Rect
                        ref={shapeRectRef}
                        x={shapeWatermark.x}
                        y={shapeWatermark.y}
                        width={shapeWatermark.width}
                        height={shapeWatermark.height}
                        cornerRadius={getShapeCornerRadii(shapeWatermark)}
                        fill={shapeWatermark.color}
                        opacity={shapeWatermark.opacity}
                        draggable
                        onClick={() => setSelectedWatermark("shape")}
                        onTap={() => setSelectedWatermark("shape")}
                        onDragStart={() => setSelectedWatermark("shape")}
                        onDragEnd={handleRectDragEnd}
                        onTransformEnd={handleRectTransformEnd}
                      />
                    ) : null}
                    {hasShapeWatermark && shapeWatermark.shape === "ellipse" ? (
                      <KonvaEllipse
                        ref={shapeEllipseRef}
                        x={shapeWatermark.x + shapeWatermark.width / 2}
                        y={shapeWatermark.y + shapeWatermark.height / 2}
                        radiusX={shapeWatermark.width / 2}
                        radiusY={shapeWatermark.height / 2}
                        fill={shapeWatermark.color}
                        opacity={shapeWatermark.opacity}
                        draggable
                        onClick={() => setSelectedWatermark("shape")}
                        onTap={() => setSelectedWatermark("shape")}
                        onDragStart={() => setSelectedWatermark("shape")}
                        onDragEnd={handleEllipseDragEnd}
                        onTransformEnd={handleEllipseTransformEnd}
                      />
                    ) : null}
                    {hasTextWatermark ? (
                      <KonvaText
                        ref={textRef}
                        x={textWatermark.x}
                        y={textWatermark.y}
                        width={textWatermark.width}
                        text={textWatermark.text || "Watermark"}
                        fontSize={textWatermark.fontSize}
                        fontFamily={getFontCssFamily(textWatermark.fontFamily, fontOptions)}
                        fill={textWatermark.color}
                        opacity={textWatermark.opacity}
                        draggable
                        onClick={() => setSelectedWatermark("text")}
                        onTap={() => setSelectedWatermark("text")}
                        onDragStart={() => setSelectedWatermark("text")}
                        onDragEnd={handleTextDragEnd}
                        onTransformEnd={handleTextTransformEnd}
                      />
                    ) : null}
                    <Transformer
                      ref={transformerRef}
                      rotateEnabled={false}
                      keepRatio={false}
                      flipEnabled={false}
                      anchorSize={TRANSFORMER_ANCHOR_SIZE}
                      anchorCornerRadius={3}
                      borderStroke="#2563eb"
                      borderStrokeWidth={TRANSFORMER_STROKE_WIDTH}
                      anchorStroke="#2563eb"
                      anchorFill="#ffffff"
                      anchorStrokeWidth={TRANSFORMER_STROKE_WIDTH}
                      boundBoxFunc={(oldBox, newBox) => {
                        const minWidth = selectedWatermark === "text" ? MIN_TEXT_WIDTH : MIN_WATERMARK_SIZE;
                        const minHeight = selectedWatermark === "text" ? MIN_FONT_SIZE : MIN_WATERMARK_SIZE;
                        if (![newBox.x, newBox.y, newBox.width, newBox.height].every(Number.isFinite)) {
                          return oldBox;
                        }
                        if (Math.abs(newBox.width) < minWidth || Math.abs(newBox.height) < minHeight) {
                          return oldBox;
                        }
                        return newBox;
                      }}
                    />
                  </Layer>
                </Stage>
              </div>
            ) : (
              <div className={`empty-preview${dragUploadTarget === "video" ? " drop-active" : ""}`}>
                <Upload size={34} aria-hidden="true" />
                <span>上传视频后显示预览帧</span>
              </div>
            )}
          </div>

          {video ? (
            <div className="frame-toolbar">
              <div className="frame-timeline">
                <div className="frame-timeline-header">
                  <span>
                    {formatDuration(previewTimeSeconds)} / {formatDuration(previewDurationSeconds)}
                  </span>
                  {previewFrameIndex !== null ? (
                    <strong>
                      {previewFrameIndex + 1}
                      {previewFrameCount ? ` / ${previewFrameCount}` : ""}
                    </strong>
                  ) : null}
                </div>
                <input
                  type="range"
                  min={0}
                  max={Math.max(0, previewDurationSeconds)}
                  step={previewFrameStep}
                  value={clampPreviewTimeSeconds(previewTimeSeconds, previewDurationSeconds)}
                  onChange={(event) => updatePreviewTimeSeconds(Number(event.target.value))}
                  disabled={!hasPreviewTimeline}
                  aria-label="预览帧时间"
                />
              </div>
              <div className="frame-stepper">
                <button
                  type="button"
                  className="icon-button"
                  onClick={() => nudgePreviewFrame(-1)}
                  disabled={!canNudgePreviewBackward}
                  title="上一帧"
                >
                  <ChevronLeft size={16} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="icon-button"
                  onClick={() => nudgePreviewFrame(1)}
                  disabled={!canNudgePreviewForward}
                  title="下一帧"
                >
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              </div>
              <div className="frame-inputs">
                <label>
                  <span>时间</span>
                  <input
                    type="number"
                    min={0}
                    max={Math.max(0, previewDurationSeconds)}
                    step={previewFrameStep}
                    value={formatSecondsInput(previewTimeSeconds)}
                    onChange={(event) => updatePreviewTimeSeconds(Number(event.target.value))}
                    disabled={!hasPreviewTimeline}
                  />
                </label>
                <label>
                  <span>帧号</span>
                  <input
                    type="number"
                    min={1}
                    max={previewFrameCount ?? undefined}
                    step={1}
                    value={previewFrameIndex === null ? "" : previewFrameIndex + 1}
                    onChange={(event) => updatePreviewFrameNumber(Number(event.target.value))}
                    disabled={!hasFrameNumberControl}
                  />
                </label>
              </div>
              <span className="preview-status">
                {isUpdatingPreviewFrame ? (
                  <>
                    <Loader2 className="spin" size={14} aria-hidden="true" />
                    抽帧中...
                  </>
                ) : !hasPreviewTimeline ? (
                  "缺少时长"
                ) : (
                  "已同步"
                )}
              </span>
            </div>
          ) : null}
        </main>
      </div>
    </div>
  );
}

function useWatermarkFontFace(fontOption: FontOption | undefined) {
  const [fontLoadVersion, setFontLoadVersion] = useState(0);

  useEffect(() => {
    if (!fontOption || typeof FontFace === "undefined" || !document.fonts) {
      return;
    }

    let isMounted = true;

    loadWatermarkFontFace(fontOption).finally(() => {
      if (isMounted) {
        setFontLoadVersion((current) => current + 1);
      }
    });

    return () => {
      isMounted = false;
    };
  }, [fontOption]);

  return fontLoadVersion;
}

function loadWatermarkFontFace(font: FontOption) {
  const fontFaceFamily = getPrimaryCssFontFamily(font.cssFamily);
  const fontFaceKey = `${fontFaceFamily}|${font.fontUrl}`;
  const existingPromise = fontFaceLoadPromises.get(fontFaceKey);
  if (existingPromise) {
    return existingPromise;
  }

  const fontFace = new FontFace(fontFaceFamily, `url("${font.fontUrl}")`);
  const loadPromise = fontFace
    .load()
    .then((loadedFontFace) => {
      document.fonts.add(loadedFontFace);
    })
    .catch((error: unknown) => {
      fontFaceLoadPromises.delete(fontFaceKey);
      throw error;
    });

  fontFaceLoadPromises.set(fontFaceKey, loadPromise);
  return loadPromise;
}

function getPrimaryCssFontFamily(cssFamily: string) {
  const quotedFamily = cssFamily.match(/^"([^"]+)"/)?.[1];
  return quotedFamily ?? cssFamily.split(",")[0].trim();
}

function getFontCssFamily(fontFamily: FontFamily, fontOptions: readonly FontOption[]) {
  return fontOptions.find((font) => font.value === fontFamily)?.cssFamily ?? BUILT_IN_FONT_OPTIONS[0].cssFamily;
}

function getWatermarkKeyboardNudgeDelta(event: KeyboardEvent): { x: number; y: number } | null {
  if (event.altKey || event.ctrlKey || event.metaKey) {
    return null;
  }

  const step = event.shiftKey ? WATERMARK_NUDGE_FAST_STEP : WATERMARK_NUDGE_STEP;
  switch (event.key) {
    case "ArrowLeft":
      return { x: -step, y: 0 };
    case "ArrowRight":
      return { x: step, y: 0 };
    case "ArrowUp":
      return { x: 0, y: -step };
    case "ArrowDown":
      return { x: 0, y: step };
    default:
      return null;
  }
}

function isEditableKeyboardTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) {
    return false;
  }

  const tagName = target.tagName.toLowerCase();
  return (
    target.isContentEditable ||
    tagName === "input" ||
    tagName === "textarea" ||
    tagName === "select" ||
    tagName === "button"
  );
}

function normalizeTextWatermark(
  watermark: TextWatermarkState,
  fallback: TextWatermarkState = initialTextWatermark,
): TextWatermarkState {
  return {
    ...watermark,
    x: clampFiniteNumber(watermark.x, fallback.x, 0),
    y: clampFiniteNumber(watermark.y, fallback.y, 0),
    width: clampFiniteNumber(watermark.width, fallback.width, MIN_TEXT_WIDTH),
    opacity: clampFiniteNumber(watermark.opacity, fallback.opacity, 0, 1),
    fontSize: clampFiniteNumber(watermark.fontSize, fallback.fontSize, MIN_FONT_SIZE),
  };
}

function normalizeImageWatermark(
  watermark: ImageWatermarkState,
  fallback: ImageWatermarkState = initialImageWatermark,
): ImageWatermarkState {
  return {
    ...watermark,
    x: clampFiniteNumber(watermark.x, fallback.x, 0),
    y: clampFiniteNumber(watermark.y, fallback.y, 0),
    width: clampFiniteNumber(watermark.width, fallback.width, 0),
    height: clampFiniteNumber(watermark.height, fallback.height, 0),
    opacity: clampFiniteNumber(watermark.opacity, fallback.opacity, 0, 1),
  };
}

function normalizeShapeWatermark(
  watermark: ShapeWatermarkState,
  fallback: ShapeWatermarkState = initialShapeWatermark,
): ShapeWatermarkState {
  const width = clampFiniteNumber(watermark.width, fallback.width, 1);
  const height = clampFiniteNumber(watermark.height, fallback.height, 1);
  const maxRadius = getMaxShapeCornerRadius(width, height);
  return {
    ...watermark,
    x: clampFiniteNumber(watermark.x, fallback.x, 0),
    y: clampFiniteNumber(watermark.y, fallback.y, 0),
    width,
    height,
    opacity: clampFiniteNumber(watermark.opacity, fallback.opacity, 0, 1),
    cornerRadiusTopLeft: clampCornerRadius(watermark.cornerRadiusTopLeft, maxRadius, fallback.cornerRadiusTopLeft),
    cornerRadiusTopRight: clampCornerRadius(watermark.cornerRadiusTopRight, maxRadius, fallback.cornerRadiusTopRight),
    cornerRadiusBottomRight: clampCornerRadius(
      watermark.cornerRadiusBottomRight,
      maxRadius,
      fallback.cornerRadiusBottomRight,
    ),
    cornerRadiusBottomLeft: clampCornerRadius(watermark.cornerRadiusBottomLeft, maxRadius, fallback.cornerRadiusBottomLeft),
  };
}

function getMaxShapeCornerRadius(width: number, height: number) {
  const safeWidth = Number.isFinite(width) ? Math.max(0, width) : 0;
  const safeHeight = Number.isFinite(height) ? Math.max(0, height) : 0;
  return Math.floor(Math.min(safeWidth, safeHeight) / 2);
}

function getFiniteNumber(value: number, fallback: number) {
  return Number.isFinite(value) ? value : fallback;
}

function roundFiniteNumber(value: number, fallback: number) {
  return Math.round(getFiniteNumber(value, fallback));
}

function clampFiniteNumber(value: number, fallback: number, min: number, max = Number.POSITIVE_INFINITY) {
  const safeValue = getFiniteNumber(value, fallback);
  return Math.min(max, Math.max(min, safeValue));
}

function clampUnitValue(value: number) {
  return clampFiniteNumber(value, 0.5, 0, 1);
}

function clampCornerRadius(value: number, maxRadius: number, fallback = 0) {
  const safeValue = Number.isFinite(value) ? value : fallback;
  return Math.min(maxRadius, Math.max(0, safeValue));
}

function clampPreviewZoomPercent(value: number) {
  const safeValue = Number.isFinite(value) ? value : DEFAULT_PREVIEW_ZOOM_PERCENT;
  return Math.min(MAX_PREVIEW_ZOOM_PERCENT, Math.max(MIN_PREVIEW_ZOOM_PERCENT, safeValue));
}

function clampPreviewTimeSeconds(value: number, durationSeconds: number) {
  const safeValue = Number.isFinite(value) ? value : 0;
  const safeDuration = Number.isFinite(durationSeconds) ? Math.max(0, durationSeconds) : 0;
  return Math.min(safeDuration, Math.max(0, safeValue));
}

function getPreviewFrameStep(frameRate?: number | null) {
  if (typeof frameRate === "number" && Number.isFinite(frameRate) && frameRate > 0) {
    return Math.max(0.001, Number((1 / frameRate).toFixed(6)));
  }
  return DEFAULT_PREVIEW_FRAME_STEP_SECONDS;
}

function arePreviewTimesEqual(left: number, right: number, frameStep: number) {
  const tolerance = Math.max(0.001, Math.min(0.02, frameStep / 2));
  return Math.abs(left - right) <= tolerance;
}

function getPreviewFrameCount(video: UploadVideoResponse | null) {
  if (!video) {
    return null;
  }

  if (typeof video.frame_count === "number" && Number.isFinite(video.frame_count) && video.frame_count > 0) {
    return Math.max(1, Math.round(video.frame_count));
  }

  if (typeof video.frame_rate === "number" && Number.isFinite(video.frame_rate) && video.frame_rate > 0 && video.duration_seconds > 0) {
    return Math.max(1, Math.round(video.duration_seconds * video.frame_rate));
  }

  return null;
}

function getPreviewFrameIndex(timeSeconds: number, frameRate?: number | null, frameCount?: number | null) {
  if (typeof frameRate !== "number" || !Number.isFinite(frameRate) || frameRate <= 0) {
    return null;
  }

  const rawFrameIndex = Math.max(0, Math.round(timeSeconds * frameRate));
  if (typeof frameCount === "number" && Number.isFinite(frameCount) && frameCount > 0) {
    return Math.min(frameCount - 1, rawFrameIndex);
  }
  return rawFrameIndex;
}

function getMaxPreviewFrameIndex(video: UploadVideoResponse | null) {
  const frameCount = getPreviewFrameCount(video);
  if (frameCount) {
    return frameCount - 1;
  }

  if (video?.frame_rate && video.duration_seconds > 0) {
    return Math.max(0, Math.floor(video.duration_seconds * video.frame_rate));
  }
  return 0;
}

function clampFrameIndex(value: number, maxFrameIndex: number) {
  const safeValue = Number.isFinite(value) ? Math.round(value) : 0;
  return Math.min(Math.max(0, maxFrameIndex), Math.max(0, safeValue));
}

function formatDuration(seconds: number) {
  const totalMilliseconds = Math.max(0, Math.round((Number.isFinite(seconds) ? seconds : 0) * 1000));
  const hours = Math.floor(totalMilliseconds / 3_600_000);
  const minutes = Math.floor((totalMilliseconds % 3_600_000) / 60_000);
  const secondsPart = Math.floor((totalMilliseconds % 60_000) / 1000);
  const milliseconds = totalMilliseconds % 1000;

  const secondsText = String(secondsPart).padStart(2, "0");
  const millisecondsText = String(milliseconds).padStart(3, "0");
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${secondsText}.${millisecondsText}`;
  }
  return `${minutes}:${secondsText}.${millisecondsText}`;
}

function formatSecondsInput(seconds: number) {
  const safeSeconds = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
  return String(Number(safeSeconds.toFixed(3)));
}

function getWheelDeltaPixels(delta: number, deltaMode: number) {
  if (!Number.isFinite(delta) || delta === 0) {
    return 0;
  }

  if (deltaMode === 1) {
    return delta * 16;
  }
  if (deltaMode === 2) {
    return delta * 240;
  }
  return delta;
}

function getWheelZoomPercent(delta: number, deltaMode: number) {
  const deltaPixels = getWheelDeltaPixels(delta, deltaMode);
  if (deltaPixels === 0) {
    return 0;
  }

  const zoomDelta = -deltaPixels * WHEEL_ZOOM_PERCENT_PER_PIXEL;
  return Math.max(-MAX_WHEEL_ZOOM_DELTA_PERCENT, Math.min(MAX_WHEEL_ZOOM_DELTA_PERCENT, zoomDelta));
}

function clampWheelZoomDeltaPercent(value: number) {
  return clampFiniteNumber(value, 0, -MAX_WHEEL_ZOOM_DELTA_PERCENT, MAX_WHEEL_ZOOM_DELTA_PERCENT);
}

function hasDraggedFiles(dataTransfer: DataTransfer) {
  return Array.from(dataTransfer.types).includes("Files");
}

function getDataTransferUploadTarget(dataTransfer: DataTransfer): UploadDropTarget | null {
  const items = Array.from(dataTransfer.items).filter((item) => item.kind === "file");
  if (items.some((item) => isVideoMimeType(item.type))) {
    return "video";
  }
  if (items.some((item) => isPngMimeType(item.type))) {
    return "image";
  }
  return null;
}

function getDroppedUploadFile(fileList: FileList): { target: UploadDropTarget; file: File } | null {
  const files = Array.from(fileList);
  const videoFile = files.find(isVideoFile);
  if (videoFile) {
    return { target: "video", file: videoFile };
  }

  const pngFile = files.find(isPngFile);
  if (pngFile) {
    return { target: "image", file: pngFile };
  }

  return null;
}

function isVideoFile(file: File) {
  const name = file.name.toLowerCase();
  return isVideoMimeType(file.type) || VIDEO_FILE_EXTENSIONS.some((extension) => name.endsWith(extension));
}

function isPngFile(file: File) {
  return isPngMimeType(file.type) || file.name.toLowerCase().endsWith(".png");
}

function isVideoMimeType(type: string) {
  return type.startsWith("video/");
}

function isPngMimeType(type: string) {
  return type === "image/png";
}

function getShapeCornerRadii(watermark: ShapeWatermarkState): [number, number, number, number] {
  const normalizedWatermark = normalizeShapeWatermark(watermark);
  return [
    normalizedWatermark.cornerRadiusTopLeft,
    normalizedWatermark.cornerRadiusTopRight,
    normalizedWatermark.cornerRadiusBottomRight,
    normalizedWatermark.cornerRadiusBottomLeft,
  ];
}

function getUniformShapeCornerRadius(watermark: ShapeWatermarkState): number | null {
  const [topLeft, topRight, bottomRight, bottomLeft] = getShapeCornerRadii(watermark).map(Math.round);
  if (topLeft === topRight && topRight === bottomRight && bottomRight === bottomLeft) {
    return topLeft;
  }
  return null;
}

function useHtmlImage(src?: string) {
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    if (!src) {
      setImage(null);
      setSize({ width: 0, height: 0 });
      return;
    }

    const nextImage = new window.Image();
    nextImage.crossOrigin = "anonymous";
    nextImage.onload = () => {
      setImage(nextImage);
      setSize({
        width: nextImage.naturalWidth,
        height: nextImage.naturalHeight,
      });
    };
    nextImage.onerror = () => {
      setImage(null);
      setSize({ width: 0, height: 0 });
    };
    nextImage.src = src;

    return () => {
      nextImage.onload = null;
      nextImage.onerror = null;
    };
  }, [src]);

  return [image, size] as const;
}

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, options);
  const bodyText = await response.text();
  const data = bodyText ? JSON.parse(bodyText) : null;

  if (!response.ok) {
    const detail = data?.detail;
    throw new Error(typeof detail === "string" ? detail : "Request failed");
  }

  return data as T;
}

function toAbsoluteUrl(url: string) {
  if (url.startsWith("http://") || url.startsWith("https://")) {
    return url;
  }
  return `${API_BASE}${url}`;
}

function normalizeUploadVideoResponse(response: UploadVideoResponse): UploadVideoResponse {
  const durationSeconds = Number.isFinite(response.duration_seconds) ? response.duration_seconds : 0;
  const previewTimeSeconds = Number.isFinite(response.preview_time_seconds) ? response.preview_time_seconds : 0;
  return {
    ...response,
    duration_seconds: durationSeconds,
    frame_rate: Number.isFinite(response.frame_rate) ? response.frame_rate : null,
    frame_count: Number.isFinite(response.frame_count) ? response.frame_count : null,
    preview_time_seconds: previewTimeSeconds,
  };
}

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Unexpected error";
}

function translateJobStatus(status: JobStatus) {
  const labels: Record<JobStatus, string> = {
    queued: "排队中",
    processing: "处理中",
    completed: "已完成",
    failed: "失败",
  };
  return labels[status];
}

export default App;
