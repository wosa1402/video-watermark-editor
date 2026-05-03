import { Download, Image as ImageIcon, Loader2, Play, RotateCcw, Upload, ZoomIn, ZoomOut } from "lucide-react";
import type Konva from "konva";
import {
  ChangeEvent,
  DragEvent as ReactDragEvent,
  WheelEvent as ReactWheelEvent,
  useCallback,
  useEffect,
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

const FONT_OPTIONS = [
  {
    value: "dejavu_sans",
    label: "DejaVu Sans",
    cssFamily: "DejaVu Sans, Arial, sans-serif",
  },
  {
    value: "dejavu_serif",
    label: "DejaVu Serif",
    cssFamily: "DejaVu Serif, Georgia, serif",
  },
  {
    value: "dejavu_mono",
    label: "DejaVu Mono",
    cssFamily: "DejaVu Sans Mono, Courier New, monospace",
  },
  {
    value: "liberation_sans",
    label: "Liberation Sans",
    cssFamily: "Liberation Sans, Arial, sans-serif",
  },
  {
    value: "liberation_serif",
    label: "Liberation Serif",
    cssFamily: "Liberation Serif, Times New Roman, serif",
  },
  {
    value: "wqy_microhei",
    label: "文泉驿微米黑",
    cssFamily: "WenQuanYi Micro Hei, Microsoft YaHei, PingFang SC, sans-serif",
  },
] as const;

type FontFamily = (typeof FONT_OPTIONS)[number]["value"];
type ShapeKind = "rectangle" | "ellipse";
type JobStatus = "queued" | "processing" | "completed" | "failed";
type WatermarkSelection = "text" | "image" | "shape" | null;
type UploadDropTarget = "video" | "image";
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
}

interface UploadWatermarkImageResponse {
  image_asset_id: string;
  filename: string;
  image_url: string;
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
  fontFamily: "dejavu_sans",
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
  const [job, setJob] = useState<JobResponse | null>(null);
  const [isUploadingVideo, setIsUploadingVideo] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [canvasWidth, setCanvasWidth] = useState(720);
  const [previewZoomPercent, setPreviewZoomPercent] = useState(DEFAULT_PREVIEW_ZOOM_PERCENT);
  const [dragUploadTarget, setDragUploadTarget] = useState<UploadDropTarget | null>(null);
  const [selectedWatermark, setSelectedWatermark] = useState<WatermarkSelection>("text");

  const editorRef = useRef<HTMLDivElement | null>(null);
  const dragDepthRef = useRef(0);
  const textRef = useRef<Konva.Text | null>(null);
  const imageRef = useRef<Konva.Image | null>(null);
  const shapeRectRef = useRef<Konva.Rect | null>(null);
  const shapeEllipseRef = useRef<Konva.Ellipse | null>(null);
  const transformerRef = useRef<Konva.Transformer | null>(null);

  const previewUrl = video ? toAbsoluteUrl(video.preview_url) : undefined;
  const [previewImage, previewSize] = useHtmlImage(previewUrl);
  const [watermarkImage, watermarkImageSize] = useHtmlImage(imageWatermark.imageUrl);

