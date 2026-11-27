"""Week 7 speech and sound tools: Noise Removal, Speech to Text, Subtitles, Translate Subtitles, Text to Speech."""

import asyncio
import io
import re
import threading
import wave
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

import numpy as np

from app.files import ToolError

MODELS = Path(__file__).resolve().parent.parent / "models"
MAX_SECONDS = 15 * 60  # longer recordings would keep a small server busy for too long
# Requests run in worker threads; without this lock, two first requests at once would each load a model (Whisper is about 1 GB)
_loading = threading.Lock()

# ---------- Reading and writing sound ----------


def decode(data: bytes, rate: int) -> np.ndarray:
    """Any audio or video file to mono sound at the given rate, as numbers from -1 to 1 (PyAV ships its own ffmpeg)"""
    import av

    chunks = []
    total = 0
    try:
        with av.open(io.BytesIO(data), mode="r") as container:
            if not container.streams.audio:
                raise ToolError("There is no sound in this file.")
            resampler = av.AudioResampler(format="flt", layout="mono", rate=rate)
            for frame in container.decode(container.streams.audio[0]):
                for out in resampler.resample(frame):
                    chunk = out.to_ndarray().reshape(-1)
                    chunks.append(chunk)
                    total += chunk.size
                    # stop reading early instead of filling memory with a very long recording
                    if total / rate > MAX_SECONDS + 1:
                        raise ToolError(f"This recording is longer than {MAX_SECONDS // 60} minutes. Use Trim first.")
            for out in resampler.resample(None):
                chunks.append(out.to_ndarray().reshape(-1))
    except ToolError:
        raise
    except Exception as error:
        raise ToolError("This file has no sound Toolbox can read. Use an audio or video file.") from error
    samples = np.concatenate(chunks).astype(np.float32) if chunks else np.zeros(0, dtype=np.float32)
    if samples.size == 0:
        raise ToolError("There is no sound in this file.")
    if samples.size / rate > MAX_SECONDS:
        raise ToolError(f"This recording is {round(samples.size / rate / 60)} minutes long. Server tools take up to 15 minutes; use Trim first.")
    return samples


def wav_bytes(samples: np.ndarray, rate: int) -> bytes:
    pcm = (np.clip(samples, -1, 1) * 32767).astype(np.int16)
    out = io.BytesIO()
    with wave.open(out, "wb") as file:
        file.setnchannels(1)
        file.setsampwidth(2)
        file.setframerate(rate)
        file.writeframes(pcm.tobytes())
    return out.getvalue()


def mp3_bytes(samples: np.ndarray, rate: int) -> bytes:
    """MP3, much smaller than WAV; falls back to WAV if this build of PyAV has no MP3 encoder"""
    import av

    out = io.BytesIO()
    try:
        with av.open(out, "w", format="mp3") as container:
            stream = container.add_stream("libmp3lame", rate=rate, layout="mono")
            stream.bit_rate = 128_000
            frame = av.AudioFrame.from_ndarray(samples.astype(np.float32).reshape(1, -1), format="flt", layout="mono")
            frame.sample_rate = rate
            for packet in stream.encode(frame):
                container.mux(packet)
            for packet in stream.encode(None):
                container.mux(packet)
        return out.getvalue()
    except Exception:
        return b""


# ---------- Noise Removal ----------

STRENGTH = {"light": 0.6, "medium": 0.8, "strong": 0.95}


def remove_noise(data: bytes, strength: str) -> tuple[bytes, str]:
    import noisereduce

    if strength not in STRENGTH:
        raise ToolError("Choose light, medium or strong.")
    rate = 44100
    samples = decode(data, rate)
    # "stationary": the noise people mean here (fans, AC, hum, hiss) stays the same over time
    # a 46 ms window (2048 samples) tells voice from noise much better than the default 23 ms at this rate
    clean = noisereduce.reduce_noise(y=samples, sr=rate, prop_decrease=STRENGTH[strength], stationary=True, n_fft=2048, n_jobs=1)
    # Taking the noise out also makes the voice quieter; bring it back up to the original's loudest point
    peak = float(np.max(np.abs(clean))) or 1.0
    target = min(0.95, float(np.max(np.abs(samples))) or 0.95)
    clean = clean * (target / peak)
    mp3 = mp3_bytes(clean, rate)
    return (mp3, "audio/mpeg") if mp3 else (wav_bytes(clean, rate), "audio/wav")


