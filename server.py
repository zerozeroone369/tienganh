"""
LexiGram 6000 — Local static server + Microsoft Azure Neural TTS (/api/tts)
                + Audio-driven Video ASR (yt-dlp + faster-whisper / Google STT: EN/ZH/KO/JA)
                + Real-time 5-language translation (/api/translate5: VI/EN/ZH/KO/JA)
"""
import asyncio
import base64
import hashlib
import http.server
import json
import os
import re
import shutil
import socketserver
import subprocess
import threading
import time
import urllib.parse
import urllib.request
import urllib.error
import uuid
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
CACHE_DIR = Path(BASE_DIR) / ".tts_cache"
ASR_DIR = Path(BASE_DIR) / ".asr_cache"
CACHE_DIR.mkdir(exist_ok=True)
ASR_DIR.mkdir(exist_ok=True)
PORT = 8000
HAS_FFMPEG = shutil.which("ffmpeg") is not None


def load_local_env():
    env_path = Path(BASE_DIR) / ".env"
    if not env_path.exists():
        return
    try:
        for raw in env_path.read_text(encoding="utf-8").splitlines():
            line = raw.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))
    except Exception:
        pass


load_local_env()
GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "").strip()
GEMINI_MODEL = os.environ.get("GEMINI_MODEL", "gemini-3.5-flash-lite").strip()

try:
    import edge_tts
    HAS_EDGE_TTS = True
except Exception:
    HAS_EDGE_TTS = False

try:
    import yt_dlp
    HAS_YTDLP = True
except Exception:
    HAS_YTDLP = False

try:
    import speech_recognition as sr
    HAS_SR = True
except Exception:
    HAS_SR = False

try:
    import numpy as np
    from faster_whisper import WhisperModel
    HAS_WHISPER = True
except Exception:
    np = None
    HAS_WHISPER = False

try:
    import argostranslate.translate as argos_translate
    import argostranslate.package as argos_package
    import ctranslate2
    HAS_ARGOS = True
except Exception:
    argos_translate = None
    argos_package = None
    ctranslate2 = None
    HAS_ARGOS = False

LOCAL_VI_TRANSLATOR = None
LOCAL_VI_PACKAGE = None


def translate_local_vi(text: str, source_lang: str) -> str:
    if not HAS_ARGOS or source_lang != "en":
        return ""
    results = translate_local_vi_batch([text])
    return results[0] if results else ""


def translate_local_vi_batch(texts: list[str]) -> list[str]:
    if not HAS_ARGOS:
        return ["" for _ in texts]
    global LOCAL_VI_TRANSLATOR, LOCAL_VI_PACKAGE
    with LOCAL_VI_LOCK:
        try:
            if LOCAL_VI_TRANSLATOR is None:
                packages = argos_package.get_installed_packages()
                LOCAL_VI_PACKAGE = next(
                    (p for p in packages if p.from_code == "en" and p.to_code == "vi"),
                    None,
                )
                if LOCAL_VI_PACKAGE is None:
                    return ["" for _ in texts]
                LOCAL_VI_TRANSLATOR = ctranslate2.Translator(
                    str(LOCAL_VI_PACKAGE.package_path / "model"),
                    device="cpu",
                    inter_threads=1,
                    intra_threads=2,
                    compute_type="int8",
                )
            tokenized = [LOCAL_VI_PACKAGE.tokenizer.encode(text) for text in texts]
            translated = LOCAL_VI_TRANSLATOR.translate_batch(
                tokenized,
                replace_unknowns=True,
                max_batch_size=128,
                batch_type="tokens",
                beam_size=1,
                num_hypotheses=1,
                length_penalty=0.2,
                return_scores=True,
            )
            return [
                re.sub(r"\s+", " ", LOCAL_VI_PACKAGE.tokenizer.decode(item.hypotheses[0])).strip()
                for item in translated
            ]
        except Exception:
            return ["" for _ in texts]


def decode_audio_ffmpeg(audio_path: Path, sr_hz: int = 16000):
    """Giải mã âm thanh bằng ffmpeg thành mảng float32 mono 16kHz (tránh lỗi PyAV metadata_errors)."""
    raw = subprocess.check_output(
        [
            "ffmpeg", "-v", "error", "-i", str(audio_path),
            "-vn", "-ac", "1", "-ar", str(sr_hz),
            "-f", "f32le", "pipe:1",
        ],
        stderr=subprocess.DEVNULL,
        timeout=90,
    )
    return np.frombuffer(raw, dtype=np.float32).copy()

VOICES = {
    "vi": "vi-VN-HoaiMyNeural",
    "vi-nu": "vi-VN-HoaiMyNeural",
    "vi-VN-HoaiMyNeural": "vi-VN-HoaiMyNeural",
    "zh": "zh-CN-XiaoxiaoNeural",
    "zh-CN": "zh-CN-XiaoxiaoNeural",
    "zh-HK": "zh-HK-HiuMaanNeural",
    "en": "en-US-JennyNeural",
    "en-US": "en-US-JennyNeural",
    "en-GB": "en-GB-SoniaNeural",
}

VI_DIACRITICS = re.compile(
    r"[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]",
    re.I,
)
CJK_RE = re.compile(r"[\u4e00-\u9fff\u3400-\u4dbf]")
KANA_RE = re.compile(r"[\u3040-\u30ff]")
HANGUL_RE = re.compile(r"[\uac00-\ud7af\u1100-\u11ff]")

ENGLISH_HINT_WORDS = {
    "hello", "hi", "bye", "thank", "thanks", "you", "pronunciation", "practice", "today",
    "english", "chinese", "korean", "japanese", "video", "audio", "flashcard", "grammar",
    "quiz", "movie", "music", "word", "sentence", "speaking", "listening", "reading",
    "writing", "okay", "ok", "yes", "no", "sorry", "please", "welcome", "good", "morning",
    "night", "love", "water",
}
VI_PLAIN_WORDS = {
    "trong", "nhung", "chung", "khong", "thanh", "nghe", "ngay", "xanh", "sinh", "minh",
    "linh", "kinh", "tinh", "binh", "ninh", "trung", "hoang", "quang", "phong", "thang",
    "duong", "chinh", "truoc", "khang", "thinh", "huong", "thuong", "chuong", "phuong",
}

TARGET_LANGS = {
    "vi": "vi",
    "en": "en",
    "zh": "zh-CN",
    "ko": "ko",
    "ja": "ja",
}

TR_CACHE: dict[str, dict] = {}
TR_LOCK = threading.Lock()
LOCAL_VI_LOCK = threading.Lock()
ASR_JOBS: dict[str, dict] = {}
ASR_LOCK = threading.Lock()
GEMINI_JOBS: dict[str, dict] = {}
GEMINI_LOCK = threading.Lock()


