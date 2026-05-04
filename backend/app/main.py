from __future__ import annotations

import json
import math
import os
import re
import shutil
import struct
import subprocess
import uuid
import zlib
from pathlib import Path
from typing import Any, Literal

from fastapi import BackgroundTasks, FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, model_validator


BASE_DIR = Path(__file__).resolve().parents[1]
STORAGE_DIR = BASE_DIR / "storage"
UPLOAD_DIR = STORAGE_DIR / "uploads"
PREVIEW_DIR = STORAGE_DIR / "previews"
WATERMARK_DIR = STORAGE_DIR / "watermarks"
FONT_DIR = STORAGE_DIR / "fonts"
OUTPUT_DIR = STORAGE_DIR / "outputs"
TMP_DIR = STORAGE_DIR / "tmp"
ASSET_FONT_DIR = BASE_DIR / "assets" / "fonts"

for directory in (UPLOAD_DIR, PREVIEW_DIR, WATERMARK_DIR, FONT_DIR, OUTPUT_DIR, TMP_DIR):
    directory.mkdir(parents=True, exist_ok=True)

VIDEO_SUFFIXES = {".mp4", ".mov", ".m4v", ".avi", ".mkv", ".webm"}
IMAGE_SUFFIXES = {".png"}
FONT_SUFFIXES = {".ttf", ".otf", ".ttc"}
CUSTOM_FONT_PREFIX = "custom:"
DEFAULT_FONT_FILE = Path(os.getenv("WATERMARK_FONT_FILE", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"))
FontFamily = str
DEFAULT_FONT_FAMILY: FontFamily = "metropolis_medium"
ShapeKind = Literal["rectangle", "ellipse"]
SHAPE_CORNER_RADIUS_FIELD_NAMES = (
    "corner_radius_top_left",
    "corner_radius_top_right",
    "corner_radius_bottom_right",
    "corner_radius_bottom_left",
)
FONT_FILES: dict[str, Path] = {
    "metropolis_regular": ASSET_FONT_DIR / "metropolis" / "Metropolis-Regular.otf",
    "metropolis_medium": ASSET_FONT_DIR / "metropolis" / "Metropolis-Medium.otf",
    "metropolis_semibold": ASSET_FONT_DIR / "metropolis" / "Metropolis-SemiBold.otf",
    "metropolis_bold": ASSET_FONT_DIR / "metropolis" / "Metropolis-Bold.otf",
    "dejavu_sans": DEFAULT_FONT_FILE,
    "dejavu_sans_bold": Path("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"),
    "dejavu_serif": Path("/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf"),
    "dejavu_serif_bold": Path("/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf"),
    "dejavu_mono": Path("/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"),
    "dejavu_mono_bold": Path("/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf"),
    "liberation_sans": Path("/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf"),
    "liberation_sans_bold": Path("/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf"),
    "liberation_sans_italic": Path("/usr/share/fonts/truetype/liberation/LiberationSans-Italic.ttf"),
    "liberation_sans_bold_italic": Path("/usr/share/fonts/truetype/liberation/LiberationSans-BoldItalic.ttf"),
    "liberation_sans_narrow": Path("/usr/share/fonts/truetype/liberation/LiberationSansNarrow-Regular.ttf"),
    "liberation_sans_narrow_bold": Path("/usr/share/fonts/truetype/liberation/LiberationSansNarrow-Bold.ttf"),
    "liberation_sans_narrow_italic": Path("/usr/share/fonts/truetype/liberation/LiberationSansNarrow-Italic.ttf"),
    "liberation_sans_narrow_bold_italic": Path(
        "/usr/share/fonts/truetype/liberation/LiberationSansNarrow-BoldItalic.ttf"
    ),
    "liberation_serif": Path("/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf"),
    "liberation_serif_bold": Path("/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf"),
    "liberation_serif_italic": Path("/usr/share/fonts/truetype/liberation/LiberationSerif-Italic.ttf"),
    "liberation_serif_bold_italic": Path("/usr/share/fonts/truetype/liberation/LiberationSerif-BoldItalic.ttf"),
    "liberation_mono": Path("/usr/share/fonts/truetype/liberation/LiberationMono-Regular.ttf"),
    "liberation_mono_bold": Path("/usr/share/fonts/truetype/liberation/LiberationMono-Bold.ttf"),
    "liberation_mono_italic": Path("/usr/share/fonts/truetype/liberation/LiberationMono-Italic.ttf"),
    "liberation_mono_bold_italic": Path("/usr/share/fonts/truetype/liberation/LiberationMono-BoldItalic.ttf"),
    "noto_sans_cjk": Path("/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc"),
    "noto_sans_cjk_bold": Path("/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc"),
    "noto_serif_cjk": Path("/usr/share/fonts/opentype/noto/NotoSerifCJK-Regular.ttc"),
    "noto_serif_cjk_bold": Path("/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc"),
    "wqy_microhei": Path("/usr/share/fonts/truetype/wqy/wqy-microhei.ttc"),
    "wqy_zenhei": Path("/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc"),
}

jobs: dict[str, dict[str, Any]] = {}


class UploadVideoResponse(BaseModel):
    video_id: str
    filename: str
    preview_url: str
    duration_seconds: float
    frame_rate: float | None = None
    frame_count: int | None = None
    preview_time_seconds: float = 0


class PreviewFrameRequest(BaseModel):
    time_seconds: float = Field(ge=0)


class PreviewFrameResponse(BaseModel):
    video_id: str
    preview_url: str
    duration_seconds: float
    frame_rate: float | None = None
    frame_count: int | None = None
    preview_time_seconds: float


class VideoMetadata(BaseModel):
    duration_seconds: float
    frame_rate: float | None = None
    frame_count: int | None = None


class UploadWatermarkImageResponse(BaseModel):
    image_asset_id: str
    filename: str
    image_url: str


class UploadWatermarkFontResponse(BaseModel):
    font_asset_id: str
    filename: str
    font_family: str
    font_url: str


class TextWatermarkConfig(BaseModel):
    x: float = Field(ge=0)
    y: float = Field(ge=0)
    width: float | None = Field(default=None, ge=1)
    opacity: float = Field(default=1, ge=0, le=1)
    text: str = Field(min_length=1, max_length=300)
    font_size: int = Field(default=48, ge=8, le=500)
    font_family: FontFamily = DEFAULT_FONT_FAMILY
    color: str = "#ffffff"


class ImageWatermarkConfig(BaseModel):
    x: float = Field(ge=0)
    y: float = Field(ge=0)
    width: float = Field(ge=1)
    height: float = Field(ge=1)
    opacity: float = Field(default=1, ge=0, le=1)
    image_asset_id: str


class ShapeWatermarkConfig(BaseModel):
    x: float = Field(ge=0)
    y: float = Field(ge=0)
    width: float = Field(ge=1, le=4096)
    height: float = Field(ge=1, le=4096)
    opacity: float = Field(default=1, ge=0, le=1)
    shape: ShapeKind = "rectangle"
    color: str = "#22c55e"
    corner_radius_top_left: float = Field(default=0, ge=0, le=4096)
    corner_radius_top_right: float = Field(default=0, ge=0, le=4096)
    corner_radius_bottom_right: float = Field(default=0, ge=0, le=4096)
    corner_radius_bottom_left: float = Field(default=0, ge=0, le=4096)

    @model_validator(mode="before")
    @classmethod
    def apply_legacy_corner_radius(cls, data: Any) -> Any:
        if not isinstance(data, dict) or "corner_radius" not in data:
            return data

        next_data = dict(data)
        if next_data["corner_radius"] is None:
            return next_data

        for field_name in SHAPE_CORNER_RADIUS_FIELD_NAMES:
            next_data.setdefault(field_name, next_data["corner_radius"])
        return next_data


class ProcessVideoRequest(BaseModel):
    text_watermark: TextWatermarkConfig | None = None
    image_watermark: ImageWatermarkConfig | None = None
    shape_watermark: ShapeWatermarkConfig | None = None

    @model_validator(mode="after")
    def validate_any_watermark(self) -> "ProcessVideoRequest":
        if not self.text_watermark and not self.image_watermark and not self.shape_watermark:
            raise ValueError("At least one watermark is required")
        return self


class ProcessVideoResponse(BaseModel):
    job_id: str
    status_url: str


class JobResponse(BaseModel):
    job_id: str
    video_id: str
    status: Literal["queued", "processing", "completed", "failed"]
    message: str | None = None
    output_url: str | None = None
    download_url: str | None = None


app = FastAPI(title="Video Watermark Editor API")

cors_origins = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174",
    ).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/media", StaticFiles(directory=STORAGE_DIR), name="media")


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/api/videos", response_model=UploadVideoResponse)
async def upload_video(file: UploadFile = File(...)) -> UploadVideoResponse:
    suffix = validate_suffix(file.filename, VIDEO_SUFFIXES, "Unsupported video format")
    video_id = uuid.uuid4().hex
    stored_name = f"{video_id}{suffix}"
    stored_path = UPLOAD_DIR / stored_name
    preview_path = PREVIEW_DIR / f"{video_id}.jpg"

    with stored_path.open("wb") as output:
        shutil.copyfileobj(file.file, output)

    try:
        metadata = probe_video_metadata(stored_path)
        extract_first_frame(stored_path, preview_path)
    except Exception:
        stored_path.unlink(missing_ok=True)
        preview_path.unlink(missing_ok=True)
        raise

    return UploadVideoResponse(
        video_id=video_id,
        filename=file.filename or stored_name,
        preview_url=build_preview_url(video_id, 0),
        duration_seconds=metadata.duration_seconds,
        frame_rate=metadata.frame_rate,
        frame_count=metadata.frame_count,
        preview_time_seconds=0,
    )


@app.post("/api/videos/{video_id}/preview-frame", response_model=PreviewFrameResponse)
def update_video_preview_frame(video_id: str, payload: PreviewFrameRequest) -> PreviewFrameResponse:
    input_path = find_uploaded_video(video_id)
    metadata = probe_video_metadata(input_path)
    preview_time_seconds = clamp_preview_time(payload.time_seconds, metadata.duration_seconds)
    preview_path = PREVIEW_DIR / f"{video_id}.jpg"

    extract_preview_frame(input_path, preview_path, preview_time_seconds)

    return PreviewFrameResponse(
        video_id=video_id,
        preview_url=build_preview_url(video_id, preview_time_seconds),
        duration_seconds=metadata.duration_seconds,
        frame_rate=metadata.frame_rate,
        frame_count=metadata.frame_count,
        preview_time_seconds=preview_time_seconds,
    )


@app.post("/api/watermarks/images", response_model=UploadWatermarkImageResponse)
async def upload_watermark_image(file: UploadFile = File(...)) -> UploadWatermarkImageResponse:
    suffix = validate_suffix(file.filename, IMAGE_SUFFIXES, "Only PNG watermark images are supported")
    image_asset_id = uuid.uuid4().hex
    stored_name = f"{image_asset_id}{suffix}"
    stored_path = WATERMARK_DIR / stored_name

    with stored_path.open("wb") as output:
        shutil.copyfileobj(file.file, output)

    return UploadWatermarkImageResponse(
        image_asset_id=image_asset_id,
        filename=file.filename or stored_name,
        image_url=f"/media/watermarks/{stored_path.name}",
    )


@app.get("/api/fonts/{font_family}")
def get_builtin_font(font_family: str) -> FileResponse:
    font_file = FONT_FILES.get(font_family)
    if not font_file or not font_file.exists():
        raise HTTPException(status_code=404, detail="Font not found")

    return FileResponse(
        font_file,
        media_type=font_media_type(font_file),
        headers={"Cache-Control": "public, max-age=604800"},
    )


@app.post("/api/watermarks/fonts", response_model=UploadWatermarkFontResponse)
async def upload_watermark_font(file: UploadFile = File(...)) -> UploadWatermarkFontResponse:
    suffix = validate_suffix(file.filename, FONT_SUFFIXES, "Only TTF, OTF, or TTC font files are supported")
    font_asset_id = uuid.uuid4().hex
    stored_name = f"{font_asset_id}{suffix}"
    stored_path = FONT_DIR / stored_name

    with stored_path.open("wb") as output:
        shutil.copyfileobj(file.file, output)

    return UploadWatermarkFontResponse(
        font_asset_id=font_asset_id,
        filename=file.filename or stored_name,
        font_family=f"{CUSTOM_FONT_PREFIX}{font_asset_id}",
        font_url=f"/media/fonts/{stored_path.name}",
    )


@app.post("/api/videos/{video_id}/process", response_model=ProcessVideoResponse)
def process_video(
    video_id: str,
    payload: ProcessVideoRequest,
    background_tasks: BackgroundTasks,
) -> ProcessVideoResponse:
    input_path = find_uploaded_video(video_id)
    validate_text_watermark(payload.text_watermark)
    validate_image_watermark(payload.image_watermark)
    validate_shape_watermark(payload.shape_watermark)

    job_id = uuid.uuid4().hex
    jobs[job_id] = {
        "job_id": job_id,
        "video_id": video_id,
        "input_path": str(input_path),
        "status": "queued",
        "message": None,
        "output_filename": None,
    }
    background_tasks.add_task(process_video_job, job_id, video_id, payload)

    return ProcessVideoResponse(job_id=job_id, status_url=f"/api/jobs/{job_id}")


@app.get("/api/jobs/{job_id}", response_model=JobResponse)
def get_job(job_id: str) -> JobResponse:
    job = jobs.get(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return format_job_response(job)


@app.get("/api/jobs/{job_id}/download")
def download_job_result(job_id: str) -> FileResponse:
    job = jobs.get(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    if job["status"] != "completed" or not job.get("output_filename"):
        raise HTTPException(status_code=409, detail="Job is not completed")

    output_path = OUTPUT_DIR / job["output_filename"]
    if not output_path.exists():
        raise HTTPException(status_code=404, detail="Output file not found")

    return FileResponse(
        output_path,
        media_type="video/mp4",
        filename=f"watermarked-{job['video_id']}.mp4",
    )


def validate_suffix(filename: str | None, allowed: set[str], message: str) -> str:
    suffix = Path(filename or "").suffix.lower()
    if suffix not in allowed:
        raise HTTPException(status_code=400, detail=message)
    return suffix


def ensure_ffmpeg() -> None:
    ensure_executable("ffmpeg")


def ensure_ffprobe() -> None:
    ensure_executable("ffprobe")


def ensure_executable(executable: str) -> None:
    if not shutil.which(executable):
        raise HTTPException(status_code=500, detail=f"{executable} is not installed or not available on PATH")


def run_ffmpeg(args: list[str]) -> None:
    ensure_ffmpeg()
    result = subprocess.run(args, capture_output=True, text=True, check=False)
    if result.returncode != 0:
        stderr = (result.stderr or "FFmpeg failed").strip()
        raise RuntimeError(stderr[-4000:])


def run_ffprobe(args: list[str]) -> str:
    ensure_ffprobe()
    result = subprocess.run(args, capture_output=True, text=True, check=False)
    if result.returncode != 0:
        stderr = (result.stderr or "ffprobe failed").strip()
        raise RuntimeError(stderr[-4000:])
    return result.stdout


def probe_video_metadata(input_path: Path) -> VideoMetadata:
    try:
        output = run_ffprobe(
            [
                "ffprobe",
                "-v",
                "error",
                "-select_streams",
                "v:0",
                "-show_entries",
                "stream=duration,avg_frame_rate,r_frame_rate,nb_frames",
                "-show_entries",
                "format=duration",
                "-of",
                "json",
                str(input_path),
            ]
        )
        data = json.loads(output)
    except (RuntimeError, json.JSONDecodeError) as exc:
        raise HTTPException(status_code=422, detail=f"Unable to inspect video metadata: {exc}") from exc

    streams = data.get("streams") if isinstance(data, dict) else None
    if not isinstance(streams, list) or not streams:
        raise HTTPException(status_code=422, detail="Unable to inspect video metadata: no video stream found")

    stream = streams[0] if isinstance(streams[0], dict) else {}
    format_info = data.get("format") if isinstance(data, dict) else None
    if not isinstance(format_info, dict):
        format_info = {}

    duration_seconds = first_finite_number(stream.get("duration"), format_info.get("duration")) or 0.0
    frame_rate = parse_frame_rate(stream.get("avg_frame_rate")) or parse_frame_rate(stream.get("r_frame_rate"))
    frame_count = parse_frame_count(stream.get("nb_frames"), duration_seconds, frame_rate)

    if duration_seconds <= 0 and frame_count and frame_rate:
        duration_seconds = frame_count / frame_rate

    return VideoMetadata(
        duration_seconds=round(max(0.0, duration_seconds), 3),
        frame_rate=round(frame_rate, 6) if frame_rate else None,
        frame_count=frame_count,
    )


def first_finite_number(*values: Any) -> float | None:
    for value in values:
        try:
            number = float(value)
        except (TypeError, ValueError):
            continue
        if math.isfinite(number) and number > 0:
            return number
    return None


def parse_frame_rate(value: Any) -> float | None:
    if not isinstance(value, str) or not value or value == "0/0":
        return None

    try:
        if "/" in value:
            numerator, denominator = value.split("/", 1)
            denominator_value = float(denominator)
            if denominator_value == 0:
                return None
            frame_rate = float(numerator) / denominator_value
        else:
            frame_rate = float(value)
    except ValueError:
        return None

    return frame_rate if math.isfinite(frame_rate) and frame_rate > 0 else None


def parse_frame_count(value: Any, duration_seconds: float, frame_rate: float | None) -> int | None:
    try:
        frame_count = int(value)
    except (TypeError, ValueError):
        frame_count = 0

    if frame_count > 0:
        return frame_count

    if duration_seconds > 0 and frame_rate:
        return max(1, round(duration_seconds * frame_rate))
    return None


def extract_first_frame(input_path: Path, output_path: Path) -> None:
    extract_preview_frame(input_path, output_path, 0)


def extract_preview_frame(input_path: Path, output_path: Path, time_seconds: float) -> None:
    temporary_path = output_path.with_name(f"{output_path.stem}-{uuid.uuid4().hex}{output_path.suffix or '.jpg'}")
    args = ["ffmpeg", "-y"]
    if time_seconds > 0:
        args.extend(["-ss", format_ffmpeg_seconds(time_seconds)])
    args.extend(
        [
            "-i",
            str(input_path),
            "-frames:v",
            "1",
            "-q:v",
            "2",
            str(temporary_path),
        ]
    )

    try:
        run_ffmpeg(args)
        temporary_path.replace(output_path)
    except (RuntimeError, OSError) as exc:
        temporary_path.unlink(missing_ok=True)
        raise HTTPException(status_code=422, detail=f"Unable to extract video preview: {exc}") from exc


def format_ffmpeg_seconds(seconds: float) -> str:
    return f"{max(0.0, seconds):.6f}".rstrip("0").rstrip(".") or "0"


def clamp_preview_time(time_seconds: float, duration_seconds: float) -> float:
    safe_time = time_seconds if math.isfinite(time_seconds) else 0.0
    safe_time = max(0.0, safe_time)
    if not math.isfinite(duration_seconds) or duration_seconds <= 0:
        return 0.0

    max_preview_time = max(0.0, duration_seconds - 0.001)
    return round(min(safe_time, max_preview_time), 3)


def build_preview_url(video_id: str, time_seconds: float) -> str:
    time_milliseconds = max(0, round(time_seconds * 1000))
    return f"/media/previews/{video_id}.jpg?t={time_milliseconds}&v={uuid.uuid4().hex[:8]}"


def find_uploaded_video(video_id: str) -> Path:
    if not re.fullmatch(r"[a-f0-9]{32}", video_id):
        raise HTTPException(status_code=404, detail="Video not found")

    matches = list(UPLOAD_DIR.glob(f"{video_id}.*"))
    if not matches:
        raise HTTPException(status_code=404, detail="Video not found")
    return matches[0]


def validate_text_watermark(watermark: TextWatermarkConfig | None) -> None:
    if not watermark:
        return
    if not watermark.text.strip():
        raise HTTPException(status_code=400, detail="Text watermark requires text")
    if not is_known_font_family(watermark.font_family):
        raise HTTPException(status_code=400, detail="Unknown or unavailable font family")


def validate_image_watermark(watermark: ImageWatermarkConfig | None) -> None:
    if not watermark:
        return
    image_path = WATERMARK_DIR / f"{watermark.image_asset_id}.png"
    if not image_path.exists():
        raise HTTPException(status_code=404, detail="Watermark image not found")


def validate_shape_watermark(watermark: ShapeWatermarkConfig | None) -> None:
    if not watermark:
        return
    try:
        parse_hex_color(watermark.color)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="Shape watermark color must be a hex color") from exc


def process_video_job(job_id: str, video_id: str, payload: ProcessVideoRequest) -> None:
    job = jobs[job_id]
    job["status"] = "processing"

    input_path = find_uploaded_video(video_id)
    output_filename = f"{video_id}-{job_id}.mp4"
    output_path = OUTPUT_DIR / output_filename
    text_file = TMP_DIR / f"{job_id}.txt"
    shape_file = TMP_DIR / f"{job_id}-shape.png"

    try:
        command = build_ffmpeg_command(input_path, output_path, payload, job_id)
        run_ffmpeg(command)
    except Exception as exc:
        job["status"] = "failed"
        job["message"] = str(exc)
        output_path.unlink(missing_ok=True)
        text_file.unlink(missing_ok=True)
        shape_file.unlink(missing_ok=True)
        return

    job["status"] = "completed"
    job["message"] = "Processing completed"
    job["output_filename"] = output_filename
    text_file.unlink(missing_ok=True)
    shape_file.unlink(missing_ok=True)


def build_ffmpeg_command(input_path: Path, output_path: Path, payload: ProcessVideoRequest, job_id: str) -> list[str]:
    text_watermark = payload.text_watermark
    image_watermark = payload.image_watermark
    shape_watermark = payload.shape_watermark

    if shape_watermark:
        return build_shape_pipeline_command(
            input_path,
            output_path,
            text_watermark,
            image_watermark,
            shape_watermark,
            job_id,
        )
    if text_watermark and image_watermark:
        return build_combined_watermark_command(input_path, output_path, text_watermark, image_watermark, job_id)
    if text_watermark:
        return build_text_watermark_command(input_path, output_path, text_watermark, job_id)
    if image_watermark:
        return build_image_watermark_command(input_path, output_path, image_watermark)
    raise RuntimeError("At least one watermark is required")


def build_text_watermark_command(
    input_path: Path,
    output_path: Path,
    watermark: TextWatermarkConfig,
    job_id: str,
) -> list[str]:
    text_file = TMP_DIR / f"{job_id}.txt"
    text_file.write_text(watermark.text, encoding="utf-8")

    filter_value = "drawtext=" + ":".join(build_drawtext_parts(watermark, text_file))
    return [
        "ffmpeg",
        "-y",
        "-i",
        str(input_path),
        "-vf",
        filter_value,
        *encoding_args(),
        str(output_path),
    ]


def build_image_watermark_command(input_path: Path, output_path: Path, watermark: ImageWatermarkConfig) -> list[str]:
    image_path = WATERMARK_DIR / f"{watermark.image_asset_id}.png"
    width = max(1, round(watermark.width))
    height = max(1, round(watermark.height))
    x = round(watermark.x)
    y = round(watermark.y)
    opacity = clamp_opacity(watermark.opacity)

    filter_value = (
        f"[1:v]format=rgba,scale={width}:{height},colorchannelmixer=aa={opacity:.3f}[wm];"
        f"[0:v][wm]overlay={x}:{y}:format=auto"
    )

    return [
        "ffmpeg",
        "-y",
        "-i",
        str(input_path),
        "-i",
        str(image_path),
        "-filter_complex",
        filter_value,
        *encoding_args(),
        str(output_path),
    ]


def build_combined_watermark_command(
    input_path: Path,
    output_path: Path,
    text_watermark: TextWatermarkConfig,
    image_watermark: ImageWatermarkConfig,
    job_id: str,
) -> list[str]:
    image_path = WATERMARK_DIR / f"{image_watermark.image_asset_id}.png"
    text_file = TMP_DIR / f"{job_id}.txt"
    text_file.write_text(text_watermark.text, encoding="utf-8")

    width = max(1, round(image_watermark.width))
    height = max(1, round(image_watermark.height))
    image_x = round(image_watermark.x)
    image_y = round(image_watermark.y)
    image_opacity = clamp_opacity(image_watermark.opacity)

    filter_value = (
        f"[1:v]format=rgba,scale={width}:{height},colorchannelmixer=aa={image_opacity:.3f}[wm];"
        f"[0:v][wm]overlay={image_x}:{image_y}:format=auto[base];"
        f"[base]drawtext={':'.join(build_drawtext_parts(text_watermark, text_file))}"
    )

    return [
        "ffmpeg",
        "-y",
        "-i",
        str(input_path),
        "-i",
        str(image_path),
        "-filter_complex",
        filter_value,
        *encoding_args(),
        str(output_path),
    ]


def build_shape_pipeline_command(
    input_path: Path,
    output_path: Path,
    text_watermark: TextWatermarkConfig | None,
    image_watermark: ImageWatermarkConfig | None,
    shape_watermark: ShapeWatermarkConfig,
    job_id: str,
) -> list[str]:
    command = ["ffmpeg", "-y", "-i", str(input_path)]
    filter_parts: list[str] = []
    current_label = "[0:v]"
    next_input_index = 1
    next_filter_index = 0

    def next_video_label() -> str:
        nonlocal next_filter_index
        label = f"[v{next_filter_index}]"
        next_filter_index += 1
        return label

    if image_watermark:
        image_path = WATERMARK_DIR / f"{image_watermark.image_asset_id}.png"
        command.extend(["-i", str(image_path)])

        width = max(1, round(image_watermark.width))
        height = max(1, round(image_watermark.height))
        image_x = round(image_watermark.x)
        image_y = round(image_watermark.y)
        image_opacity = clamp_opacity(image_watermark.opacity)
        image_label = "[imagewm]"
        output_label = next_video_label()

        filter_parts.append(
            f"[{next_input_index}:v]format=rgba,scale={width}:{height},"
            f"colorchannelmixer=aa={image_opacity:.3f}{image_label}"
        )
        filter_parts.append(f"{current_label}{image_label}overlay={image_x}:{image_y}:format=auto{output_label}")
        current_label = output_label
        next_input_index += 1

    shape_path = TMP_DIR / f"{job_id}-shape.png"
    write_shape_png(shape_watermark, shape_path)
    command.extend(["-i", str(shape_path)])

    shape_x = round(shape_watermark.x)
    shape_y = round(shape_watermark.y)
    shape_label = "[shapewm]"
    output_label = next_video_label()
    filter_parts.append(f"[{next_input_index}:v]format=rgba{shape_label}")
    filter_parts.append(f"{current_label}{shape_label}overlay={shape_x}:{shape_y}:format=auto{output_label}")
    current_label = output_label

    if text_watermark:
        text_file = TMP_DIR / f"{job_id}.txt"
        text_file.write_text(text_watermark.text, encoding="utf-8")

        output_label = next_video_label()
        filter_parts.append(f"{current_label}drawtext={':'.join(build_drawtext_parts(text_watermark, text_file))}{output_label}")
        current_label = output_label

    return [
        *command,
        "-filter_complex",
        ";".join(filter_parts),
        "-map",
        current_label,
        "-map",
        "0:a?",
        *encoding_args(),
        str(output_path),
    ]


def build_drawtext_parts(watermark: TextWatermarkConfig, text_file: Path) -> list[str]:
    font_size = int(watermark.font_size)
    color = normalize_drawtext_color(watermark.color)
    opacity = clamp_opacity(watermark.opacity)
    x = round(watermark.x)
    y = round(watermark.y)

    drawtext_parts = [
        f"textfile={escape_filter_value(str(text_file))}",
        f"fontcolor={color}@{opacity:.3f}",
        f"fontsize={font_size}",
        f"x={x}",
        f"y={y}",
    ]
    font_file = resolve_font_file(watermark.font_family)
    if font_file:
        drawtext_parts.insert(0, f"fontfile={escape_filter_value(str(font_file))}")
    return drawtext_parts


def write_shape_png(watermark: ShapeWatermarkConfig, output_path: Path) -> None:
    width = max(1, round(watermark.width))
    height = max(1, round(watermark.height))
    red, green, blue = parse_hex_color(watermark.color)
    alpha = round(clamp_opacity(watermark.opacity) * 255)

    raw_rows = bytearray()
    for y in range(height):
        raw_rows.append(0)
        for x in range(width):
            pixel_alpha = alpha if shape_contains_pixel(watermark, x, y, width, height) else 0
            raw_rows.extend((red, green, blue, pixel_alpha))

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    compressed = zlib.compress(bytes(raw_rows), level=6)
    output_path.write_bytes(
        b"\x89PNG\r\n\x1a\n"
        + png_chunk(b"IHDR", ihdr)
        + png_chunk(b"IDAT", compressed)
        + png_chunk(b"IEND", b"")
    )


def shape_contains_pixel(watermark: ShapeWatermarkConfig, x: int, y: int, width: int, height: int) -> bool:
    if watermark.shape == "rectangle":
        return rounded_rectangle_contains_pixel(watermark, x, y, width, height)

    radius_x = width / 2
    radius_y = height / 2
    center_x = radius_x
    center_y = radius_y
    normalized_x = (x + 0.5 - center_x) / radius_x
    normalized_y = (y + 0.5 - center_y) / radius_y
    return normalized_x * normalized_x + normalized_y * normalized_y <= 1


def rounded_rectangle_contains_pixel(
    watermark: ShapeWatermarkConfig,
    x: int,
    y: int,
    width: int,
    height: int,
) -> bool:
    top_left, top_right, bottom_right, bottom_left = rounded_rectangle_corner_radii(
        watermark,
        width,
        height,
    )
    pixel_x = x + 0.5
    pixel_y = y + 0.5

    if top_left and pixel_x < top_left and pixel_y < top_left:
        return is_inside_circle_quadrant(pixel_x, pixel_y, top_left, top_left, top_left)
    if top_right and pixel_x > width - top_right and pixel_y < top_right:
        return is_inside_circle_quadrant(pixel_x, pixel_y, width - top_right, top_right, top_right)
    if bottom_right and pixel_x > width - bottom_right and pixel_y > height - bottom_right:
        return is_inside_circle_quadrant(
            pixel_x,
            pixel_y,
            width - bottom_right,
            height - bottom_right,
            bottom_right,
        )
    if bottom_left and pixel_x < bottom_left and pixel_y > height - bottom_left:
        return is_inside_circle_quadrant(pixel_x, pixel_y, bottom_left, height - bottom_left, bottom_left)
    return True


def rounded_rectangle_corner_radii(
    watermark: ShapeWatermarkConfig,
    width: int,
    height: int,
) -> tuple[float, float, float, float]:
    max_radius = min(width, height) / 2
    return (
        clamp_radius(watermark.corner_radius_top_left, max_radius),
        clamp_radius(watermark.corner_radius_top_right, max_radius),
        clamp_radius(watermark.corner_radius_bottom_right, max_radius),
        clamp_radius(watermark.corner_radius_bottom_left, max_radius),
    )


def clamp_radius(value: float, max_radius: float) -> float:
    return min(max_radius, max(0, value))


def is_inside_circle_quadrant(
    pixel_x: float,
    pixel_y: float,
    center_x: float,
    center_y: float,
    radius: float,
) -> bool:
    delta_x = pixel_x - center_x
    delta_y = pixel_y - center_y
    return delta_x * delta_x + delta_y * delta_y <= radius * radius


def png_chunk(chunk_type: bytes, data: bytes) -> bytes:
    checksum = zlib.crc32(chunk_type + data) & 0xFFFFFFFF
    return struct.pack(">I", len(data)) + chunk_type + data + struct.pack(">I", checksum)


def encoding_args() -> list[str]:
    return [
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-crf",
        "23",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-movflags",
        "+faststart",
    ]


def is_known_font_family(font_family: str) -> bool:
    if font_family in FONT_FILES:
        return FONT_FILES[font_family].exists()
    return resolve_custom_font_file(font_family) is not None


def resolve_font_file(font_family: str) -> Path | None:
    font_file = FONT_FILES.get(font_family)
    if font_file and font_file.exists():
        return font_file

    custom_font_file = resolve_custom_font_file(font_family)
    if custom_font_file:
        return custom_font_file

    default_font = FONT_FILES[DEFAULT_FONT_FAMILY]
    if default_font.exists():
        return default_font

    for candidate in FONT_FILES.values():
        if candidate.exists():
            return candidate
    return None


def resolve_custom_font_file(font_family: str) -> Path | None:
    if not font_family.startswith(CUSTOM_FONT_PREFIX):
        return None

    font_asset_id = font_family.removeprefix(CUSTOM_FONT_PREFIX)
    if not re.fullmatch(r"[0-9a-f]{32}", font_asset_id):
        return None

    for suffix in sorted(FONT_SUFFIXES):
        candidate = FONT_DIR / f"{font_asset_id}{suffix}"
        if candidate.exists():
            return candidate
    return None


def font_media_type(font_file: Path) -> str:
    if font_file.suffix.lower() == ".ttf":
        return "font/ttf"
    if font_file.suffix.lower() == ".otf":
        return "font/otf"
    if font_file.suffix.lower() == ".ttc":
        return "font/collection"
    return "application/octet-stream"


def parse_hex_color(color: str) -> tuple[int, int, int]:
    match = re.fullmatch(r"#?([0-9a-fA-F]{6})", color.strip())
    if not match:
        raise ValueError("Invalid hex color")

    hex_value = match.group(1)
    return (
        int(hex_value[0:2], 16),
        int(hex_value[2:4], 16),
        int(hex_value[4:6], 16),
    )


def normalize_drawtext_color(color: str) -> str:
    color = color.strip()
    if re.fullmatch(r"#[0-9a-fA-F]{6}", color):
        return "0x" + color[1:]
    if re.fullmatch(r"[0-9a-fA-F]{6}", color):
        return "0x" + color
    return "white"


def clamp_opacity(value: float) -> float:
    return max(0.0, min(1.0, float(value)))


def escape_filter_value(value: str) -> str:
    return value.replace("\\", "\\\\").replace(":", "\\:").replace("'", "\\'")


def format_job_response(job: dict[str, Any]) -> JobResponse:
    output_filename = job.get("output_filename")
    output_url = f"/media/outputs/{output_filename}" if output_filename else None
    download_url = f"/api/jobs/{job['job_id']}/download" if output_filename else None

    return JobResponse(
        job_id=job["job_id"],
        video_id=job["video_id"],
        status=job["status"],
        message=job.get("message"),
        output_url=output_url,
        download_url=download_url,
    )