# ---------- Speech to Text and Subtitles (Whisper) ----------

LANGUAGES = {"auto": None, "urdu": "ur", "english": "en"}


def whisper():
    """Whisper "small", loaded once and kept (int8 on the CPU needs about 1 GB)"""
    with _loading:
        return _whisper()


@lru_cache(maxsize=1)
def _whisper():
    from faster_whisper import WhisperModel

    folder = MODELS / "whisper-small"
    if not (folder / "model.bin").exists():
        raise ToolError("The speech model isn't set up on the server yet. Please try again later.", 503)
    return WhisperModel(str(folder), device="cpu", compute_type="int8", cpu_threads=4)


def speech_ready() -> bool:
    return (MODELS / "whisper-small" / "model.bin").exists()


@dataclass
class Segment:
    start: float
    end: float
    text: str


def transcribe(data: bytes, language: str) -> tuple[list[Segment], str]:
    if language not in LANGUAGES:
        raise ToolError("Choose a language, or let Toolbox find it.")
    samples = decode(data, 16000)
    model = whisper()
    segments, info = model.transcribe(samples, language=LANGUAGES[language], vad_filter=True, beam_size=5)
    # Spoken Urdu sounds like Hindi (and Punjabi), and "auto" often picks Hindi and writes Devanagari;
    # Toolbox is for Urdu, so read it again as Urdu (segments are only decoded when read)
    if LANGUAGES[language] is None and info.language in ("hi", "pa"):
        segments, info = model.transcribe(samples, language="ur", vad_filter=True, beam_size=5)
    result = [Segment(s.start, s.end, s.text.strip()) for s in segments if s.text.strip()]
    if not result:
        raise ToolError("No speech was heard in this recording.")
    return result, info.language


def clock(seconds: float, comma: bool = True) -> str:
    """75.5 -> 00:01:15,500 (SRT) or 01:15 (for reading)"""
    ms = round(seconds * 1000)
    h, rest = divmod(ms, 3_600_000)
    m, rest = divmod(rest, 60_000)
    s, ms = divmod(rest, 1000)
    return f"{h:02}:{m:02}:{s:02},{ms:03}" if comma else (f"{h}:{m:02}:{s:02}" if h else f"{m:02}:{s:02}")


def transcript_text(segments: list[Segment], times: bool) -> str:
    return "\n".join(f"[{clock(s.start, False)}] {s.text}" if times else s.text for s in segments)


def split_for_screen(segments: list[Segment], max_chars: int) -> list[Segment]:
    """Long sentences become several subtitles, each shown for its share of the time"""
    out = []
    for segment in segments:
        words, lines, line = segment.text.split(), [], ""
        for word in words:
            if line and len(line) + 1 + len(word) > max_chars:
                lines.append(line)
                line = word
            else:
                line = f"{line} {word}".strip()
        if line:
            lines.append(line)
        total = sum(len(text) for text in lines) or 1
        start = segment.start
        for text in lines:
            end = start + (segment.end - segment.start) * len(text) / total
            out.append(Segment(start, end, text))
            start = end
    return out


def srt(segments: list[Segment]) -> str:
    return "\n".join(f"{i}\n{clock(s.start)} --> {clock(s.end)}\n{s.text}\n" for i, s in enumerate(segments, start=1))


# ---------- Translate Subtitles (Argos models, run with CTranslate2) ----------

# VTT often leaves out the hours (00:05.120); SRT always has them (00:00:05,120)
TIME = r"(?:\d{1,2}:)?\d{1,2}:\d{2}[,.]\d{3}"
CUE = re.compile(rf"({TIME})\s*-->\s*({TIME})[^\n]*\n(.*?)(?=\n\s*\n|\Z)", re.S)


def srt_time(time: str) -> str:
    """VTT and loose SRT times (05.120, 0:00:05.120) to the strict SRT form, 00:00:05,120"""
    clock_part, ms = re.split(r"[,.]", time)
    parts = [int(n) for n in clock_part.split(":")]
    h, m, s = [0] * (3 - len(parts)) + parts
    return f"{h:02}:{m:02}:{s:02},{ms}"