def detect_script_lang(text: str) -> str:
    if HANGUL_RE.search(text):
        return "ko"
    if KANA_RE.search(text):
        return "ja"
    if CJK_RE.search(text):
        return "zh"
    if VI_DIACRITICS.search(text):
        return "vi"
    return "en"


def gtx_translate(text: str, sl: str, tl: str) -> str:
    clean = str(text or "").strip()
    if not clean:
        return ""
    if sl == tl or (sl == "zh" and tl == "zh-CN"):
        return clean
    q = urllib.parse.quote(clean)
    url = f"https://translate.googleapis.com/translate_a/single?client=gtx&sl={sl}&tl={tl}&dt=t&q={q}"
    for attempt in range(2):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
            with urllib.request.urlopen(req, timeout=3) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            out = "".join(seg[0] for seg in data[0] if seg and seg[0]).strip()
            if out:
                return out
        except urllib.error.HTTPError as exc:
            if exc.code == 429:
                break
            return ""
        except Exception:
            pass
        time.sleep(0.2 * (attempt + 1))

    # Google Translate may be temporarily blocked/rate-limited. Keep the
    # pipeline alive with MyMemory as a server-side fallback.
    try:
        lang_map = {"zh-CN": "zh-CN", "zh": "zh", "ko": "ko", "ja": "ja", "vi": "vi", "en": "en"}
        src = lang_map.get(sl.lower(), sl)
        dst = lang_map.get(tl.lower(), tl)
        if dst.startswith("zh"):
            dst = "zh-CN"
        if src.startswith("zh"):
            src = "zh-CN"
        params = urllib.parse.urlencode({
            "q": clean,
            "langpair": f"{src}|{dst}",
        })
        req = urllib.request.Request(
            f"https://api.mymemory.translated.net/get?{params}",
            headers={"User-Agent": "Mozilla/5.0"},
        )
        with urllib.request.urlopen(req, timeout=3) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        out = str((data.get("responseData") or {}).get("translatedText") or "").strip()
        if out:
            return out
    except Exception:
        pass
    return ""


def translate_five(text: str, src_hint: str = "auto") -> dict:
    clean = re.sub(r"\s+", " ", str(text or "")).strip()
    if not clean:
        return {"src": "en", "vi": "", "en": "", "zh": "", "ko": "", "ja": ""}

    sh = (src_hint or "auto").lower()
    if sh.startswith("zh"):
        sl_key, sl_gtx = "zh", "zh-CN"
    elif sh.startswith("ko"):
        sl_key, sl_gtx = "ko", "ko"
    elif sh.startswith("ja"):
        sl_key, sl_gtx = "ja", "ja"
    elif sh.startswith("vi"):
        sl_key, sl_gtx = "vi", "vi"
    elif sh.startswith("en"):
        sl_key, sl_gtx = "en", "en"
    else:
        sl_key = detect_script_lang(clean)
        sl_gtx = "zh-CN" if sl_key == "zh" else sl_key

    cache_key = f"{sl_key}|{clean}"
    with TR_LOCK:
        if cache_key in TR_CACHE:
            return TR_CACHE[cache_key]

    result = {"src": sl_key, "vi": "", "en": "", "zh": "", "ko": "", "ja": ""}
    result[sl_key] = clean

    # Prefer the installed offline English->Vietnamese Argos model. This
    # avoids public 429/rate-limit failures for the main EN->VI video path.
    if sl_key == "en" and not result["vi"]:
        local_vi = translate_local_vi(clean, "en")
        if local_vi:
            result["vi"] = local_vi

    todo = [(k, gtx_code) for k, gtx_code in TARGET_LANGS.items() if k != sl_key and not (k == "vi" and result["vi"])]
    with ThreadPoolExecutor(max_workers=4) as ex:
        futs = {ex.submit(gtx_translate, clean, sl_gtx, gtx_code): k for k, gtx_code in todo}
        for fut, k in futs.items():
            try:
                result[k] = fut.result() or ""
            except Exception:
                result[k] = ""

    # Never leave an on-screen language blank if a public translation service
    # is blocked/rate-limited. Keep the source text visible rather than
    # dropping the whole cue.
    for k in ("vi", "en", "zh", "ko", "ja"):
        if not str(result.get(k) or "").strip():
            result[k] = clean

    with TR_LOCK:
        if len(TR_CACHE) > 3000:
            TR_CACHE.clear()
        TR_CACHE[cache_key] = result
    return result


def get_audio_duration(path: Path) -> float:
    try:
        out = subprocess.check_output(
            [
                "ffprobe", "-v", "error", "-show_entries", "format=duration",
                "-of", "default=noprint_wrappers=1:nokey=1", str(path),
            ],
            stderr=subprocess.DEVNULL,
            timeout=10,
        ).decode("utf-8").strip()
        return max(0.0, float(out))
    except Exception:
        return 0.0


def find_cached_audio(vid: str) -> Path | None:
    for ext in ("m4a", "webm", "opus", "mp3", "mp4"):
        p = ASR_DIR / f"{vid}.{ext}"
        if p.exists() and p.stat().st_size > 10000:
            return p
    return None


def parse_vtt_cues(vtt_path: Path) -> list[dict]:
    lines = vtt_path.read_text(encoding="utf-8", errors="ignore").splitlines()
    cues = []
    i = 0
    time_re = re.compile(r"^(\d\d:\d\d:\d\d[\.,]\d\d\d|\d\d:\d\d[\.,]\d\d\d)\s-->\s(\d\d:\d\d:\d\d[\.,]\d\d\d|\d\d:\d\d[\.,]\d\d\d)")

    def secs(t: str) -> float:
        t = t.replace(",", ".")
        parts = t.split(":")
        if len(parts) == 3:
            return float(parts[0]) * 3600 + float(parts[1]) * 60 + float(parts[2])
        return float(parts[0]) * 60 + float(parts[1])

    while i < len(lines):
        m = time_re.match(lines[i].strip())
        if not m:
            i += 1
            continue
        i += 1
        text_lines = []
        while i < len(lines) and lines[i].strip():
            text_lines.append(re.sub(r"<[^>]+>", "", lines[i]).strip())
            i += 1
        text = re.sub(r"\s+", " ", " ".join(text_lines)).strip()
        if text:
            cues.append({"start": round(secs(m.group(1)), 3), "end": round(secs(m.group(2)), 3), "text": text})
    return cues


