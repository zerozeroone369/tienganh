// LexiGram 6000 — Bộ phát âm chuẩn đa nguồn (EN-UK / EN-US / ZH-CN / ZH-HK / VI)
// Giọng Neural mặc định qua server.py (/api/tts):
//   - Tiếng Việt: vi-VN-HoaiMyNeural (Hoài My, volume +25%, mặc định từ tốn 0.85x / -15%)
//   - Tiếng Trung: zh-CN-XiaoxiaoNeural (Xiaoxiao)
//   - Tiếng Anh US: en-US-JennyNeural | Tiếng Anh UK: en-GB-SoniaNeural
//   - Tiếng Quảng Đông: zh-HK-HiuMaanNeural (fallback Google zh-HK)
// Đã loại bỏ hoàn toàn giọng nam Nam Minh và Microsoft An khỏi danh sách tiếng Việt.
(function () {
    const ACCENT_KEY = 'lexigram_en_accent';   // 'en-US' | 'en-GB'
    const ENGINE_KEY = 'lexigram_audio_engine'; // 'auto' | 'tts'
    const VI_VOICE_KEY = 'lexigram_vi_voice_v5'; // 'edge-nu' | 'gtts' | <voice.name>
    const VI_SPEED_KEY = 'lexigram_vi_speed_v2'; // 0.7 | 0.85 | 0.92 | 1.0

    let currentAudio = null;
    let cachedVoices = [];
    let ttsServerState = { checked: false, ok: false, ffmpeg: false };
    let lastPlayedInfo = '';

    function getTtsBase() {
        try {
            if (window.location && /^https?:$/i.test(window.location.protocol)) {
                const host = window.location.hostname;
                if (host === 'localhost' || host === '127.0.0.1' || host === '[::1]') {
                    return window.location.origin;
                }
            }
        } catch (e) {}
        return 'http://127.0.0.1:8000';
    }

    function checkTtsServer() {
        return fetch(getTtsBase() + '/api/tts-status', { cache: 'no-store' })
            .then(r => r.ok ? r.json() : Promise.reject(new Error('HTTP ' + r.status)))
            .then(data => {
                ttsServerState = { checked: true, ok: !!data.ok, ffmpeg: !!data.ffmpeg };
                window.dispatchEvent(new CustomEvent('lexigram-tts-status', { detail: ttsServerState }));
                return ttsServerState;
            })
            .catch(() => {
                ttsServerState = { checked: true, ok: false, ffmpeg: false };
                window.dispatchEvent(new CustomEvent('lexigram-tts-status', { detail: ttsServerState }));
                return ttsServerState;
            });
    }

    function getEnAccent() {
        try {
            return localStorage.getItem(ACCENT_KEY) === 'en-GB' ? 'en-GB' : 'en-US';
        } catch (e) {
            return 'en-US';
        }
    }

    function setEnAccent(accent) {
        const val = accent === 'en-GB' ? 'en-GB' : 'en-US';
        try { localStorage.setItem(ACCENT_KEY, val); } catch (e) {}
        document.querySelectorAll('[data-accent-btn]').forEach(btn => {
            const active = btn.dataset.accentBtn === val;
            btn.classList.toggle('bg-emerald-500/25', active);
            btn.classList.toggle('text-emerald-200', active);
            btn.classList.toggle('border-emerald-500/50', active);
            btn.classList.toggle('text-slate-400', !active);
            btn.classList.toggle('border-transparent', !active);
        });
        window.dispatchEvent(new CustomEvent('lexigram-accent-change', { detail: val }));
        if (typeof showToast === 'function') {
            showToast(val === 'en-GB' ? 'Đã chuyển giọng chuẩn Anh–Anh (UK)' : 'Đã chuyển giọng chuẩn Anh–Mỹ (US)', 'info');
        }
        return val;
    }

    function getAudioEngine() {
        try {
            return localStorage.getItem(ENGINE_KEY) === 'tts' ? 'tts' : 'auto';
        } catch (e) {
            return 'auto';
        }
    }

    function setAudioEngine(mode) {
        const val = mode === 'tts' ? 'tts' : 'auto';
        try { localStorage.setItem(ENGINE_KEY, val); } catch (e) {}
        return val;
    }

    function getViVoiceMode() {
        try {
            const v = localStorage.getItem(VI_VOICE_KEY) || 'edge-nu';
            // Nếu trước đó lưu Microsoft An hoặc giọng nam cũ thì tự chuyển về Hoài My Neural
            if (/microsoft\s+an|nam\s*minh|edge-nam/i.test(v)) return 'edge-nu';
            return v;
        } catch (e) {
            return 'edge-nu';
        }
    }

    function setViVoiceMode(mode) {
        const safe = (!mode || /microsoft\s+an|nam\s*minh|edge-nam/i.test(mode)) ? 'edge-nu' : mode;
        try { localStorage.setItem(VI_VOICE_KEY, safe); } catch (e) {}
        return safe;
    }

    function getViSpeed() {
        try {
            const n = Number(localStorage.getItem(VI_SPEED_KEY));
            return (n >= 0.6 && n <= 1.2) ? n : 0.85; // Mặc định từ tốn 0.85x (-15%)
        } catch (e) {
            return 0.85;
        }
    }

    function setViSpeed(val) {
        const n = Math.max(0.6, Math.min(1.2, Number(val) || 0.85));
        try { localStorage.setItem(VI_SPEED_KEY, String(n)); } catch (e) {}
        return n;
    }

    function loadVoices() {
        if (!('speechSynthesis' in window)) return [];
        const list = window.speechSynthesis.getVoices() || [];
        if (list.length) cachedVoices = list;
        return cachedVoices;
    }

    if ('speechSynthesis' in window) {
        loadVoices();
        if (typeof window.speechSynthesis.addEventListener === 'function') {
            window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
        }
    }

    // CHỈ trả về các giọng tiếng Việt KHÔNG phải giọng nam cũ (loại Microsoft An & Nam Minh)
    function getViVoices() {
        return loadVoices().filter(v => {
            const lang = v.lang || '';
            const name = v.name || '';
            const isVi = /^vi([-_]|$)/i.test(lang) || /vietnam|tiếng việt|hoaimy/i.test(name);
            const isExcludedMale = /microsoft\s+an\b|nam\s*minh/i.test(name);
            return isVi && !isExcludedMale;
        });
    }

    function pickBestVoice(lang) {
        const voices = loadVoices();
        if (!voices.length) return null;
        const target = String(lang || 'en-US').toLowerCase();
        const prefix = target.split('-')[0];

        const preferredNames = {
            'en-gb': ['sonia', 'libby', 'ryan', 'maisie', 'google uk', 'daniel', 'kate', 'serena', 'natural'],
            'en-us': ['jenny', 'aria', 'guy', 'andrew', 'ava', 'google us', 'samantha', 'natural'],
            'zh-cn': ['xiaoxiao', 'yunxi', 'yunjian', 'xiaoyi', 'google 普通话', 'ting-ting', 'huihui', 'natural'],
            'zh-hk': ['hiumaan', 'hiugaai', 'wanlung', 'sin-ji', 'tracy', 'cantonese', 'google 粵語', 'natural'],
            'vi-vn': ['hoaimy', 'google tiếng việt', 'linh', 'natural']
        };
        const prefs = preferredNames[target] || [];

        let best = null;
        let bestScore = -1;
        for (const v of voices) {
            const vl = (v.lang || '').toLowerCase().replace('_', '-');
            const vn = (v.name || '').toLowerCase();
            // Tuyệt đối không chọn giọng nam Microsoft An / Nam Minh cho tiếng Việt
            if (prefix === 'vi' && /microsoft\s+an\b|nam\s*minh/.test(vn)) continue;

            let score = 0;
            if (vl === target) score += 100;
            else if (vl.startsWith(prefix + '-')) score += 45;
            else if (vl === prefix) score += 35;
            else continue;

            if (vn.includes('online (natural)') || vn.includes('natural')) score += 50;
            if (vn.includes('neural')) score += 45;
            if (vn.includes('google')) score += 40;
            for (let i = 0; i < prefs.length; i++) {
                if (vn.includes(prefs[i])) {
                    score += (25 - i);
                    break;
                }
            }
            if (vn.includes('desktop') || vn.includes('david') || vn.includes('zira') || vn.includes('mark')) {
                score -= 10;
            }
            if (score > bestScore) {
                bestScore = score;
                best = v;
            }
        }
        return best;
    }

    function stopAllAudio() {
        if (currentAudio) {
            try {
                currentAudio.pause();
                currentAudio.currentTime = 0;
            } catch (e) {}
            currentAudio = null;
        }
        if ('speechSynthesis' in window) {
            try { window.speechSynthesis.cancel(); } catch (e) {}
        }
    }

    function speakTTS(text, lang, rate) {
        if (!('speechSynthesis' in window) || !text) return false;
        try {
            window.speechSynthesis.cancel();
            const utter = new SpeechSynthesisUtterance(text);
            utter.lang = lang;
            utter.rate = Math.max(0.4, Math.min(2.0, Number(rate) || 1.0));
            const bestVoice = pickBestVoice(lang);
            if (!bestVoice && /^vi/i.test(lang)) {
                lastPlayedInfo = 'Không có giọng nữ tiếng Việt trên máy (hãy mở bằng run_app.bat)';
                if (typeof showToast === 'function') showToast(lastPlayedInfo, 'warning');
                return false;
            }
            if (bestVoice) {
                utter.voice = bestVoice;
                lastPlayedInfo = bestVoice.name;
            }
            window.speechSynthesis.speak(utter);
            return true;
        } catch (e) {
            return false;
        }
    }

    // Phát danh sách URL tuần tự, mỗi item có thể là { url, rate, label, onFailMsg }
    function playQueue(items, idx, lang, fallbackRate, text) {
        if (idx >= items.length) {
            speakTTS(text, lang, fallbackRate);
            return;
        }
        const entry = typeof items[idx] === 'string' ? { url: items[idx], rate: fallbackRate, label: '' } : items[idx];
        const safeRate = Math.max(0.5, Math.min(2.0, Number(entry.rate) || 1.0));
        const audio = new Audio(entry.url);
        audio.preload = 'auto';
        audio.playbackRate = safeRate;
        currentAudio = audio;
        let settled = false;

        const applyRate = () => {
            try { audio.playbackRate = safeRate; } catch (e) {}
        };

        const fallback = () => {
            if (settled) return;
            settled = true;
            if (currentAudio === audio) currentAudio = null;
            if (entry.onFailMsg && typeof showToast === 'function') {
                showToast(entry.onFailMsg, 'warning');
            }
            playQueue(items, idx + 1, lang, fallbackRate, text);
        };

        const timeoutMs = entry.url.includes('/api/tts') ? 25000 : 4000;
        if (entry.url.includes('/api/tts') && entry.label) {
            window.dispatchEvent(new CustomEvent('lexigram-last-voice', { detail: `Đang tạo ${entry.label}...` }));
        }
        const timer = setTimeout(fallback, timeoutMs);

        audio.addEventListener('loadedmetadata', applyRate, { once: true });
        audio.addEventListener('canplay', () => {
            clearTimeout(timer);
            applyRate();
            if (entry.label) {
                lastPlayedInfo = entry.label;
                window.dispatchEvent(new CustomEvent('lexigram-last-voice', { detail: entry.label }));
            }
        }, { once: true });
        audio.addEventListener('ended', () => {
            clearTimeout(timer);
            settled = true;
            if (currentAudio === audio) currentAudio = null;
        }, { once: true });
        audio.addEventListener('error', () => {
            clearTimeout(timer);
            fallback();
        }, { once: true });

        try {
            const p = audio.play();
            if (p && typeof p.then === 'function') {
                p.then(applyRate).catch(() => {
                    clearTimeout(timer);
                    fallback();
                });
            }
        } catch (e) {
            clearTimeout(timer);
            fallback();
        }
    }

    // Cách ly tuyệt đối từng chế độ giọng tiếng Việt — KHÔNG bị lẫn giọng!
    function speakViByMode(text, rateOverride = null) {
        let clean = String(text || '')
            .replace(/[|]/g, ', ')
            .replace(/\s+/g, ' ')
            .trim();
        if (!clean) return;
        // Cắt an toàn ở ranh giới từ nếu chuỗi quá dài để edge-tts / Google TTS luôn phản hồi ổn định
        if (clean.length > 220) {
            clean = clean.slice(0, 220).replace(/\s+\S*$/, '').trim();
        }
        stopAllAudio();

        const mode = getViVoiceMode();
        const speed = (rateOverride && Number(rateOverride) !== 1.0) ? Number(rateOverride) : getViSpeed();
        const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine !== false;
        const enc = encodeURIComponent(clean);
        const base = getTtsBase();

        // Chế độ 1: Hoài My Neural (vi-VN-HoaiMyNeural) qua server.py
        if (mode === 'edge-nu') {
            if (!isOnline) {
                lastPlayedInfo = 'Offline — cần mạng cho Hoài My Neural';
                speakTTS(clean, 'vi-VN', speed);
                return;
            }
            // Phát tức thì bằng giọng tiếng Việt có sẵn của hệ điều hành/trình
            // duyệt để không phải chờ kết nối Edge Neural. Hoài My vẫn được nối
            // sau đó; lần nghe lặp lại có thể dùng cache server rất nhanh.
            if ('speechSynthesis' in window) {
                const instant = new SpeechSynthesisUtterance(clean);
                instant.lang = 'vi-VN';
                instant.rate = speed;
                const viVoice = window.speechSynthesis.getVoices().find(v =>
                    (v.lang || '').toLowerCase().startsWith('vi') ||
                    /vietnam/i.test(v.name || '')
                );
                if (viVoice) instant.voice = viVoice;
                window.speechSynthesis.cancel();
                window.speechSynthesis.speak(instant);
            }
            const hasCjk = /[\u4e00-\u9fff\u3400-\u4dbf]/.test(clean);
            const voiceId = hasCjk ? 'mixed' : 'vi-nu';
            const label = hasCjk ? `Hoài My + Xiaoxiao (${speed}x)` : `Hoài My Neural (${speed}x)`;
            const queue = [
                {
                    url: `${base}/api/tts?voice=${voiceId}&rate=${speed}&volume=${encodeURIComponent('+25%')}&q=${enc}`,
                    rate: 1.0, // server.py đã áp dụng rate trực tiếp trong Azure Neural!
                    label,
                    onFailMsg: 'Không kết nối được giọng Hoài My Neural (hãy chạy lại run_app.bat) — tạm phát Google MP3.'
                },
                {
                    url: `https://translate.googleapis.com/translate_tts?ie=UTF-8&tl=vi&client=tw-ob&q=${enc}`,
                    rate: speed,
                    label: `Google Tiếng Việt MP3 (${speed}x)`
                }
            ];
            setTimeout(() => playQueue(queue, 0, 'vi-VN', speed, clean), 650);
            return;
        }

        // Chế độ 2: Google Tiếng Việt (MP3) — CHỈ phát Google MP3 ở đúng tốc độ speed
        if (mode === 'gtts') {
            if (isOnline && clean.length <= 180) {
                playQueue([
                    {
                        url: `https://translate.googleapis.com/translate_tts?ie=UTF-8&tl=vi&client=tw-ob&q=${enc}`,
                        rate: speed,
                        label: `Google Tiếng Việt MP3 (${speed}x)`
                    },
                    {
                        url: `https://translate.googleapis.com/translate_tts?ie=UTF-8&tl=vi-VN&client=gtx&q=${enc}`,
                        rate: speed,
                        label: `Google Tiếng Việt MP3 (${speed}x)`
                    }
                ], 0, 'vi-VN', speed, clean);
                return;
            }
            if (typeof showToast === 'function') showToast('Đang offline — không tải được Google Tiếng Việt MP3.', 'warning');
            return;
        }

        // Chế độ 3: Một giọng cụ thể khác trên trình duyệt (KHÔNG phải Microsoft An)
        const picked = getViVoices().find(v => v.name === mode);
        if (picked && 'speechSynthesis' in window) {
            const u = new SpeechSynthesisUtterance(clean);
            u.lang = picked.lang || 'vi-VN';
            u.voice = picked;
            u.rate = speed;
            lastPlayedInfo = `${picked.name} (${speed}x)`;
            window.dispatchEvent(new CustomEvent('lexigram-last-voice', { detail: lastPlayedInfo }));
            window.speechSynthesis.speak(u);
            return;
        }

        // Fallback an toàn cuối cùng: Hoài My Neural
        setViVoiceMode('edge-nu');
        speakViByMode(clean, rateOverride);
    }

    function getActiveViVoiceLabel() {
        const mode = getViVoiceMode();
        if (mode === 'edge-nu') return 'Hoài My Neural (Nữ – dịu rõ)';
        if (mode === 'gtts') return 'Google Tiếng Việt (MP3)';
        const picked = getViVoices().find(v => v.name === mode);
        return picked ? picked.name : 'Hoài My Neural (Nữ – dịu rõ)';
    }

    // Cách ly riêng cho các tab khác (ZH / YUE / EN) — KHÔNG dùng Hoài My / server.py /api/tts
    function speakViSimple(text, rate = 0.9) {
        const clean = String(text || '').replace(/[|]/g, ', ').replace(/\s+/g, ' ').trim();
        if (!clean) return;
        stopAllAudio();
        const enc = encodeURIComponent(clean.slice(0, 180));
        const safeRate = Math.max(0.6, Math.min(1.2, Number(rate) || 0.9));
        playQueue([
            { url: `https://translate.googleapis.com/translate_tts?ie=UTF-8&tl=vi&client=tw-ob&q=${enc}`, rate: safeRate, label: 'Google Tiếng Việt MP3' },
            { url: `https://translate.googleapis.com/translate_tts?ie=UTF-8&tl=vi-VN&client=gtx&q=${enc}`, rate: safeRate, label: 'Google Tiếng Việt MP3' }
        ], 0, 'vi-VN', safeRate, clean);
    }

    function buildMediaQueue(text, lang, rate) {
        const clean = String(text || '').trim();
        if (!clean) return [];
        const enc = encodeURIComponent(clean);
        const l = String(lang || 'en-US').toLowerCase();
        const wordCount = clean.split(/\s+/).length;
        const items = [];

        // Các tab Tiếng Anh / Tiếng Trung / Quảng Đông dùng MP3 trực tiếp,
        // KHÔNG gọi chung endpoint Hoài My (/api/tts) của tab Tiếng Việt để tránh đụng độ.
        if (l === 'en-gb') {
            if (wordCount <= 3 && clean.length <= 40) items.push({ url: `https://dict.youdao.com/dictvoice?audio=${enc}&type=1`, rate, label: 'Youdao UK MP3' });
            if (clean.length <= 180) items.push({ url: `https://translate.googleapis.com/translate_tts?ie=UTF-8&tl=en-GB&client=tw-ob&q=${enc}`, rate, label: 'Google UK MP3' });
        } else if (l === 'en-us') {
            if (wordCount <= 3 && clean.length <= 40) items.push({ url: `https://dict.youdao.com/dictvoice?audio=${enc}&type=2`, rate, label: 'Youdao US MP3' });
            if (clean.length <= 180) items.push({ url: `https://translate.googleapis.com/translate_tts?ie=UTF-8&tl=en-US&client=tw-ob&q=${enc}`, rate, label: 'Google US MP3' });
        } else if (l === 'zh-hk' || l === 'yue') {
            if (clean.length <= 180) {
                items.push({ url: `https://translate.googleapis.com/translate_tts?ie=UTF-8&tl=zh-HK&client=tw-ob&q=${enc}`, rate, label: 'Google zh-HK MP3' });
                items.push({ url: `https://translate.googleapis.com/translate_tts?ie=UTF-8&tl=yue&client=tw-ob&q=${enc}`, rate, label: 'Google yue MP3' });
            }
        } else if (l.startsWith('zh')) {
            if (clean.length <= 20) items.push({ url: `https://dict.youdao.com/dictvoice?audio=${enc}&le=zh`, rate, label: 'Youdao ZH MP3' });
            if (clean.length <= 180) items.push({ url: `https://translate.googleapis.com/translate_tts?ie=UTF-8&tl=zh-CN&client=tw-ob&q=${enc}`, rate, label: 'Google ZH MP3' });
        }
        return items;
    }

    function speakSmart(text, lang, rate = 1.0, opts = {}) {
        const clean = String(text || '').trim();
        if (!clean) return;
        stopAllAudio();

        const useEngine = opts.engine || getAudioEngine();
        const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine !== false;

        if (useEngine === 'auto' && isOnline) {
            const queue = buildMediaQueue(clean, lang, rate);
            if (queue.length) {
                playQueue(queue, 0, lang, rate, clean);
                return;
            }
        }
        speakTTS(clean, lang, rate);
    }

    // Tự động kiểm tra trạng thái server.py khi trang nạp
    setTimeout(checkTtsServer, 200);

    window.lexiAudio = {
        getTtsBase,
        checkTtsServer,
        getTtsServerState: () => ttsServerState,
        getLastPlayedInfo: () => lastPlayedInfo,
        getEnAccent,
        setEnAccent,
        getAudioEngine,
        setAudioEngine,
        getViVoiceMode,
        setViVoiceMode,
        getViSpeed,
        setViSpeed,
        getViVoices,
        getActiveViVoiceLabel,
        pickBestVoice,
        stopAllAudio,
        speakTTS,
        speakSmart,
        speakMixed: (text, rate = 0.85) => {
            const clean = String(text || '').trim();
            if (!clean) return;
            stopAllAudio();
            const enc = encodeURIComponent(clean);
            playQueue([{
                url: `${getTtsBase()}/api/tts?voice=mixed&rate=${rate}&volume=${encodeURIComponent('+25%')}&q=${enc}`,
                rate: 1.0,
                label: `Trộn đa ngôn ngữ (${rate}x)`
            }], 0, 'vi-VN', rate, clean);
        },
        speakEn: (text, rate = 1.0, accentOverride = null) => speakSmart(text, accentOverride || getEnAccent(), rate),
        speakEnUK: (text, rate = 1.0) => speakSmart(text, 'en-GB', rate),
        speakEnUS: (text, rate = 1.0) => speakSmart(text, 'en-US', rate),
        speakZh: (text, rate = 0.8) => speakSmart(String(text || '').replace(/[0-9]+$/, '').trim(), 'zh-CN', rate),
        speakYue: (text, rate = 0.8) => speakSmart(String(text || '').replace(/[0-9]+$/, '').trim(), 'zh-HK', rate),
        speakVi: (text, rate = null) => speakViSimple(text, rate || 0.9),
        speakViHoaiMy: (text, rate = null) => speakViByMode(text, rate),
        getVoiceReport: () => ({
            accent: getEnAccent(),
            engine: getAudioEngine(),
            ttsServer: ttsServerState,
            viMode: getViVoiceMode(),
            viSpeed: getViSpeed(),
            enUK: (pickBestVoice('en-GB') || {}).name || '(dùng MP3 Sonia/Youdao)',
            enUS: (pickBestVoice('en-US') || {}).name || '(dùng MP3 Jenny/Youdao)',
            zhCN: (pickBestVoice('zh-CN') || {}).name || '(dùng MP3 Xiaoxiao/Youdao)',
            viVN: getActiveViVoiceLabel()
        }),
        enCompareLinks: (word) => {
            const w = encodeURIComponent(String(word || '').trim().toLowerCase());
            return {
                cambridge: `https://dictionary.cambridge.org/dictionary/english/${w}`,
                oxford: `https://www.oxfordlearnersdictionaries.com/definition/english/${w}`,
                forvo: `https://forvo.com/word/${w}/#en`
            };
        },
        zhCompareLinks: (hanzi) => {
            const h = encodeURIComponent(String(hanzi || '').replace(/[0-9]+$/, '').trim());
            return {
                forvo: `https://forvo.com/word/${h}/#zh`,
                mdbg: `https://www.mdbg.net/chinese/dictionary?page=worddict&wdrst=0&wdqb=${h}`,
                youdao: `https://dict.youdao.com/result?word=${h}&lang=zh`
            };
        }
    };

    window.speakText = function (text, rate = 1.0, accentOverride = null) {
        window.lexiAudio.speakEn(text, rate, accentOverride);
    };
    window.setEnAccent = setEnAccent;
    window.getEnAccent = getEnAccent;
    window.openCompareWord = function (word, platform) {
        const url = window.lexiAudio.enCompareLinks(word)[platform];
        if (url) window.open(url, '_blank', 'noopener,noreferrer');
    };
    window.openCompareZh = function (hanzi, platform) {
        const url = window.lexiAudio.zhCompareLinks(hanzi)[platform];
        if (url) window.open(url, '_blank', 'noopener,noreferrer');
    };
})();