def read_subtitles(data: bytes) -> list[tuple[str, str, str]]:
    """SRT or VTT to (start, end, text); times are kept, written the strict SRT way"""
    try:
        text = data.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = data.decode("cp1252", errors="replace")
    text = text.replace("\r\n", "\n")
    cues = [(srt_time(a), srt_time(b), " ".join(body.split("\n")).strip()) for a, b, body in CUE.findall(text)]
    if not cues:
        raise ToolError("No subtitles were found in this file. Use an SRT or VTT subtitle file.")
    return cues


def source_language(texts: list[str]) -> str:
    sample = " ".join(texts)[:2000]
    arabic_script = len(re.findall(r"[؀-ۿ]", sample))
    if arabic_script < len(sample) * 0.3:
        return "en"
    # letters only Urdu uses (ٹ ڈ ڑ ں ے ہ ک گ ی) tell Urdu from Arabic
    return "ur" if re.search(r"[ٹڈڑںےہکگی]", sample) else "ar"


def _translator(pair: str):
    with _loading:
        return _load_translator(pair)


@lru_cache(maxsize=4)
def _load_translator(pair: str):
    import ctranslate2
    import sentencepiece

    folder = MODELS / "argos" / pair
    if not (folder / "model").exists():
        raise ToolError("The translation model isn't set up on the server yet. Please try again later.", 503)
    return ctranslate2.Translator(str(folder / "model"), device="cpu", compute_type="int8"), sentencepiece.SentencePieceProcessor(model_file=str(folder / "sentencepiece.model"))


def _translate(texts: list[str], pair: str) -> list[str]:
    translator, sp = _translator(pair)
    tokens = [sp.encode(text, out_type=str) for text in texts]
    results = translator.translate_batch(tokens, beam_size=2, max_batch_size=32)
    return [sp.decode(result.hypotheses[0]).replace("▁", " ").strip() for result in results]


def translate_texts(texts: list[str], source: str, target: str) -> list[str]:
    if source == target:
        raise ToolError("These subtitles are already in that language. Choose another one.")
    # there are models to and from English; other pairs go through English
    if source != "en" and target != "en":
        return _translate(_translate(texts, f"{source}_en"), f"en_{target}")
    return _translate(texts, f"{source}_{target}")


def translation_ready() -> bool:
    return all((MODELS / "argos" / pair / "model").exists() for pair in ("en_ur", "ur_en"))


# ---------- Text to Speech (Microsoft's neural voices through edge-tts; needs the internet) ----------

VOICES = {
    "ur-female": "ur-PK-UzmaNeural",
    "ur-male": "ur-PK-AsadNeural",
    "en-female": "en-GB-SoniaNeural",
    "en-male": "en-GB-RyanNeural",
}
MAX_CHARACTERS = 5000


def speak(text: str, voice: str, speed: float) -> bytes:
    import edge_tts

    text = text.strip()
    if not text:
        raise ToolError("Type or paste some text first.")
    if len(text) > MAX_CHARACTERS:
        raise ToolError(f"That is {len(text)} characters. Text to Speech reads up to {MAX_CHARACTERS} at a time.")
    if voice not in VOICES or not 0.5 <= speed <= 1.5:
        raise ToolError("Choose a voice and a speed between 0.5x and 1.5x.")
    rate = f"{round((speed - 1) * 100):+d}%"

    async def run() -> bytes:
        audio = bytearray()
        async for chunk in edge_tts.Communicate(text, VOICES[voice], rate=rate).stream():
            if chunk["type"] == "audio":
                audio.extend(chunk["data"])
        return bytes(audio)

    try:
        # a slow connection gives up after a minute instead of keeping the person waiting
        audio = asyncio.run(asyncio.wait_for(run(), timeout=60))
    except Exception as error:
        raise ToolError("The voice service couldn't be reached. Please try again in a minute.", 503) from error
    if not audio:
        raise ToolError("No voice came back for this text. Try a shorter or simpler text.", 503)
    return audio