def download_yt_audio(vid: str) -> Path:
    cached = find_cached_audio(vid)
    if cached:
        return cached
    out_tmpl = str(ASR_DIR / f"{vid}.%(ext)s")
    url = f"https://www.youtube.com/watch?v={vid}"
    last_error = None
    for attempt in range(3):
        ydl_opts = {
            "format": "bestaudio[ext=m4a]/bestaudio[ext=webm]/bestaudio/best",
            "outtmpl": out_tmpl,
            "quiet": True,
            "no_warnings": True,
            "noplaylist": True,
            "retries": 3,
            "fragment_retries": 3,
            "socket_timeout": 30,
            "overwrites": False,
            "http_headers": {
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36",
                "Accept-Language": "en-US,en;q=0.9",
            },
        }
        if attempt == 1:
            ydl_opts["extractor_args"] = {"youtube": {"player_client": ["android"]}}
        elif attempt == 2:
            ydl_opts["extractor_args"] = {"youtube": {"player_client": ["web"]}}
        try:
            with yt_dlp.YoutubeDL(ydl_opts) as ydl:
                ydl.download([url])
            found = find_cached_audio(vid)
            if found:
                return found
        except Exception as e:
            last_error = e
        time.sleep(1.0 + attempt)
    found = find_cached_audio(vid)
    if found:
        return found
    raise RuntimeError(f"Không tải được âm thanh video (403/định dạng): {last_error}")


def slice_wav_chunk(audio_path: Path, start_s: float, dur_s: float, out_wav: Path) -> bool:
    cmd = [
        "ffmpeg", "-y", "-ss", f"{start_s:.2f}", "-t", f"{dur_s:.2f}",
        "-i", str(audio_path), "-vn", "-ac", "1", "-ar", "16000",
        "-f", "wav", str(out_wav),
    ]
    r = subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=25)
    return r.returncode == 0 and out_wav.exists() and out_wav.stat().st_size > 2000


def recognize_chunk_text(wav_path: Path, lang_code: str, recognizer) -> str:
    try:
        with sr.AudioFile(str(wav_path)) as source:
            audio = recognizer.record(source)
        return (recognizer.recognize_google(audio, language=lang_code) or "").strip()
    except sr.UnknownValueError:
        return ""
    except Exception:
        return ""


def probe_auto_lang(wav_path: Path, title_hint: str, recognizer) -> tuple[str, str]:
    candidates = ["en-US", "zh-CN", "ko-KR", "ja-JP"]
    t = title_hint or ""
    if HANGUL_RE.search(t):
        candidates = ["ko-KR", "en-US", "ja-JP", "zh-CN"]
    elif KANA_RE.search(t):
        candidates = ["ja-JP", "en-US", "ko-KR", "zh-CN"]
    elif CJK_RE.search(t):
        candidates = ["zh-CN", "ja-JP", "ko-KR", "en-US"]

    with sr.AudioFile(str(wav_path)) as source:
        audio = recognizer.record(source)

    best_lang = candidates[0]
    best_text = ""
    best_score = -1.0
    for code in candidates:
        try:
            res = recognizer.recognize_google(audio, language=code, show_all=True)
            if isinstance(res, dict) and res.get("alternative"):
                alt0 = res["alternative"][0]
                txt = (alt0.get("transcript") or "").strip()
                conf = float(alt0.get("confidence") or 0.5)
                if txt and conf > best_score:
                    bonus = 0.0
                    if code == "ko-KR" and HANGUL_RE.search(txt):
                        bonus = 0.15
                    elif code == "ja-JP" and (KANA_RE.search(txt) or CJK_RE.search(txt)):
                        bonus = 0.12
                    elif code == "zh-CN" and CJK_RE.search(txt):
                        bonus = 0.12
                    if conf + bonus > best_score:
                        best_score = conf + bonus
                        best_lang = code
                        best_text = txt
        except Exception:
            continue
    return best_lang, best_text


