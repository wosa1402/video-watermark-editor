import { Download, Image as ImageIcon, Loader2, Play, Upload } from "lucide-react";
import { ChangeEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Image as KonvaImage, Layer, Rect, Stage, Text as KonvaText } from "react-konva";

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000";

type JobStatus = "queued" | "processing" | "completed" | "failed";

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

const initialTextWatermark: TextWatermarkState = {
  enabled: true,
  x: 64,
  y: 64,
  width: 280,
  opacity: 0.85,
  text: "Watermark",
  fontSize: 48,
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

function App() {
  const [video, setVideo] = useState<UploadVideoResponse | null>(null);
  const [textWatermark, setTextWatermark] = useState<TextWatermarkState>(initialTextWatermark);
  const [imageWatermark, setImageWatermark] = useState<ImageWatermarkState>(initialImageWatermark);
  const [job, setJob] = useState<JobResponse | null>(null);
  const [isUploadingVideo, setIsUploadingVideo] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [canvasWidth, setCanvasWidth] = useState(720);

  const editorRef = useRef<HTMLDivElement | null>(null);

  const previewUrl = video ? toAbsoluteUrl(video.preview_url) : undefined;
  const [previewImage, previewSize] = useHtmlImage(previewUrl);
  const [watermarkImage, watermarkImageSize] = useHtmlImage(imageWatermark.imageUrl);

  const stageScale = useMemo(() => {
    if (!previewSize.width || !previewSize.height) {
      return 1;
    }
    return Math.min(1, canvasWidth / previewSize.width);
  }, [canvasWidth, previewSize.height, previewSize.width]);

  const stageWidth = Math.max(1, Math.round((previewSize.width || canvasWidth) * stageScale));
  const stageHeight = Math.max(1, Math.round((previewSize.height || 420) * stageScale));

  const hasTextWatermark = textWatermark.enabled && textWatermark.text.trim().length > 0;
  const hasImageWatermark = imageWatermark.enabled && Boolean(imageWatermark.imageAssetId);
  const canProcess = Boolean(video) && (hasTextWatermark || hasImageWatermark);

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

  const updateTextWatermark = useCallback((updates: Partial<TextWatermarkState>) => {
    setTextWatermark((current) => ({ ...current, ...updates }));
  }, []);

  const updateImageWatermark = useCallback((updates: Partial<ImageWatermarkState>) => {
    setImageWatermark((current) => ({ ...current, ...updates }));
  }, []);

  async function handleVideoUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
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
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setIsUploadingVideo(false);
      event.target.value = "";
    }
  }

  async function handleImageUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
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
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setIsUploadingImage(false);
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
    <div className="app-shell">
      <header className="topbar">
        <div>
          <h1>视频水印编辑器</h1>
          <p>上传视频，基于首帧预览调整文字和图片水印，再由 FFmpeg 生成可下载成片。</p>
        </div>
        <label className="primary-upload">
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
                  onChange={(event) => updateTextWatermark({ enabled: event.target.checked })}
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
                  onChange={(event) => updateImageWatermark({ enabled: event.target.checked })}
                  disabled={!imageWatermark.imageAssetId}
                />
                <span>启用</span>
              </label>
            </div>
            <label className="secondary-upload">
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
            {previewSize.width && previewSize.height ? (
              <span>
                {previewSize.width} x {previewSize.height}
              </span>
            ) : null}
          </div>

          <div className="canvas-frame" ref={editorRef}>
            {previewImage ? (
              <Stage width={stageWidth} height={stageHeight} scaleX={stageScale} scaleY={stageScale}>
                <Layer>
                  <KonvaImage image={previewImage} width={previewSize.width} height={previewSize.height} />
                  <Rect
                    x={0}
                    y={0}
                    width={previewSize.width}
                    height={previewSize.height}
                    stroke="#1f2937"
                    strokeWidth={1 / stageScale}
                    listening={false}
                  />
                  {hasTextWatermark ? (
                    <KonvaText
                      x={textWatermark.x}
                      y={textWatermark.y}
                      width={textWatermark.width}
                      text={textWatermark.text || "Watermark"}
                      fontSize={textWatermark.fontSize}
                      fill={textWatermark.color}
                      opacity={textWatermark.opacity}
                      draggable
                      onDragEnd={(event) =>
                        updateTextWatermark({
                          x: Math.max(0, Math.round(event.target.x())),
                          y: Math.max(0, Math.round(event.target.y())),
                        })
                      }
                    />
                  ) : null}
                  {hasImageWatermark && watermarkImage ? (
                    <KonvaImage
                      image={watermarkImage}
                      x={imageWatermark.x}
                      y={imageWatermark.y}
                      width={imageWatermark.width || watermarkImageSize.width}
                      height={imageWatermark.height || watermarkImageSize.height}
                      opacity={imageWatermark.opacity}
                      draggable
                      onDragEnd={(event) =>
                        updateImageWatermark({
                          x: Math.max(0, Math.round(event.target.x())),
                          y: Math.max(0, Math.round(event.target.y())),
                        })
                      }
                    />
                  ) : null}
                </Layer>
              </Stage>
            ) : (
              <div className="empty-preview">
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