  const fitStageScale = useMemo(() => {
    if (!previewSize.width || !previewSize.height) {
      return 1;
    }
    return Math.min(1, canvasWidth / previewSize.width);
  }, [canvasWidth, previewSize.height, previewSize.width]);
  const stageScale = fitStageScale * (previewZoomPercent / DEFAULT_PREVIEW_ZOOM_PERCENT);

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
    setTextWatermark((current) => ({ ...current, ...updates }));
  }, []);

  const updateImageWatermark = useCallback((updates: Partial<ImageWatermarkState>) => {
    setImageWatermark((current) => ({ ...current, ...updates }));
  }, []);

  const updateShapeWatermark = useCallback((updates: Partial<ShapeWatermarkState>) => {
    setShapeWatermark((current) => normalizeShapeWatermark({ ...current, ...updates }));
  }, []);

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
    setPreviewZoomPercent(clampPreviewZoomPercent(value));
  }, []);

  const handleStagePointerDown = useCallback((event: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
    if (event.target === event.target.getStage()) {
      setSelectedWatermark(null);
    }
  }, []);

  const handlePreviewWheel = useCallback(
    (event: ReactWheelEvent<HTMLDivElement>) => {
      if (!previewImage) {
        return;
      }

      if (event.ctrlKey || event.metaKey) {
        const zoomDelta = getWheelZoomPercent(event.deltaY, event.deltaMode);
        const nextZoomPercent = clampPreviewZoomPercent(previewZoomPercent + zoomDelta);
        if (zoomDelta === 0 || Math.abs(nextZoomPercent - previewZoomPercent) < 0.01) {
          return;
        }

        event.preventDefault();

        const frame = event.currentTarget;
        const stageElement = frame.querySelector<HTMLElement>(".konvajs-content");
        const clientX = event.clientX;
        const clientY = event.clientY;
        const stageRect = stageElement?.getBoundingClientRect();
        const pointerStageX = stageRect ? clientX - stageRect.left : 0;
        const pointerStageY = stageRect ? clientY - stageRect.top : 0;
        const zoomRatio = nextZoomPercent / previewZoomPercent;

        setPreviewZoomPercent(nextZoomPercent);
        window.requestAnimationFrame(() => {
          const nextStageRect = stageElement?.getBoundingClientRect();
          if (!nextStageRect) {
            return;
          }

          frame.scrollLeft += nextStageRect.left + pointerStageX * zoomRatio - clientX;
          frame.scrollTop += nextStageRect.top + pointerStageY * zoomRatio - clientY;
        });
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
      event.currentTarget.scrollBy({
        left: shouldPanHorizontally ? wheelDelta : 0,
        top: shouldPanHorizontally ? 0 : wheelDelta,
        behavior: "auto",
      });
    },
    [previewImage, previewZoomPercent],
  );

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
        x: Math.max(0, Math.round(event.target.x())),
        y: Math.max(0, Math.round(event.target.y())),
      });
    },
    [updateTextWatermark],
  );

  const handleImageDragEnd = useCallback(
    (event: Konva.KonvaEventObject<DragEvent>) => {
      setSelectedWatermark("image");
      updateImageWatermark({
        x: Math.max(0, Math.round(event.target.x())),
        y: Math.max(0, Math.round(event.target.y())),
      });
    },
    [updateImageWatermark],
  );

  const handleRectDragEnd = useCallback(
    (event: Konva.KonvaEventObject<DragEvent>) => {
      setSelectedWatermark("shape");
      updateShapeWatermark({
        x: Math.max(0, Math.round(event.target.x())),
        y: Math.max(0, Math.round(event.target.y())),
      });
    },
    [updateShapeWatermark],
  );

  const handleEllipseDragEnd = useCallback(
    (event: Konva.KonvaEventObject<DragEvent>) => {
      setSelectedWatermark("shape");
      updateShapeWatermark({
        x: Math.max(0, Math.round(event.target.x() - shapeWatermark.width / 2)),
        y: Math.max(0, Math.round(event.target.y() - shapeWatermark.height / 2)),
      });
    },
    [shapeWatermark.height, shapeWatermark.width, updateShapeWatermark],
  );

  const handleTextTransformEnd = useCallback(() => {
    const node = textRef.current;
    if (!node) {
      return;
    }

    const nextWidth = Math.max(MIN_TEXT_WIDTH, node.width() * node.scaleX());
    const nextFontSize = Math.max(MIN_FONT_SIZE, textWatermark.fontSize * node.scaleY());
    node.scaleX(1);
    node.scaleY(1);

    updateTextWatermark({
      x: Math.max(0, Math.round(node.x())),
      y: Math.max(0, Math.round(node.y())),
      width: Math.round(nextWidth),
      fontSize: Math.round(nextFontSize),
    });
  }, [textWatermark.fontSize, updateTextWatermark]);

  const handleImageTransformEnd = useCallback(() => {
    const node = imageRef.current;
    if (!node) {
      return;
    }

    const nextWidth = Math.max(MIN_WATERMARK_SIZE, node.width() * node.scaleX());
    const nextHeight = Math.max(MIN_WATERMARK_SIZE, node.height() * node.scaleY());
    node.scaleX(1);
    node.scaleY(1);

    updateImageWatermark({
      x: Math.max(0, Math.round(node.x())),
      y: Math.max(0, Math.round(node.y())),
      width: Math.round(nextWidth),
      height: Math.round(nextHeight),
    });
  }, [updateImageWatermark]);

  const handleRectTransformEnd = useCallback(() => {
    const node = shapeRectRef.current;
    if (!node) {
      return;
    }

    const nextWidth = Math.max(MIN_WATERMARK_SIZE, node.width() * node.scaleX());
    const nextHeight = Math.max(MIN_WATERMARK_SIZE, node.height() * node.scaleY());
    node.scaleX(1);
    node.scaleY(1);

    updateShapeWatermark({
      x: Math.max(0, Math.round(node.x())),
      y: Math.max(0, Math.round(node.y())),
      width: Math.round(nextWidth),
      height: Math.round(nextHeight),
    });
  }, [updateShapeWatermark]);

  const handleEllipseTransformEnd = useCallback(() => {
    const node = shapeEllipseRef.current;
    if (!node) {
      return;
    }

    const nextWidth = Math.max(MIN_WATERMARK_SIZE, shapeWatermark.width * node.scaleX());
    const nextHeight = Math.max(MIN_WATERMARK_SIZE, shapeWatermark.height * node.scaleY());
    node.scaleX(1);
    node.scaleY(1);

    updateShapeWatermark({
      x: Math.max(0, Math.round(node.x() - nextWidth / 2)),
      y: Math.max(0, Math.round(node.y() - nextHeight / 2)),
      width: Math.round(nextWidth),
      height: Math.round(nextHeight),
    });
  }, [shapeWatermark.height, shapeWatermark.width, updateShapeWatermark]);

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
      setVideo(uploaded);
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
          <p>上传视频，基于首帧预览调整文字、图片和形状水印，再由 FFmpeg 生成可下载成片。</p>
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
                {FONT_OPTIONS.map((font) => (
                  <option key={font.value} value={font.value}>
                    {font.label}
                  </option>
                ))}
              </select>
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
              <span className="eyebrow">首帧预览</span>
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

          <div className="canvas-frame" ref={editorRef} onWheel={handlePreviewWheel}>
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
                        fontFamily={getFontCssFamily(textWatermark.fontFamily)}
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
                      anchorSize={10 / stageScale}
                      borderStroke="#2563eb"
                      borderStrokeWidth={1.5 / stageScale}
                      anchorStroke="#2563eb"
                      anchorFill="#ffffff"
                      anchorStrokeWidth={1.5 / stageScale}
                      boundBoxFunc={(oldBox, newBox) => {
                        const minWidth = selectedWatermark === "text" ? MIN_TEXT_WIDTH : MIN_WATERMARK_SIZE;
                        const minHeight = selectedWatermark === "text" ? MIN_FONT_SIZE : MIN_WATERMARK_SIZE;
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
                <span>上传视频后显示第一帧预览</span>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

function getFontCssFamily(fontFamily: FontFamily) {
  return FONT_OPTIONS.find((font) => font.value === fontFamily)?.cssFamily ?? FONT_OPTIONS[0].cssFamily;
}

function normalizeShapeWatermark(watermark: ShapeWatermarkState): ShapeWatermarkState {
  const maxRadius = getMaxShapeCornerRadius(watermark.width, watermark.height);
  return {
    ...watermark,
    cornerRadiusTopLeft: clampCornerRadius(watermark.cornerRadiusTopLeft, maxRadius),
    cornerRadiusTopRight: clampCornerRadius(watermark.cornerRadiusTopRight, maxRadius),
    cornerRadiusBottomRight: clampCornerRadius(watermark.cornerRadiusBottomRight, maxRadius),
    cornerRadiusBottomLeft: clampCornerRadius(watermark.cornerRadiusBottomLeft, maxRadius),
  };
}

function getMaxShapeCornerRadius(width: number, height: number) {
  const safeWidth = Number.isFinite(width) ? Math.max(0, width) : 0;
  const safeHeight = Number.isFinite(height) ? Math.max(0, height) : 0;
  return Math.floor(Math.min(safeWidth, safeHeight) / 2);
}

function clampCornerRadius(value: number, maxRadius: number) {
  const safeValue = Number.isFinite(value) ? value : 0;
  return Math.min(maxRadius, Math.max(0, safeValue));
}

function clampPreviewZoomPercent(value: number) {
  const safeValue = Number.isFinite(value) ? value : DEFAULT_PREVIEW_ZOOM_PERCENT;
  return Math.min(MAX_PREVIEW_ZOOM_PERCENT, Math.max(MIN_PREVIEW_ZOOM_PERCENT, safeValue));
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