def run_asr_job_google(job_id: str, vid: str, lang_pref: str, start_offset: float, title_hint: str):
    def get_job():
        with ASR_LOCK:
            return ASR_JOBS.get(job_id)

    try:
        j = get_job()
        if not j or j["cancelled"]:
            return
        j["status"] = "downloading"
        audio_path = download_yt_audio(vid)

        j = get_job()
        if not j or j["cancelled"]:
            return

        duration = get_audio_duration(audio_path)
        chunk_len = 8.0
        max_chunks = 75
        start_s = max(0.0, float(start_offset or 0.0))
        if duration > 0:
            total_chunks = min(max_chunks, max(1, int((duration - start_s + chunk_len - 0.1) // chunk_len)))
        else:
            total_chunks = 30

        j["duration"] = round(duration, 1)
        j["total"] = total_chunks
        j["status"] = "transcribing"

        recognizer = sr.Recognizer()
        active_lang = lang_pref if lang_pref in ("en-US", "zh-CN", "ko-KR", "ja-JP", "vi-VN") else "auto"
        j["lang"] = active_lang

        for idx in range(total_chunks):
            j = get_job()
            if not j or j["cancelled"]:
                return

            t0 = start_s + idx * chunk_len
            if duration > 0 and t0 >= duration:
                break
            dur = min(chunk_len, duration - t0) if duration > 0 else chunk_len
            if dur < 0.8:
                break

            tmp_wav = ASR_DIR / f"_c_{job_id}_{idx}.wav"
            try:
                ok = slice_wav_chunk(audio_path, t0, dur, tmp_wav)
                if not ok:
                    continue

                if active_lang == "auto":
                    detected_lang, text = probe_auto_lang(tmp_wav, title_hint, recognizer)
                    if text:
                        active_lang = detected_lang
                        j["lang"] = active_lang
                else:
                    text = recognize_chunk_text(tmp_wav, active_lang, recognizer)

                j["progress"] = idx + 1
                if not text:
                    continue

                tr5 = translate_five(text, active_lang if active_lang != "auto" else "auto")
                cue = {
                    "start": round(t0, 2),
                    "end": round(t0 + dur, 2),
                    "src": tr5["src"],
                    "vi": tr5["vi"],
                    "en": tr5["en"],
                    "zh": tr5["zh"],
                    "ko": tr5["ko"],
                    "ja": tr5["ja"],
                }
                with ASR_LOCK:
                    if job_id in ASR_JOBS and not ASR_JOBS[job_id]["cancelled"]:
                        ASR_JOBS[job_id]["cues"].append(cue)
            finally:
                tmp_wav.unlink(missing_ok=True)

        with ASR_LOCK:
            if job_id in ASR_JOBS and not ASR_JOBS[job_id]["cancelled"]:
                ASR_JOBS[job_id]["status"] = "done"
    except Exception as e:
        with ASR_LOCK:
            if job_id in ASR_JOBS:
                ASR_JOBS[job_id]["status"] = "error"
                ASR_JOBS[job_id]["error"] = str(e)


# =====================================================================
#  WHISPER ENGINE (faster-whisper) — nhận diện giọng nói / lời bài hát
#  EN / ZH / KO / JA (+VI) trực tiếp từ âm thanh, rồi dịch sang Việt
# =====================================================================
WHISPER_MODELS = {
    "fast": "small",
    "balanced": "medium",
    "best": "large-v3-turbo",
}
SUPPORTED_SRC = ("en", "zh", "ko", "ja", "vi")
WH_LOCK = threading.Lock()
WH_STATE = {"name": None, "model": None, "device": None}
MAX_AUDIO_MIN = int(os.environ.get("LEXI_MAX_MINUTES", "0"))


def _has_cuda() -> bool:
    try:
        import ctranslate2
        return ctranslate2.get_cuda_device_count() > 0
    except Exception:
        return False


def default_quality() -> str:
    env = os.environ.get("LEXI_WHISPER_MODEL", "").strip()
    if env:
        return env
    return "best" if _has_cuda() else "fast"


def get_whisper(quality: str):
    name = WHISPER_MODELS.get(quality, quality)
    if WH_STATE["model"] is not None and WH_STATE["name"] == name:
        return WH_STATE["model"]
    WH_STATE["model"] = None
    cuda = _has_cuda()
    device = "cuda" if cuda else "cpu"
    compute = "float16" if cuda else "int8"
    threads = max(2, (os.cpu_count() or 4) - 1)
    model = WhisperModel(name, device=device, compute_type=compute, cpu_threads=threads)
    WH_STATE.update({"name": name, "model": model, "device": device})
    return model


def to_src_key(code: str) -> str:
    c = (code or "").lower()
    for k in SUPPORTED_SRC:
        if c.startswith(k):
            return k
    return ""


def detect_lang_multi(model, audio, title_hint: str) -> str:
    sr_hz = 16000
    total = len(audio) / sr_hz
    starts = [0.0] if total < 60 else [total * 0.15, total * 0.40, total * 0.65]
    score = {k: 0.0 for k in SUPPORTED_SRC}
    for st in starts:
        seg = audio[int(st * sr_hz): int((st + 30) * sr_hz)]
        if len(seg) < sr_hz * 3:
            continue
        try:
            _, _, probs = model.detect_language(audio=seg)
            for code, pr in probs:
                if code in score:
                    score[code] += float(pr)
        except Exception:
            continue
    t = title_hint or ""
    if HANGUL_RE.search(t):
        score["ko"] += 0.25
    elif KANA_RE.search(t):
        score["ja"] += 0.25
    elif CJK_RE.search(t):
        score["zh"] += 0.15
    best = max(score, key=score.get)
    return best if score[best] > 0 else "en"


HALLUCINATIONS = (
    "thanks for watching", "thank you for watching", "subscribe", "please subscribe",
    "字幕", "请不吝点赞", "ご視聴ありがとうございました", "시청해 주셔서 감사합니다",
    "구독과 좋아요", "amara.org", "mbc 뉴스",
)


def seg_is_noise(seg) -> bool:
    text = (seg.text or "").strip()
    if not text or len(text) < 2:
        return True
    low = text.lower()
    if any(h in low for h in HALLUCINATIONS):
        return True
    if getattr(seg, "no_speech_prob", 0) > 0.85 and getattr(seg, "avg_logprob", 0) < -0.8:
        return True
    if getattr(seg, "avg_logprob", 0) < -1.6:
        return True
    if getattr(seg, "compression_ratio", 0) > 2.8:
        return True
    return False


def build_cue(text: str, t0: float, t1: float, src_key: str) -> dict:
    tr5 = translate_five(text, src_key)
    return {
        "start": round(t0, 2), "end": round(max(t1, t0 + 0.8), 2), "src": tr5["src"],
        "vi": tr5["vi"], "en": tr5["en"], "zh": tr5["zh"], "ko": tr5["ko"], "ja": tr5["ja"],
    }


def cue_cache_path(vid: str, lang: str, quality: str) -> Path:
    return ASR_DIR / f"{vid}.{lang}.{WHISPER_MODELS.get(quality, quality)}.cues.json"


def gemini_generate_transcript(audio_path: Path, model: str = GEMINI_MODEL) -> list[dict]:
    if not GEMINI_API_KEY:
        raise RuntimeError("Chưa cấu hình GEMINI_API_KEY")
    mp3_path = ASR_DIR / f"_gemini_{uuid.uuid4().hex}.mp3"
    subprocess.run(
        ["ffmpeg", "-y", "-i", str(audio_path), "-vn", "-ac", "1", "-b:a", "64k", "-ar", "16000", str(mp3_path)],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=120, check=True,
    )
    data = mp3_path.read_bytes()
    mp3_path.unlink(missing_ok=True)
    if len(data) > 18_000_000:
        raise RuntimeError("Đoạn âm thanh quá lớn cho inline Gemini; dùng đoạn ngắn hơn")

    prompt = (
        "Transcribe the spoken audio. Return ONLY strict JSON: "
        '[{"start":0.0,"end":1.0,"text":"..." }]. '
        "Use seconds relative to this audio chunk. Preserve spoken words, song lyrics and language. "
        "Do not translate in this response."
    )
    payload = {
        "contents": [{
            "parts": [
                {"text": prompt},
                {"inline_data": {"mime_type": "audio/mpeg", "data": base64.b64encode(data).decode("ascii")}},
            ]
        }],
        "generationConfig": {"temperature": 0.1, "responseMimeType": "application/json"},
    }
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={GEMINI_API_KEY}"
    req = urllib.request.Request(url, data=json.dumps(payload).encode("utf-8"), headers={"Content-Type": "application/json"}, method="POST")
    with urllib.request.urlopen(req, timeout=180) as resp:
        result = json.loads(resp.read().decode("utf-8"))
    text = ""
    for cand in result.get("candidates", []):
        for part in cand.get("content", {}).get("parts", []):
            if "text" in part:
                text += part["text"]
    text = text.strip()
    match = re.search(r"\[[\s\S]*\]", text)
    if match:
        text = match.group(0)
    parsed = json.loads(text)
    out = []
    for cue in parsed if isinstance(parsed, list) else []:
        try:
            start = max(0.0, float(cue["start"]))
            end = max(start + 0.2, float(cue["end"]))
            spoken = re.sub(r"\s+", " ", str(cue.get("text") or "")).strip()
            if spoken:
                out.append({"start": start, "end": end, "text": spoken})
        except Exception:
            continue
    return out


def run_gemini_job(job_id: str, vid: str):
    try:
        with GEMINI_LOCK:
            job = GEMINI_JOBS.get(job_id)
        if not job:
            return
        GEMINI_JOBS[job_id]["status"] = "downloading"
        audio_path = download_yt_audio(vid)
        GEMINI_JOBS[job_id]["status"] = "transcribing"
        duration = get_audio_duration(audio_path)
        chunk_s = 420.0
        cues = []
        offset = 0.0
        chunk_idx = 0
        while offset < max(duration, chunk_s):
            if GEMINI_JOBS[job_id].get("cancelled"):
                return
            chunk = ASR_DIR / f"_gemini_{job_id}_{chunk_idx}.audio"
            dur = min(chunk_s, duration - offset) if duration > 0 else chunk_s
            ok = slice_wav_chunk(audio_path, offset, dur, chunk.with_suffix(".wav"))
            if ok:
                try:
                    chunk_cues = gemini_generate_transcript(chunk.with_suffix(".wav"))
                    for cue in chunk_cues:
                        tr = translate_five(cue["text"], "auto")
                        cues.append({
                            "start": round(offset + cue["start"], 2),
                            "end": round(offset + cue["end"], 2),
                            "text": cue["text"],
                            "src": tr.get("src") or "en",
                            "vi": tr.get("vi") or cue["text"],
                            "en": tr.get("en") or cue["text"],
                            "zh": tr.get("zh") or cue["text"],
                            "ko": tr.get("ko") or cue["text"],
                            "ja": tr.get("ja") or cue["text"],
                        })
                finally:
                    chunk.with_suffix(".wav").unlink(missing_ok=True)
            chunk_idx += 1
            offset += dur
            GEMINI_JOBS[job_id]["pct"] = min(99, int(offset / max(duration, 1) * 100))
            if duration <= 0:
                break
        GEMINI_JOBS[job_id]["cues"] = cues
        GEMINI_JOBS[job_id]["status"] = "done"
        GEMINI_JOBS[job_id]["pct"] = 100
    except Exception as e:
        GEMINI_JOBS[job_id]["status"] = "error"
        GEMINI_JOBS[job_id]["error"] = str(e)


def run_asr_job(job_id: str, vid: str, lang_pref: str, start_offset: float, title_hint: str, quality: str = "fast"):
    if not HAS_WHISPER:
        return run_asr_job_google(job_id, vid, lang_pref, start_offset, title_hint)

    def get_job():
        with ASR_LOCK:
            return ASR_JOBS.get(job_id)

    def alive():
        j = get_job()
        return bool(j and not j["cancelled"])

    def setj(**kw):
        with ASR_LOCK:
            if job_id in ASR_JOBS:
                ASR_JOBS[job_id].update(kw)

    def push(cue):
        with ASR_LOCK:
            if job_id in ASR_JOBS and not ASR_JOBS[job_id]["cancelled"]:
                ASR_JOBS[job_id]["cues"].append(cue)

    try:
        if not alive():
            return
        forced = to_src_key(lang_pref) if lang_pref != "auto" else ""
        cache_f = cue_cache_path(vid, forced or "auto", quality)
        if start_offset <= 0 and cache_f.exists():
            try:
                data = json.loads(cache_f.read_text(encoding="utf-8"))
                setj(lang=data.get("lang", lang_pref), engine="whisper-cache", model=WHISPER_MODELS.get(quality, quality))
                for c in data["cues"]:
                    push(c)
                setj(status="done", pct=100, progress=len(data["cues"]), total=len(data["cues"]))
                return
            except Exception:
                pass

        setj(status="downloading", engine="whisper", model=WHISPER_MODELS.get(quality, quality))
        audio_path = download_yt_audio(vid)
        if not alive():
            return

        setj(status="loading_model")
        with WH_LOCK:
            if not alive():
                return
            model = get_whisper(quality)
            setj(device=WH_STATE["device"], model=WH_STATE["name"])
            audio = decode_audio_ffmpeg(audio_path, sr_hz=16000)
            hz = 16000
            off = max(0.0, float(start_offset or 0.0))
            if MAX_AUDIO_MIN > 0:
                end_cap = off + MAX_AUDIO_MIN * 60
                audio = audio[int(off * hz): int(end_cap * hz)]
            else:
                audio = audio[int(off * hz):]
            seg_total = len(audio) / hz
            if seg_total < 1.0:
                setj(status="done", pct=100)
                return
            setj(duration=round(off + seg_total, 1), status="detecting")

            lang = forced or detect_lang_multi(model, audio, title_hint)
            setj(lang=lang)
            setj(status="transcribing", total=100)

            def run_pass(use_vad: bool) -> int:
                kwargs = dict(
                    language=lang, task="transcribe", beam_size=5, temperature=(0.0, 0.2, 0.4),
                    condition_on_previous_text=False, no_speech_threshold=0.6,
                    compression_ratio_threshold=2.4, word_timestamps=False,
                    vad_filter=use_vad,
                )
                if use_vad:
                    kwargs["vad_parameters"] = dict(threshold=0.3, min_silence_duration_ms=600, speech_pad_ms=300)
                segments, _info = model.transcribe(audio, **kwargs)
                n = 0
                last_text = ""
                rep = 0
                for seg in segments:
                    if not alive():
                        return n
                    setj(pct=min(99, int(seg.end / max(seg_total, 1) * 100)), progress=n)
                    if seg_is_noise(seg):
                        continue
                    text = re.sub(r"\s+", " ", seg.text).strip()
                    rep = rep + 1 if text == last_text else 0
                    if rep >= 2:
                        continue
                    last_text = text
                    push(build_cue(text, off + seg.start, off + seg.end, lang))
                    n += 1
                return n

            n = run_pass(True)
            if n == 0 and alive():
                n = run_pass(False)

        if not alive():
            return
        j = get_job()
        if j and off <= 0 and j["cues"]:
            try:
                cache_f.write_text(json.dumps({"lang": lang, "cues": j["cues"]}, ensure_ascii=False), encoding="utf-8")
            except Exception:
                pass
        setj(status="done", pct=100, progress=n, total=n)
    except Exception as e:
        setj(status="error", error=str(e))


def split_segments(text: str) -> list[tuple[str, str]]:
    cjk_chunk_re = re.compile(r"([\u4e00-\u9fff\u3400-\u4dbf，。！？；：、（）“”‘’《》【】]+)")
    raw_parts = cjk_chunk_re.split(text)
    segments: list[tuple[str, str]] = []

    def push(lang: str, chunk: str):
        c = chunk.strip()
        if not c:
            return
        if segments and segments[-1][0] == lang:
            segments[-1] = (lang, f"{segments[-1][1]} {c}")
        else:
            segments.append((lang, c))

    for part in raw_parts:
        s = part.strip()
        if not s:
            continue
        if CJK_RE.search(s):
            push("zh", s)
            continue
        for w in s.split():
            clean_w = re.sub(r"^[^A-Za-zÀ-ỹ]+|[^A-Za-zÀ-ỹ]+$", "", w).lower()
            is_vi = bool(VI_DIACRITICS.search(w)) or (clean_w in VI_PLAIN_WORDS)
            is_ascii_word = bool(re.fullmatch(r"[A-Za-z][A-Za-z0-9\-']*", clean_w))
            if not is_vi and is_ascii_word and (clean_w in ENGLISH_HINT_WORDS or len(clean_w) >= 5):
                push("en", w)
            else:
                push("vi", w)
    return segments or [("vi", text)]


def rate_to_edge(rate_val) -> str:
    try:
        r = float(rate_val)
    except Exception:
        r = 0.85
    pct = int(round((max(0.5, min(1.5, r)) - 1.0) * 100))
    return f"{pct:+d}%"


async def synth_edge(text: str, voice: str, rate_str: str, out_path: Path, volume: str = "+25%"):
    last_err = None
    for attempt in range(2):
        tmp_path = out_path.parent / f"_w_{uuid.uuid4().hex}.mp3"
        try:
            comm = edge_tts.Communicate(text=text, voice=voice, rate=rate_str, volume=volume)
            await asyncio.wait_for(comm.save(str(tmp_path)), timeout=25)
            if tmp_path.exists() and tmp_path.stat().st_size > 0:
                os.replace(tmp_path, out_path)
                return
        except Exception as e:
            last_err = e
            await asyncio.sleep(0.35 * (attempt + 1))
        finally:
            tmp_path.unlink(missing_ok=True)
    raise last_err or RuntimeError("edge-tts failed")


def concat_mp3(parts: list[Path], out_path: Path):
    if len(parts) == 1:
        out_path.write_bytes(parts[0].read_bytes())
        return
    if HAS_FFMPEG:
        list_file = out_path.parent / f"{out_path.stem}_concat.txt"
        try:
            with open(list_file, "w", encoding="utf-8") as f:
                for p in parts:
                    f.write(f"file '{p.resolve().as_posix()}'\n")
            subprocess.run(
                [
                    "ffmpeg", "-y", "-f", "concat", "-safe", "0",
                    "-i", str(list_file), "-c:a", "libmp3lame", "-q:a", "2", str(out_path),
                ],
                check=True,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
            return
        finally:
            list_file.unlink(missing_ok=True)
    with open(out_path, "wb") as out:
        for p in parts:
            out.write(p.read_bytes())


async def synth_mixed(text: str, rate_str: str, volume: str, out_path: Path, en_voice: str = "en-US-JennyNeural"):
    segments = split_segments(text)
    voice_map = {"vi": VOICES["vi"], "zh": VOICES["zh"], "en": en_voice}
    stem = out_path.stem
    temp_files = [CACHE_DIR / f"_tmp_{stem}_{idx}.mp3" for idx in range(len(segments))]
    try:
        tasks = [
            synth_edge(seg, voice_map[lang], rate_str, temp_files[idx], volume=volume)
            for idx, (lang, seg) in enumerate(segments)
        ]
        await asyncio.gather(*tasks)
        concat_mp3(temp_files, out_path)
    finally:
        for tmp in temp_files:
            tmp.unlink(missing_ok=True)


class LexiHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=BASE_DIR, **kwargs)

    def end_headers(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        path_lower = self.path.split("?", 1)[0].lower()
        if path_lower.endswith((".js", ".html", ".css", "/")):
            self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
            self.send_header("Pragma", "no-cache")
            self.send_header("Expires", "0")
        super().end_headers()

    def send_json(self, obj: dict, code: int = 200):
        raw = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        qs = urllib.parse.parse_qs(parsed.query)

        if parsed.path == "/api/tts-status":
            self.send_json({
                "ok": HAS_EDGE_TTS,
                "ffmpeg": HAS_FFMPEG,
                "defaultVi": "vi-VN-HoaiMyNeural",
                "defaultZh": "zh-CN-XiaoxiaoNeural",
                "defaultEn": "en-US-JennyNeural",
            })
            return

        if parsed.path == "/api/asr/status":
            self.send_json({
                "ok": HAS_YTDLP and (HAS_WHISPER or (HAS_SR and HAS_FFMPEG)),
                "engine": "whisper" if HAS_WHISPER else "google-stt",
                "whisper": HAS_WHISPER,
                "offlineVi": HAS_ARGOS,
                "cuda": _has_cuda() if HAS_WHISPER else False,
                "defaultQuality": default_quality() if HAS_WHISPER else "",
                "ytdlp": HAS_YTDLP,
                "sr": HAS_SR,
                "ffmpeg": HAS_FFMPEG,
                "sourceLangs": ["auto", "en-US", "zh-CN", "ko-KR", "ja-JP"],
                "targetLangs": ["vi", "en", "zh", "ko", "ja"],
            })
            return

        if parsed.path == "/api/gemini/status":
            self.send_json({
                "ok": bool(GEMINI_API_KEY),
                "configured": bool(GEMINI_API_KEY),
                "model": GEMINI_MODEL,
                "keySource": "GEMINI_API_KEY",
            })
            return

        if parsed.path == "/api/gemini/start":
            if not GEMINI_API_KEY:
                self.send_json({"ok": False, "error": "Chưa cấu hình GEMINI_API_KEY trong environment/.env"}, 503)
                return
            vid = (qs.get("vid", [""])[0] or "").strip()
            if not re.fullmatch(r"[A-Za-z0-9_\-]{6,20}", vid):
                self.send_json({"ok": False, "error": "Video ID không hợp lệ"}, 400)
                return
            job_id = uuid.uuid4().hex[:12]
            with GEMINI_LOCK:
                GEMINI_JOBS[job_id] = {
                    "id": job_id, "vid": vid, "status": "starting", "pct": 0,
                    "error": "", "cues": [], "cancelled": False,
                }
            threading.Thread(target=run_gemini_job, args=(job_id, vid), daemon=True).start()
            self.send_json({"ok": True, "jobId": job_id})
            return

        if parsed.path == "/api/gemini/poll":
            job_id = (qs.get("job", [""])[0] or "").strip()
            with GEMINI_LOCK:
                job = GEMINI_JOBS.get(job_id)
                if not job:
                    self.send_json({"ok": False, "status": "not_found", "cues": []}, 404)
                    return
                payload = {
                    "ok": True, "status": job["status"], "pct": job["pct"],
                    "error": job["error"], "cues": job["cues"],
                }
            self.send_json(payload)
            return

        if parsed.path == "/api/preload":
            quality = (qs.get("q", [""])[0] or "").strip()
            if quality not in WHISPER_MODELS:
                quality = default_quality()

            def preload():
                try:
                    with WH_LOCK:
                        get_whisper(quality)
                except Exception:
                    pass
                if HAS_EDGE_TTS:
                    try:
                        tts_path = CACHE_DIR / "_preload_vi.mp3"
                        if not tts_path.exists():
                            asyncio.run(synth_edge("Xin chào", VOICES["vi"], "+0%", tts_path))
                    except Exception:
                        pass

            threading.Thread(target=preload, daemon=True).start()
            self.send_json({
                "ok": True,
                "started": True,
                "quality": quality,
                "model": WHISPER_MODELS.get(quality, quality),
                "offlineVi": HAS_ARGOS,
            })
            return

        if parsed.path == "/api/translate5":
            text = (qs.get("q", [""])[0] or "").strip()
            sl = (qs.get("sl", ["auto"])[0] or "auto").strip()
            if not text:
                self.send_json({"src": "en", "vi": "", "en": "", "zh": "", "ko": "", "ja": ""})
                return
            self.send_json(translate_five(text, sl))
            return

        if parsed.path == "/api/captions":
            vid = (qs.get("vid", [""])[0] or "").strip()
            fast = (qs.get("fast", ["0"])[0] or "0").strip() == "1"
            if not re.fullmatch(r"[A-Za-z0-9_\-]{6,20}", vid):
                self.send_json({"ok": False, "error": "Video ID không hợp lệ"}, 400)
                return
            if not HAS_YTDLP:
                self.send_json({"ok": False, "error": "yt-dlp chưa có"}, 503)
                return
            pref = (qs.get("lang", [""])[0] or "").strip()
            cap_lang = pref.lower().split("-")[0] if pref and pref != "auto" else "auto"
            cap_cache = ASR_DIR / f"_caps_{vid}.{cap_lang}{'.bilingual' if fast else ''}.json"
            if cap_cache.exists():
                try:
                    cached = json.loads(cap_cache.read_text(encoding="utf-8"))
                    if cached.get("ok") and cached.get("has"):
                        if not (fast and cached.get("partial")):
                            self.send_json(cached)
                            return
                        cap_cache.unlink(missing_ok=True)
                except Exception:
                    pass
            langs = "en.*,vi.*,zh.*,ko.*,ja.*"
            if pref and pref not in ("auto",):
                prefix = pref.lower().split("-")[0]
                if prefix in ("en", "vi", "zh", "ko", "ja"):
                    langs = f"{prefix}.*, {prefix}"
            prefix = ASR_DIR / f"_caps_{vid}"
            try:
                candidates = sorted(ASR_DIR.glob(f"_caps_{vid}*.vtt"))
                if not candidates:
                    cmd = [
                        "yt-dlp", "--skip-download", "--write-auto-sub", "--write-sub",
                        "--sub-format", "vtt", "--sub-langs", langs,
                        "-o", str(prefix) + ".%(ext)s",
                        f"https://www.youtube.com/watch?v={vid}",
                    ]
                    subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=50)
                candidates = sorted(ASR_DIR.glob(f"_caps_{vid}*.vtt"))
                chosen = None
                for p in candidates:
                    name = p.name.lower()
                    if pref and pref != "auto" and pref.lower().split("-")[0] in name:
                        chosen = p
                        break
                if chosen is None:
                    chosen = candidates[0] if candidates else None
                if not chosen:
                    self.send_json({"ok": True, "has": False, "cues": []})
                    return
                raw = parse_vtt_cues(chosen)
                lang_hint = "en"
                m = re.search(r"\.([a-z]{2})(?:-[a-z]+)?\.", chosen.name.lower())
                if m:
                    lang_hint = m.group(1)
                vi_candidates = [p for p in candidates if re.search(r"\.vi(?:-[a-z]+)?\.vtt$", p.name.lower())]
                vi_cues = parse_vtt_cues(vi_candidates[0]) if vi_candidates else []

                def aligned_vi(source_cue):
                    if not vi_cues:
                        return ""
                    mid = (source_cue["start"] + source_cue["end"]) / 2
                    matches = [
                        v for v in vi_cues
                        if v["start"] < source_cue["end"] + 1.5 and v["end"] > source_cue["start"] - 1.5
                        or abs((v["start"] + v["end"]) / 2 - mid) < 2.0
                    ]
                    return re.sub(r"\s+", " ", " ".join(v["text"] for v in matches)).strip()

                raw = raw[:500]
                if fast and lang_hint == "en":
                    vi_batch = translate_local_vi_batch([c["text"] for c in raw])
                elif lang_hint == "en" and HAS_ARGOS and not vi_cues:
                    vi_batch = translate_local_vi_batch([c["text"] for c in raw])
                else:
                    vi_batch = [aligned_vi(c) for c in raw]
                cues = []
                if fast:
                    for i, c in enumerate(raw):
                        source_text = c["text"]
                        vi_text = vi_batch[i] if i < len(vi_batch) else ""
                        cues.append({
                            "start": c["start"], "end": c["end"], "src": lang_hint,
                            "vi": vi_text, "en": source_text if lang_hint == "en" else "",
                            "zh": "", "ko": "", "ja": "",
                        })
                elif lang_hint == "en":
                    with ThreadPoolExecutor(max_workers=min(6, max(1, len(raw)))) as ex:
                        futs = [ex.submit(translate_five, c["text"], "en") for c in raw]
                        for i, (c, fut) in enumerate(zip(raw, futs)):
                            tr = fut.result()
                            tr["vi"] = aligned_vi(c) or vi_batch[i] or tr.get("vi") or c["text"]
                            cues.append({
                                "start": c["start"], "end": c["end"], "src": lang_hint,
                                "vi": tr["vi"], "en": tr["en"] or c["text"],
                                "zh": tr["zh"] or "", "ko": tr["ko"] or "", "ja": tr["ja"] or "",
                            })
                else:
                    with ThreadPoolExecutor(max_workers=min(6, max(1, len(raw)))) as ex:
                        if lang_hint == "vi":
                            for c in raw:
                                cues.append({
                                    "start": c["start"], "end": c["end"], "src": "vi",
                                    "vi": c["text"], "en": "", "zh": "", "ko": "", "ja": "",
                                })
                        else:
                            futs = [ex.submit(translate_five, c["text"], lang_hint) for c in raw]
                            for c, fut in zip(raw, futs):
                                tr = fut.result()
                                cues.append({
                                    "start": c["start"], "end": c["end"], "src": lang_hint,
                                    "vi": aligned_vi(c) or tr.get("vi") or c["text"],
                                    "en": tr.get("en") or "",
                                    "zh": tr.get("zh") or "",
                                    "ko": tr.get("ko") or "",
                                    "ja": tr.get("ja") or "",
                                })
                payload = {
                    "ok": True,
                    "has": bool(cues),
                    "lang": lang_hint,
                    "cues": cues,
                    "partial": False,
                }
                try:
                    cap_cache.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")
                except Exception:
                    pass
                self.send_json(payload)
            except Exception as e:
                self.send_json({"ok": False, "has": False, "error": str(e)})
            return

        if parsed.path == "/api/asr/start":
            if not (HAS_YTDLP and (HAS_WHISPER or (HAS_SR and HAS_FFMPEG))):
                self.send_json({"ok": False, "error": "Thiếu yt-dlp / faster-whisper (chạy: pip install -U yt-dlp faster-whisper)"}, 503)
                return
            vid = (qs.get("vid", [""])[0] or "").strip()
            if not re.fullmatch(r"[A-Za-z0-9_\-]{6,20}", vid):
                self.send_json({"ok": False, "error": "Video ID không hợp lệ"}, 400)
                return
            lang = (qs.get("lang", ["auto"])[0] or "auto").strip()
            try:
                start_offset = float(qs.get("start", ["0"])[0] or 0)
            except Exception:
                start_offset = 0.0
            title_hint = (qs.get("title", [""])[0] or "").strip()
            quality = (qs.get("q", [""])[0] or "").strip().lower()
            if quality not in WHISPER_MODELS:
                quality = default_quality() if HAS_WHISPER else "fast"

            job_id = uuid.uuid4().hex[:12]
            with ASR_LOCK:
                now = time.time()
                for k in list(ASR_JOBS.keys()):
                    if now - ASR_JOBS[k].get("created", now) > 1800:
                        ASR_JOBS[k]["cancelled"] = True
                        del ASR_JOBS[k]
                ASR_JOBS[job_id] = {
                    "id": job_id,
                    "vid": vid,
                    "lang": lang,
                    "status": "starting",
                    "progress": 0,
                    "total": 0,
                    "duration": 0,
                    "error": "",
                    "cues": [],
                    "cancelled": False,
                    "created": now,
                    "pct": 0,
                    "engine": "",
                    "model": "",
                    "device": "",
                }
            th = threading.Thread(target=run_asr_job, args=(job_id, vid, lang, start_offset, title_hint, quality), daemon=True)
            th.start()
            self.send_json({"ok": True, "jobId": job_id, "lang": lang})
            return

        if parsed.path == "/api/asr/poll":
            job_id = (qs.get("job", [""])[0] or "").strip()
            try:
                since = max(0, int(qs.get("since", ["0"])[0] or 0))
            except Exception:
                since = 0
            with ASR_LOCK:
                j = ASR_JOBS.get(job_id)
                if not j:
                    self.send_json({"ok": False, "status": "not_found", "cues": []}, 404)
                    return
                new_cues = j["cues"][since:]
                payload = {
                    "ok": True,
                    "status": j["status"],
                    "lang": j["lang"],
                    "progress": j["progress"],
                    "total": j["total"],
                    "duration": j["duration"],
                    "pct": j.get("pct", 0),
                    "engine": j.get("engine", ""),
                    "model": j.get("model", ""),
                    "device": j.get("device", ""),
                    "error": j["error"],
                    "nextSince": since + len(new_cues),
                    "cues": new_cues,
                }
            self.send_json(payload)
            return

        if parsed.path == "/api/asr/stop":
            job_id = (qs.get("job", [""])[0] or "").strip()
            with ASR_LOCK:
                if job_id in ASR_JOBS:
                    ASR_JOBS[job_id]["cancelled"] = True
                    ASR_JOBS[job_id]["status"] = "cancelled"
            self.send_json({"ok": True})
            return

        if parsed.path == "/api/tts":
            if not HAS_EDGE_TTS:
                self.send_error(503, "edge-tts not installed")
                return
            text = (qs.get("q", [""])[0] or "").strip()
            voice_key = (qs.get("voice", ["vi-nu"])[0] or "vi-nu").strip()
            rate_str = rate_to_edge(qs.get("rate", ["0.85"])[0])
            volume = (qs.get("volume", ["+25%"])[0] or "+25%").strip()
            if not text or len(text) > 500:
                self.send_error(400, "Invalid text")
                return

            is_mixed = voice_key == "mixed"
            voice = "mixed" if is_mixed else VOICES.get(voice_key, VOICES["vi"])
            cache_key = hashlib.sha1(f"{voice}|{rate_str}|{volume}|{text}".encode("utf-8")).hexdigest()
            mp3_path = CACHE_DIR / f"{cache_key}.mp3"

            try:
                if not mp3_path.exists() or mp3_path.stat().st_size == 0:
                    if is_mixed:
                        asyncio.run(synth_mixed(text, rate_str, volume, mp3_path))
                    else:
                        asyncio.run(synth_edge(text, voice, rate_str, mp3_path, volume=volume))
                data = mp3_path.read_bytes()
                self.send_response(200)
                self.send_header("Content-Type", "audio/mpeg")
                self.send_header("Content-Length", str(len(data)))
                self.send_header("Cache-Control", "public, max-age=86400")
                self.end_headers()
                self.wfile.write(data)
            except Exception as e:
                self.send_error(502, f"TTS error: {e}")
            return

        super().do_GET()

    def log_message(self, format, *args):
        msg = str(args[0]) if args else ""
        if any(p in msg for p in ("/api/tts", "/api/asr/poll", "/api/translate5")):
            return
        super().log_message(format, *args)


class ReuseTCPServer(socketserver.ThreadingTCPServer):
    allow_reuse_address = True


if __name__ == "__main__":
    print(f"LexiGram 6000 server running at http://localhost:{PORT}/index.html")
    print(f"Neural TTS: {'ENABLED' if HAS_EDGE_TTS else 'DISABLED'} | ffmpeg: {'OK' if HAS_FFMPEG else 'NO'}")
    if HAS_WHISPER:
        print(f"Video Audio ASR: WHISPER ({'GPU' if _has_cuda() else 'CPU'}) - model mac dinh: {WHISPER_MODELS.get(default_quality(), default_quality())}")
    else:
        print("Video Audio ASR: Google STT (yeu). Chay: pip install -U faster-whisper de nhan dien tot hon!")
    if HAS_ARGOS:
        print("Dang tai model dich EN->VI...")
        translate_local_vi("swam", "en")
        print("Model dich EN->VI da san sang.")
    with ReuseTCPServer(("", PORT), LexiHandler) as httpd:
        httpd.serve_forever()
