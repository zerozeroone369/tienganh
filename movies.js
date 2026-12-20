// Tab "Phim & YouTube" nâng cấp toàn diện cho LexiGram 6000
// Tính năng:
// - Tìm kiếm YouTube ngay trong app (mặc định sắp xếp MỚI NHẤT, 12 kết quả), lọc Video/Kênh, thời lượng, sắp xếp
// - Gợi ý từ khóa tự động (Search Autocomplete)
// - Trang cá nhân Kênh (avatar, số đăng ký, mô tả, video MỚI NHẤT của kênh)
// - Xem chi tiết video: mô tả đầy đủ, ngày đăng, lượt thích, lượt xem, bấm tên kênh để mở trang kênh
// - Video liên quan (Up Next) & Tự chuyển video tiếp theo (Auto-next)
// - Lịch sử xem (Watch History) & Danh sách phát cá nhân (Xem sau, Luyện nghe, Phim ngắn, TED, Ngữ pháp)
// - Phím tắt trình phát: Space (phát/dừng), J/L (-10s/+10s), F (toàn màn hình), M (tắt tiếng)
// - Thu nhỏ Mini-player nổi góc phải dưới, tiếp tục nghe/xem khi chuyển sang Flashcard SRS / Ngữ pháp
// - Transcript tương tác có mốc thời gian: bấm dòng để tua, bấm từ để tra nghĩa Oxford & nạp Flashcard
// - Đánh dấu mốc thời gian (Timestamp Notes) cho từng video
// - Trình phát file video local + phụ đề song ngữ Anh/Việt + Phân tích file .srt + Sổ câu thoại
(function () {
  const KEY = 'lexigram_movies_v2';
  const LEGACY_KEY = 'lexigram_movies_v1';
  const YT_KEY_STORAGE = 'lexigram_yt_apikey';
  const INVIDIOUS_BASES = [
    'https://yt.chocolatemoo53.com',
    'https://invidious.nerdvpn.de',
    'https://inv.nadeko.net'
  ];
  let activeBase = INVIDIOUS_BASES[0];

  // Tab Video is captions-only. Do not preload or start Whisper/audio ASR.

  const DEFAULT_PLAYLISTS = ['Xem sau', 'Luyện nghe', 'Phim ngắn', 'TED', 'Ngữ pháp'];

  const M = [
    ['friends','Friends','Series',1,'Hài tình huống','đời sống, hẹn hò, công việc, nói chuyện hằng ngày'],
    ['intern','The Intern',2015,1,'Hài – Tình cảm','công sở, email, lịch sự, lời khuyên'],
    ['nemo','Finding Nemo',2003,1,'Hoạt hình','câu ngắn, từ cơ bản, cảm xúc'],
    ['toy','Toy Story',1995,1,'Hoạt hình','tình bạn, đồ chơi, phiêu lưu'],
    ['paddington','Paddington',2014,1,'Gia đình','lịch sự, gia đình, thành phố'],
    ['up','Up',2009,1,'Hoạt hình','cảm xúc, ước mơ, phiêu lưu'],
    ['notting','Notting Hill',1999,2,'Tình cảm','hội thoại tự nhiên, thành ngữ Anh–Anh'],
    ['legally','Legally Blonde',2001,2,'Hài','trường luật, thuyết phục, tranh luận'],
    ['hp1','Harry Potter and the Sorcerer’s Stone',2001,2,'Giả tưởng','từ miêu tả, trường học, phép thuật'],
    ['happy','The Pursuit of Happyness',2006,2,'Chính kịch','tiền bạc, phỏng vấn, nghị lực'],
    ['lasso','Ted Lasso','Series',2,'Hài – Thể thao','động viên, thành ngữ, nhóm làm việc'],
    ['modern','Modern Family','Series',2,'Hài tình huống','gia đình, nói nhanh, mỉa mai'],
    ['goodwill','Good Will Hunting',1997,3,'Chính kịch','tâm lý, tiếng lóng, học thuật'],
    ['king','The King’s Speech',2010,3,'Lịch sử','trang trọng, phát âm, chính trị'],
    ['social','The Social Network',2010,3,'Chính kịch','kinh doanh, luật, tốc độ rất nhanh'],
    ['sherlock','Sherlock','Series',3,'Trinh thám','suy luận, từ học thuật, Anh–Anh']
  ].map(a => ({ id:a[0], title:a[1], year:a[2], lv:a[3], genre:a[4], themes:a[5] }));

  const LV = { 1:'Dễ • A2–B1', 2:'Vừa • B1–B2', 3:'Khó • B2–C1' };
  const ST = { want:'Muốn xem', watching:'Đang xem', done:'Đã xem' };
  const NEXT = { '':'want', want:'watching', watching:'done', done:'' };

  // Persistent state
  let st = {
    status: {},
    words: {},
    quotes: [],
    history: [],        // [{id, title, author, authorId, thumb, duration, at}]
    playlists: {},      // name -> [{id, title, author, authorId, thumb, duration}]
    notes: {},          // videoId -> [{time, text}]
    autoNext: true
  };
  DEFAULT_PLAYLISTS.forEach(p => { st.playlists[p] = []; });

  try {
    const legacy = JSON.parse(localStorage.getItem(LEGACY_KEY) || '{}');
    const parsed = JSON.parse(localStorage.getItem(KEY) || '{}');
    st = Object.assign(st, legacy, parsed);
    if (!Array.isArray(st.quotes)) st.quotes = [];
    if (!Array.isArray(st.history)) st.history = [];
    if (!st.notes || typeof st.notes !== 'object') st.notes = {};
    if (!st.playlists || typeof st.playlists !== 'object') st.playlists = {};
    DEFAULT_PLAYLISTS.forEach(p => { if (!Array.isArray(st.playlists[p])) st.playlists[p] = []; });
  } catch (e) {}

  const save = () => {
    try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {}
  };
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const escJs = s => esc(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, ' ').replace(/\r/g, '');

  const f = { q:'', lv:'0', s:'' };
  let activeId = null, idx = null, idxLen = -1;

  // YouTube runtime state
  let ytPlayer = null;
  let ytApiLoaded = false;
  let ytApiReady = false;
  let ytPlayerMode = 'youtube'; // 'youtube' | 'alt'
  let currentVideo = null;      // {id, title, author, authorId, thumb, duration, desc, publishedText, likeCount, viewCount}
  let currentRecs = [];
  let currentQueue = [];        // active playlist queue if playing from playlist
  let currentQueueIdx = -1;
  let currentTranscript = [];   // [{start, end, src, vi, en, zh, ko, ja}]
  let rawEnCues = [];
  let rawViCues = [];
  let transcriptLangMode = 'both'; // Mặc định: Ngôn ngữ gốc + Tiếng Việt ('both' | 'all5' | 'vi' | 'en' | 'zh' | 'ko' | 'ja')
  let transcriptAutoScroll = true;
  let activeTranscriptIdx = -1;
  let activeWordPct = -1;
  let syncTimer = null;
  let translateRunId = 0;
  let videoLoadRunId = 0;
  let autoSpeechRec = null;
  let autoSpeechWanted = false;
  let autoSpeechLang = 'en-US';
  let asrSourceLang = (() => { try { return localStorage.getItem('lexigram_asr_lang') || 'auto'; } catch (e) { return 'auto'; } })();
  let asrEngineMode = (() => { try { return localStorage.getItem('lexigram_asr_mode') || 'server'; } catch (e) { return 'server'; } })();
  let asrQuality = (() => { try { return localStorage.getItem('lexigram_asr_quality') || 'auto'; } catch (e) { return 'auto'; } })();
  let ytCaptionsUsed = false;
  let playedVideoIds = new Set();
  let errorSkipCount = 0;
  let asrJobId = null;
  let asrPollTimer = null;
  let asrSinceIdx = 0;
  let isMini = false;
  let suggestTimer = null;
  let activeSubView = 'search'; // 'search' | 'history' | 'playlists' | 'channel'
  let activePlaylistName = 'Xem sau';
  let activeChannelData = null;
  const prefetchedCaptionIds = new Set();

  // Local video player state
  let enCues = [], viCues = [], activeEnCue = null, activeViCue = null;
  let videoUrl = null, showViSub = true, showEnSub = true;

  // ============================================================
  // HELPERS
  // ============================================================
  function fmtDuration(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const rem = s % 60;
    if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
    return `${m}:${String(rem).padStart(2, '0')}`;
  }

  function fmtNum(v) {
    const n = Number(v) || 0;
    if (!n) return '';
    if (n >= 1e6) return (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M';
    if (n >= 1e3) return Math.round(n / 1e3) + 'K';
    return String(n);
  }

  function thumbUrl(id, arr) {
    if (Array.isArray(arr) && arr.length) {
      const m = arr.find(t => t.quality === 'medium') || arr.find(t => t.quality === 'high') || arr[0];
      if (m && m.url) return m.url.startsWith('//') ? 'https:' + m.url : m.url;
    }
    return `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
  }

  async function fetchJson(url, ms = 8000) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), ms);
    try {
      const res = await fetch(url, { signal: ctrl.signal });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  async function fetchText(url, ms = 8000) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), ms);
    try {
      const res = await fetch(url, { signal: ctrl.signal });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await res.text();
    } finally {
      clearTimeout(timer);
    }
  }

  async function invFetch(path, ms = 7500) {
    const bases = [activeBase, ...INVIDIOUS_BASES.filter(b => b !== activeBase)];
    for (const base of bases) {
      try {
        const data = await fetchJson(base + path, ms);
        activeBase = base;
        return data;
      } catch (e) {
        console.warn('Invidious error:', base, path, e);
      }
    }
    throw new Error('All Invidious instances failed');
  }

  function toast(msg, type = 'info') {
    if (typeof showToast === 'function') showToast(msg, type);
  }

  // ============================================================
  // OXFORD 6000 LOOKUP ENGINE
  // ============================================================
  function buildIndex() {
    idx = new Map();
    if (!Array.isArray(allVocab)) return;
    allVocab.forEach(w => {
      const k = String(w.word || '').toLowerCase().trim();
      if (/^[a-z]+$/.test(k) && !idx.has(k)) idx.set(k, w);
    });
    idxLen = allVocab.length;
  }

  function findWord(raw) {
    if (!idx || idxLen !== allVocab.length) buildIndex();
    let w = String(raw || '').toLowerCase().replace(/[^a-z']/g, '');
    if (/n't$|'/.test(w)) w = w.replace(/n't$/, '').replace(/'.*$/, '');
    if (w.length < 2) return null;
    const c = [w];
    if (w.endsWith('ies')) c.push(w.slice(0,-3)+'y');
    if (w.endsWith('es')) c.push(w.slice(0,-2));
    if (w.endsWith('s')) c.push(w.slice(0,-1));
    if (w.endsWith('ied')) c.push(w.slice(0,-3)+'y');
    if (w.endsWith('ed')) c.push(w.slice(0,-2), w.slice(0,-1));
    if (w.endsWith('ing')) { const b = w.slice(0,-3); c.push(b, b+'e'); if (/(.)\1$/.test(b)) c.push(b.slice(0,-1)); }
    if (w.endsWith('ly')) c.push(w.slice(0,-2));
    for (const x of c) if (idx.has(x)) return idx.get(x);
    return null;
  }

  function parseTimestamp(ts) {
    const m = String(ts || '').trim().replace(',', '.').match(/(?:(\d+):)?(\d{1,2}):(\d{2})(?:\.(\d+))?/);
    if (!m) return 0;
    return Number(m[1] || 0) * 3600 + Number(m[2] || 0) * 60 + Number(m[3] || 0) + Number((m[4] || '0').padEnd(3, '0').slice(0, 3)) / 1000;
  }

  function decodeEntities(str) {
    const el = document.createElement('textarea');
    el.innerHTML = String(str || '');
    return el.value;
  }

  function cleanCueText(raw) {
    return decodeEntities(String(raw || ''))
      .replace(/<[^>]+>|\{[^}]+\}/g, ' ')
      .replace(/&gt;|&lt;/g, ' ')
      .replace(/^\s*(>>|—|-)+\s*/g, '')
      .replace(/\s*>>\s*/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function parseSubtitles(text) {
    const clean = String(text || '').replace(/^\uFEFF/, '').replace(/\r/g, '');
    const blocks = clean.split(/\n\s*\n/);
    const rawCues = [];
    for (const b of blocks) {
      const lines = b.split('\n').map(l => l.trim()).filter(Boolean);
      const timeIdx = lines.findIndex(l => l.includes('-->'));
      if (timeIdx < 0) continue;
      const parts = lines[timeIdx].split('-->');
      const start = parseTimestamp(parts[0]);
      const end = parseTimestamp(parts[1]);
      const body = cleanCueText(lines.slice(timeIdx + 1).join(' '));
      if (body && end >= start) rawCues.push({ start, end, text: body });
    }
    rawCues.sort((a, b) => a.start - b.start);

    // Deduplicate rolling auto-generated captions (e.g. YouTube VTT overlap)
    const cues = [];
    for (const c of rawCues) {
      if (!cues.length) { cues.push({ ...c }); continue; }
      const prev = cues[cues.length - 1];
      const pTxt = prev.text.toLowerCase();
      const cTxt = c.text.toLowerCase();
      const closeInTime = (c.start - prev.start) < 6;

      if (pTxt === cTxt) {
        prev.end = Math.max(prev.end, c.end);
      } else if (closeInTime && cTxt.startsWith(pTxt)) {
        // Current cue is a longer continuation of previous cue -> replace previous text
        prev.text = c.text;
        prev.end = Math.max(prev.end, c.end);
      } else if (closeInTime && pTxt.endsWith(cTxt)) {
        // Current cue is just the trailing half of previous cue -> extend previous end
        prev.end = Math.max(prev.end, c.end);
      } else {
        // Trim overlapping prefix if rolling window kept previous tail
        const pWords = prev.text.split(' ');
        const cWords = c.text.split(' ');
        let overlap = 0;
        const maxOv = Math.min(pWords.length, cWords.length, 8);
        for (let k = maxOv; k >= 2; k--) {
          if (pWords.slice(-k).join(' ').toLowerCase() === cWords.slice(0, k).join(' ').toLowerCase()) {
            overlap = k;
            break;
          }
        }
        const finalText = overlap > 0 ? cWords.slice(overlap).join(' ').trim() : c.text;
        if (finalText) {
          cues.push({ start: c.start, end: c.end, text: finalText });
        }
      }
    }

    // Smooth cue end times so highlight transitions cleanly without dead gaps
    for (let i = 0; i < cues.length - 1; i++) {
      if (cues[i].end > cues[i + 1].start || (cues[i + 1].start - cues[i].end) < 0.8) {
        cues[i].end = Math.max(cues[i].start + 0.4, cues[i + 1].start);
      }
    }
    return cues;
  }

  function mergeBilingualCues(enList, viList) {
    if (enList.length && !viList.length) {
      return enList.map(c => ({ start: c.start, end: c.end, en: c.text, vi: '' }));
    }
    if (!enList.length && viList.length) {
      return viList.map(c => ({ start: c.start, end: c.end, en: '', vi: c.text }));
    }
    if (!enList.length && !viList.length) return [];

    // Primary timeline = English; align nearest/overlapping Vietnamese cue
    return enList.map(e => {
      const mid = (e.start + e.end) / 2;
      const matched = [];
      for (const v of viList) {
        if ((v.end - v.start) > 20) continue; // ignore giant watermark/title-length cues
        const overlaps = v.start < e.end + 0.3 && v.end > e.start - 0.3;
        const closeMid = Math.abs((v.start + v.end) / 2 - mid) < 1.2;
        if (overlaps || closeMid) matched.push(v.text);
      }
      return {
        start: e.start,
        end: e.end,
        en: e.text,
        vi: [...new Set(matched)].join(' ')
      };
    });
  }

  function renderProgressWords(text, pct, isActive) {
    const words = String(text || '').split(/\s+/).filter(Boolean);
    if (!words.length) return '';
    if (!isActive) {
      return words.map(tok =>
        `<span onclick="event.stopPropagation(); mvLookupWord('${escJs(tok)}')" class="cursor-pointer hover:text-emerald-200 transition-colors">${esc(tok)}</span>`
      ).join(' ');
    }
    const litCount = Math.max(1, Math.min(words.length, Math.ceil((pct / 100) * words.length)));
    return words.map((tok, i) => {
      const cls = i < litCount
        ? 'text-emerald-300 font-bold bg-emerald-500/20 rounded px-0.5 cursor-pointer'
        : 'text-white/75 font-medium hover:text-emerald-200 cursor-pointer';
      return `<span onclick="event.stopPropagation(); mvLookupWord('${escJs(tok)}')" class="${cls} transition-colors">${esc(tok)}</span>`;
    }).join(' ');
  }

  function startTranscriptSync() {
    stopTranscriptSync();
    syncTimer = setInterval(updateLiveTranscriptHighlight, 250);
  }

  function stopTranscriptSync() {
    if (syncTimer) { clearInterval(syncTimer); syncTimer = null; }
  }

  function getApiBase() {
    try {
      if (window.location && /^https?:$/i.test(window.location.protocol)) {
        const h = window.location.hostname;
        if (h === 'localhost' || h === '127.0.0.1' || h === '[::1]') return window.location.origin;
      }
    } catch (e) {}
    return 'http://127.0.0.1:8000';
  }

  function detectSpeechLang(title) {
    const t = String(title || '');
    if (/[\uac00-\ud7af\u1100-\u11ff]/.test(t)) return 'ko-KR';
    if (/[\u3040-\u30ff]/.test(t)) return 'ja-JP';
    if (/[\u4e00-\u9fff\u3400-\u4dbf]/.test(t)) return 'zh-CN';
    if (/[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(t)) return 'vi-VN';
    return 'en-US';
  }

  function langCodeToLabel(code) {
    const c = String(code || '').toLowerCase();
    if (c.startsWith('zh')) return 'Trung';
    if (c.startsWith('ko')) return 'Hàn';
    if (c.startsWith('ja')) return 'Nhật';
    if (c.startsWith('vi')) return 'Việt';
    if (c.startsWith('en')) return 'Anh';
    return 'Tự dò';
  }

  function cueLangList() {
    if (transcriptLangMode === 'all5') return ['vi', 'en', 'zh', 'ko', 'ja'];
    if (transcriptLangMode === 'both') return ['src', 'vi'];
    if (transcriptLangMode === 'vi-first') return ['vi', 'src'];
    if (String(transcriptLangMode).startsWith('pair-')) return ['src', String(transcriptLangMode).slice(5)];
    return [transcriptLangMode];
  }

  window.mvSetCaptionPair = function (target) {
    transcriptLangMode = target === 'vi' ? 'both' : target === 'vi-first' ? 'vi-first' : ('pair-' + target);
    renderTranscript();
  };

  function renderProgressGeneric(text, pct, isActive) {
    const s = String(text || '');
    if (!isActive || pct <= 0) return esc(s);
    const hasSpace = /\s/.test(s.trim());
    const units = hasSpace ? s.trim().split(/\s+/) : Array.from(s);
    const lit = Math.max(1, Math.min(units.length, Math.ceil((pct / 100) * units.length)));
    const sep = hasSpace ? ' ' : '';
    return units.map((u, i) =>
      i < lit
        ? `<span class="text-emerald-200 font-bold bg-emerald-500/25 rounded px-0.5">${esc(u)}</span>`
        : `<span class="text-white/75">${esc(u)}</span>`
    ).join(sep);
  }

  function renderCueLangLines(cue, pct, isActive) {
    const order = cueLangList();
    const seen = new Set();
    const meta = {
      vi: { badge: 'VI', cls: isActive ? 'text-amber-200 font-bold text-sm' : 'text-amber-200/85 font-medium', bCls: 'bg-amber-500/20 text-amber-300' },
      en: { badge: 'EN', cls: isActive ? 'text-emerald-200 font-semibold text-sm' : 'text-slate-100', bCls: 'bg-emerald-500/20 text-emerald-300' },
      zh: { badge: 'ZH', cls: isActive ? 'text-rose-200 font-semibold text-sm' : 'text-rose-200/85', bCls: 'bg-rose-500/20 text-rose-300' },
      ko: { badge: 'KO', cls: isActive ? 'text-sky-200 font-semibold text-sm' : 'text-sky-200/85', bCls: 'bg-sky-500/20 text-sky-300' },
      ja: { badge: 'JA', cls: isActive ? 'text-violet-200 font-semibold text-sm' : 'text-violet-200/85', bCls: 'bg-violet-500/20 text-violet-300' }
    };
    const rows = [];
    for (let k of order) {
      if (k === 'src') k = (cue.src || 'en');
      if (seen.has(k)) continue;
      seen.add(k);
      const text = cue[k] || '';
      if (!text) continue;
      const m = meta[k] || meta.en;
      let inner = '';
      if (k === 'en') {
        inner = renderProgressWords(text, isActive ? pct : 0, isActive);
      } else if (k === 'zh') {
        inner = `<span onclick="event.stopPropagation(); if(window.lexiAudio) lexiAudio.speakZh('${escJs(text)}')" class="cursor-pointer hover:underline" title="Bấm để nghe phát âm tiếng Trung">${renderProgressGeneric(text, pct, isActive)}</span>`;
      } else if (k === 'vi') {
        inner = `<span onclick="event.stopPropagation(); if(window.lexiAudio) lexiAudio.speakVi('${escJs(text)}')" class="cursor-pointer hover:underline" title="Bấm để nghe tiếng Việt">${isActive ? esc(text) : esc(text)}</span>`;
      } else {
        inner = renderProgressGeneric(text, pct, isActive);
      }
      const liveTag = (isActive && k === (cue.src || 'en')) ? `<span class="px-1 py-0.5 rounded text-[8px] font-extrabold bg-emerald-500 text-slate-950 shrink-0">ĐANG NÓI</span>` : '';
      rows.push(`<div class="mv-cue-line mv-cue-${k} flex items-start gap-1.5 leading-snug ${m.cls}">${liveTag}<span class="px-1 py-0.5 rounded text-[9px] font-extrabold shrink-0 ${m.bCls}">${m.badge}</span><span class="min-w-0 flex-1">${inner}</span></div>`);
    }
    return rows.join('');
  }

  function stopServerAudioAsr() {
    if (asrPollTimer) { clearInterval(asrPollTimer); asrPollTimer = null; }
    if (asrJobId) {
      const oldJob = asrJobId;
      asrJobId = null;
      fetch(`${getApiBase()}/api/asr/stop?job=${encodeURIComponent(oldJob)}`).catch(() => {});
    }
    asrSinceIdx = 0;
  }

  async function translateFiveClient(text, srcHint) {
    const clean = String(text || '').trim();
    if (!clean) return { src: 'en', vi: '', en: '', zh: '', ko: '', ja: '' };
    const sl = String(srcHint || 'auto');
    try {
      const r = await fetch(`${getApiBase()}/api/translate5?sl=${encodeURIComponent(sl)}&q=${encodeURIComponent(clean)}`);
      if (r.ok) return await r.json();
    } catch (e) {}
    const sk = sl.startsWith('zh') ? 'zh' : sl.startsWith('ko') ? 'ko' : sl.startsWith('ja') ? 'ja' : sl.startsWith('vi') ? 'vi' : 'en';
    const sg = sk === 'zh' ? 'zh-CN' : sk;
    const out = { src: sk, vi: '', en: '', zh: '', ko: '', ja: '' };
    out[sk] = clean;
    const targets = [['vi','vi'],['en','en'],['zh','zh-CN'],['ko','ko'],['ja','ja']].filter(([k]) => k !== sk);
    await Promise.all(targets.map(async ([k, g]) => {
      try {
        const [tr] = await translateChunkGTX([clean], sg, g);
        out[k] = tr || '';
      } catch (e) {}
    }));
    return out;
  }

  function appendLiveCueRow(cue, cueIdx) {
    const trEl = document.getElementById('mv-yt-transcript');
    if (trEl) {
      if (cueIdx === 0 && trEl.querySelector('.mv-tr-empty')) trEl.innerHTML = '';
      const row = document.createElement('div');
      row.id = `mv-cue-${cueIdx}`;
      row.onclick = () => mvSeekTo(Math.floor(cue.start));
      row.className = 'mv-cue-row flex items-start gap-2.5 py-2 px-3 rounded-xl hover:bg-slate-800/60 border-l-2 border-transparent text-xs transition-all opacity-90 cursor-pointer';
      row.innerHTML = `
        <span class="text-[10px] font-mono text-emerald-400 shrink-0 pt-0.5">${fmtDuration(cue.start)}</span>
        <div class="mv-cue-text-wrap min-w-0 flex-1 space-y-1">${renderCueLangLines(cue, 0, false)}</div>
      `;
      trEl.appendChild(row);
      if (transcriptAutoScroll) trEl.scrollTo({ top: trEl.scrollHeight, behavior: 'smooth' });
    }
  }

  function updateLiveBarWithCue(cue, pct) {
    const liveBox = document.getElementById('mv-yt-live-sub');
    const liveMulti = document.getElementById('mv-live-multi');
    const liveProg = document.getElementById('mv-live-progress');
    const liveTime = document.getElementById('mv-live-time');
    if (liveBox) liveBox.classList.remove('hidden');
    if (liveMulti) {
      liveMulti.innerHTML = renderCueLangLines(cue, pct, true);
    }
    if (liveProg) liveProg.style.width = `${Math.max(4, Math.min(100, pct || 0))}%`;
    if (liveTime) liveTime.textContent = `${fmtDuration(cue.start)} → ${fmtDuration(cue.end)}`;
  }

  async function startServerAudioAsr(vid, startOffset = 0) {
    const myLoad = videoLoadRunId;
    stopServerAudioAsr();
    stopAutoLiveSpeech();
    const stEl = document.getElementById('mv-tr-status');
    const trEl = document.getElementById('mv-yt-transcript');
    const langParam = asrSourceLang || 'auto';
    const titleHint = (currentVideo && currentVideo.title) || '';

    if (stEl) stEl.textContent = `🎧 Đang tách âm thanh video (${langCodeToLabel(langParam)})…`;
    if (trEl && !currentTranscript.length) {
      trEl.innerHTML = `<div class="mv-tr-empty text-xs text-slate-400 py-3">Đang tách &amp; nhận diện trực tiếp từ <b>âm thanh thật của video</b> (${langCodeToLabel(langParam)} → 5 ngôn ngữ VI / EN / ZH / KO / JA)… không cần phụ đề gốc!</div>`;
    }

    try {
      const startUrl = `${getApiBase()}/api/asr/start?vid=${encodeURIComponent(vid)}&lang=${encodeURIComponent(langParam)}&start=${Math.floor(startOffset || 0)}&title=${encodeURIComponent(titleHint)}${asrQuality !== 'auto' ? '&q=' + encodeURIComponent(asrQuality) : ''}`;
      const r = await fetch(startUrl);
      const data = await r.json();
      if (myLoad !== videoLoadRunId) return;
      if (!r.ok || !data.ok || !data.jobId) throw new Error(data.error || 'server ASR error');
      asrJobId = data.jobId;
      asrSinceIdx = 0;

      const pollOnce = async () => {
        if (!asrJobId || myLoad !== videoLoadRunId) return;
        try {
          const pr = await fetch(`${getApiBase()}/api/asr/poll?job=${encodeURIComponent(asrJobId)}&since=${asrSinceIdx}`);
          const pd = await pr.json();
          if (myLoad !== videoLoadRunId || !pd.ok) return;

          if (Array.isArray(pd.cues) && pd.cues.length) {
            for (const c of pd.cues) {
              const hasCaptionEquivalent = currentTranscript.some(existing =>
                Math.abs((existing.start || 0) - (c.start || 0)) < 2.5 &&
                String(existing.en || existing[c.src] || '').trim().slice(0, 24).toLowerCase() ===
                String(c.en || c[c.src] || '').trim().slice(0, 24).toLowerCase()
              );
              if (hasCaptionEquivalent) continue;
              const idx = currentTranscript.length;
              currentTranscript.push(c);
              appendLiveCueRow(c, idx);
            }
            asrSinceIdx = pd.nextSince || (asrSinceIdx + pd.cues.length);
            startTranscriptSync();
            if (activeTranscriptIdx < 0) updateLiveBarWithCue(currentTranscript[0], 100);
          }

          if (stEl) {
            const lName = langCodeToLabel(pd.lang);
            const eng = pd.engine && pd.engine.startsWith('whisper') ? `Whisper${pd.model ? ' ' + pd.model : ''}${pd.device ? ' • ' + pd.device.toUpperCase() : ''}` : 'Google STT';
            if (pd.status === 'downloading') stEl.textContent = `🎧 Đang tải luồng âm thanh video…`;
            else if (pd.status === 'loading_model') stEl.textContent = `🧠 Đang nạp model Whisper (lần đầu sẽ tải ~0.5–1.6GB, chờ chút)…`;
            else if (pd.status === 'detecting') stEl.textContent = `🔎 Đang dò ngôn ngữ trong âm thanh…`;
            else if (pd.status === 'transcribing') stEl.textContent = pd.engine && pd.engine.startsWith('whisper')
              ? `🎧 ${eng} • nhận diện ${lName}: ${pd.pct || 0}% • ${currentTranscript.length} câu → Việt`
              : `🎧 Đang nghe âm thanh (${lName}: ${pd.progress}/${pd.total || '?'}, ${currentTranscript.length} câu → 5 ngôn ngữ)`;
            else if (pd.status === 'done') stEl.textContent = currentTranscript.length
              ? `✓ Đã dịch ${currentTranscript.length} câu từ âm thanh (${lName} → VI/EN/ZH/KO/JA) • ${eng}`
              : `⚠ Không nghe thấy lời nói/lời hát rõ trong video này. Thử chọn đúng ngôn ngữ hoặc chất lượng "Tốt nhất".`;
            else if (pd.status === 'error') stEl.textContent = `Lỗi tách âm thanh: ${String(pd.error || '').slice(0, 120)} — tự chuyển sang Live Mic…`;
          }

          if (pd.status === 'done' || pd.status === 'error' || pd.status === 'cancelled') {
            if (asrPollTimer) { clearInterval(asrPollTimer); asrPollTimer = null; }
            if (pd.status === 'error') startAutoLiveSpeech();
          }
        } catch (e) {}
      };

      pollOnce();
      asrPollTimer = setInterval(pollOnce, 1500);
    } catch (e) {
      if (myLoad !== videoLoadRunId) return;
      if (stEl) stEl.textContent = 'Không kết nối được server ASR — tự chuyển Live Mic…';
      startAutoLiveSpeech();
    }
  }

  function startAudioTranslationAuto(vid, startOffset = 0) {
    if (asrEngineMode === 'mic') startAutoLiveSpeech();
    else startServerAudioAsr(vid, startOffset);
  }

  window.mvRefineWithAudio = function () {
    if (!currentVideo) return;
    if (typeof startServerAudioAsr === 'function') {
      startServerAudioAsr(currentVideo.id, getCurrentTime() > 5 ? getCurrentTime() : 0);
    }
  };

  window.mvGeminiTranscribe = function () {
    if (!currentVideo) return;
    const status = document.getElementById('mv-tr-status');
    fetch(`${getApiBase()}/api/gemini/status`).then(r => r.json()).then(s => {
      if (!s.ok) {
        if (status) status.textContent = 'Gemini chưa cấu hình: tạo .env từ .env.example';
        toast('Chưa cấu hình GEMINI_API_KEY trong .env', 'warning');
        return;
      }
      if (status) status.textContent = 'Gemini: đang gửi âm thanh để tạo transcript…';
      fetch(`${getApiBase()}/api/gemini/start?vid=${encodeURIComponent(currentVideo.id)}`)
        .then(r => r.json()).then(d => {
          if (!d.ok) throw new Error(d.error || 'Không khởi tạo được Gemini');
          const job = d.jobId;
          const poll = setInterval(async () => {
            try {
              const p = await (await fetch(`${getApiBase()}/api/gemini/poll?job=${encodeURIComponent(job)}`)).json();
              if (status) status.textContent = `Gemini: ${p.status}${p.pct ? ' ' + p.pct + '%' : ''}`;
              if (p.status === 'done') {
                clearInterval(poll);
                if (Array.isArray(p.cues) && p.cues.length) {
                  const existing = new Set(currentTranscript.map(c => `${Math.round(c.start)}|${String(c.en || c[c.src] || '').slice(0, 20)}`));
                  p.cues.forEach(c => {
                    const key = `${Math.round(c.start)}|${String(c.text || '').slice(0, 20)}`;
                    if (!existing.has(key)) currentTranscript.push({
                      start:c.start, end:c.end, src:c.src || 'gemini',
                      en:c.en || c.text, vi:c.vi || c.text,
                      zh:c.zh || c.text, ko:c.ko || c.text, ja:c.ja || c.text
                    });
                  });
                  currentTranscript.sort((a,b) => (a.start || 0) - (b.start || 0));
                  renderTranscript();
                  startTranscriptSync();
                  if (status) status.textContent = `Gemini: đã thêm ${p.cues.length} đoạn`;
                }
              } else if (p.status === 'error') {
                clearInterval(poll);
                if (status) status.textContent = 'Gemini lỗi: ' + String(p.error || '').slice(0, 120);
              }
            } catch (e) {}
          }, 2000);
        }).catch(e => { if (status) status.textContent = String(e.message || e); });
    }).catch(() => {});
  };

  window.mvGeminiTranscribeAuto = function () {
    fetch(`${getApiBase()}/api/gemini/status`).then(r => r.json()).then(s => {
      if (s.ok) window.mvGeminiTranscribe();
    }).catch(() => {});
  };

  window.mvSetAsrLang = function (lang) {
    asrSourceLang = lang || 'auto';
    try { localStorage.setItem('lexigram_asr_lang', asrSourceLang); } catch (e) {}
    if (currentVideo) {
      const startAt = getCurrentTime() > 5 ? getCurrentTime() : 0;
      resetTranscriptState();
      startAudioTranslationAuto(currentVideo.id, startAt);
    }
  };

  window.mvSetAsrQuality = function (q) {
    asrQuality = q || 'auto';
    try { localStorage.setItem('lexigram_asr_quality', asrQuality); } catch (e) {}
    if (currentVideo) {
      const startAt = getCurrentTime() > 5 ? getCurrentTime() : 0;
      resetTranscriptState();
      startAudioTranslationAuto(currentVideo.id, startAt);
    }
  };

  window.mvSetAsrMode = function (mode) {
    asrEngineMode = mode === 'mic' ? 'mic' : 'server';
    try { localStorage.setItem('lexigram_asr_mode', asrEngineMode); } catch (e) {}
    ['server', 'mic'].forEach(m => {
      const b = document.getElementById('mv-asr-mode-' + m);
      if (b) b.className = m === asrEngineMode
        ? 'px-2 py-0.5 rounded bg-rose-600/30 border border-rose-500/50 text-rose-200 font-bold'
        : 'px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-400 hover:text-white';
    });
    if (currentVideo) {
      const startAt = getCurrentTime() > 5 ? getCurrentTime() : 0;
      resetTranscriptState();
      startAudioTranslationAuto(currentVideo.id, startAt);
    }
  };

  window.mvRestartAsr = function () {
    if (!currentVideo) return;
    const startAt = getCurrentTime() > 5 ? getCurrentTime() : 0;
    resetTranscriptState();
    startAudioTranslationAuto(currentVideo.id, startAt);
  };

  function stopAutoLiveSpeech() {
    autoSpeechWanted = false;
    if (autoSpeechRec) {
      try {
        autoSpeechRec.onend = null;
        autoSpeechRec.stop();
      } catch (e) {}
      autoSpeechRec = null;
    }
  }

  function startAutoLiveSpeech() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const stEl = document.getElementById('mv-tr-status');
    const trEl = document.getElementById('mv-yt-transcript');
    if (!SR) {
      if (stEl) stEl.textContent = 'Trình duyệt chưa hỗ trợ nghe trực tiếp';
      return;
    }
    if (!currentVideo) return;

    stopAutoLiveSpeech();
    autoSpeechWanted = true;
    autoSpeechLang = (asrSourceLang && asrSourceLang !== 'auto') ? asrSourceLang : detectSpeechLang(currentVideo.title);
    const slShort = autoSpeechLang.startsWith('zh') ? 'zh' : autoSpeechLang.startsWith('ko') ? 'ko' : autoSpeechLang.startsWith('ja') ? 'ja' : autoSpeechLang.startsWith('vi') ? 'vi' : 'en';
    const myLoad = videoLoadRunId;

    if (stEl) stEl.textContent = `🎙 Live Mic (${langCodeToLabel(autoSpeechLang)} → 5 ngôn ngữ VI/EN/ZH/KO/JA)…`;
    if (trEl && !currentTranscript.length) {
      trEl.innerHTML = `<div class="mv-tr-empty text-xs text-slate-400 py-2">Đang nghe âm thanh trực tiếp bằng micro (${langCodeToLabel(autoSpeechLang)}) và dịch tức thì ra <b>5 ngôn ngữ (VI / EN / ZH / KO / JA)</b>…</div>`;
    }

    const rec = new SR();
    rec.lang = autoSpeechLang;
    rec.continuous = true;
    rec.interimResults = true;
    autoSpeechRec = rec;

    rec.onresult = async (ev) => {
      if (!autoSpeechWanted || myLoad !== videoLoadRunId) return;
      let interim = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const res = ev.results[i];
        const txt = String(res[0]?.transcript || '').trim();
        if (!txt) continue;
        if (res.isFinal) {
          const t = getCurrentTime();
          const cue = { start: t, end: t + 5, src: slShort, vi: '', en: '', zh: '', ko: '', ja: '' };
          cue[slShort] = txt;
          const cueIdx = currentTranscript.length;
          currentTranscript.push(cue);
          appendLiveCueRow(cue, cueIdx);
          updateLiveBarWithCue(cue, 100);

          try {
            const tr5 = await translateFiveClient(txt, autoSpeechLang);
            if (!autoSpeechWanted || myLoad !== videoLoadRunId) return;
            Object.assign(currentTranscript[cueIdx], tr5);
            const row = document.getElementById(`mv-cue-${cueIdx}`);
            if (row) {
              const box = row.querySelector('.mv-cue-text-wrap');
              if (box) box.innerHTML = renderCueLangLines(currentTranscript[cueIdx], 100, cueIdx === currentTranscript.length - 1);
            }
            if (cueIdx === currentTranscript.length - 1) {
              updateLiveBarWithCue(currentTranscript[cueIdx], 100);
            }
          } catch (e) {}
        } else {
          interim += (interim ? ' ' : '') + txt;
        }
      }

      if (interim) {
        const liveBox = document.getElementById('mv-yt-live-sub');
        const liveMulti = document.getElementById('mv-live-multi');
        if (liveBox) liveBox.classList.remove('hidden');
        if (liveMulti) liveMulti.innerHTML = `<div class="text-slate-300 italic text-xs sm:text-sm">${esc(interim)}</div>`;
      }
    };

    rec.onerror = (ev) => {
      if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
        autoSpeechWanted = false;
        if (stEl) stEl.textContent = 'Cần cấp quyền Micro để tự nghe âm thanh';
      }
    };

    rec.onend = () => {
      if (autoSpeechWanted && myLoad === videoLoadRunId && currentVideo) {
        try { rec.start(); } catch (e) {}
      }
    };

    try {
      rec.start();
    } catch (e) {
      autoSpeechWanted = false;
    }
  }

  function resetTranscriptState() {
    translateRunId++;
    stopServerAudioAsr();
    stopAutoLiveSpeech();
    currentTranscript = [];
    rawEnCues = [];
    rawViCues = [];
    activeTranscriptIdx = -1;
    activeWordPct = -1;

    const liveBox = document.getElementById('mv-yt-live-sub');
    const liveMulti = document.getElementById('mv-live-multi');
    const trEl = document.getElementById('mv-yt-transcript');
    const stEl = document.getElementById('mv-tr-status');
    if (liveBox) liveBox.classList.add('hidden');
    if (liveMulti) liveMulti.innerHTML = '';
    if (stEl) stEl.textContent = '';
    if (trEl) trEl.innerHTML = '';
  }

  function updateLiveTranscriptHighlight() {
    // Detect if the user switched videos directly inside the YouTube iframe ("More videos" / end screen)
    try {
      if (ytPlayer && typeof ytPlayer.getVideoData === 'function' && currentVideo) {
        const vd = ytPlayer.getVideoData();
        if (vd && vd.video_id && vd.video_id !== currentVideo.id) {
          const newId = vd.video_id;
          const newTitle = vd.title || 'Video YouTube';
          currentVideo = {
            id: newId,
            title: newTitle,
            author: vd.author || '',
            authorId: '',
            thumb: thumbUrl(newId),
            duration: ''
          };
          addToHistory(currentVideo);
          const ext = document.getElementById('mv-yt-open-ext');
          const titleEl = document.getElementById('mv-yt-now-playing');
          const miniTitle = document.getElementById('mv-mini-title');
          if (ext) ext.href = `https://www.youtube.com/watch?v=${newId}`;
          if (titleEl) titleEl.textContent = newTitle;
          if (miniTitle) miniTitle.textContent = newTitle;
          loadVideoDetailsAndTranscript(newId);
          renderNotes();
          return;
        }
      }
    } catch (e) {}

    if (!currentTranscript.length) return;
    const t = getCurrentTime();
    if (t <= 0 && (!ytPlayer || typeof ytPlayer.getPlayerState !== 'function')) return;

    let idxHit = -1;
    for (let i = 0; i < currentTranscript.length; i++) {
      if (t >= currentTranscript[i].start && t < currentTranscript[i].end) {
        idxHit = i;
        break;
      }
    }
    if (idxHit < 0) return;

    const cue = currentTranscript[idxHit];
    const dur = Math.max(0.5, cue.end - cue.start);
    const pct = Math.max(0, Math.min(100, Math.round(((t - cue.start) / dur) * 100)));
    const wordStep = Math.floor(pct / 8); // avoid excessive DOM churn

    const liveBox = document.getElementById('mv-yt-live-sub');
    const enSpan = document.getElementById('mv-live-en');
    const viSpan = document.getElementById('mv-live-vi');

    if (idxHit !== activeTranscriptIdx || wordStep !== activeWordPct) {
      // Unhighlight previous row
      if (activeTranscriptIdx >= 0 && activeTranscriptIdx !== idxHit) {
        const oldRow = document.getElementById(`mv-cue-${activeTranscriptIdx}`);
        if (oldRow) {
          oldRow.className = 'mv-cue-row flex items-start gap-2.5 py-2 px-3 rounded-xl hover:bg-slate-800/60 border-l-2 border-transparent text-xs transition-all opacity-70 cursor-pointer';
          const oldCue = currentTranscript[activeTranscriptIdx];
          const oldBox = oldRow.querySelector('.mv-cue-text-wrap');
          if (oldBox && oldCue) oldBox.innerHTML = renderCueLangLines(oldCue, 0, false);
        }
      }

      const row = document.getElementById(`mv-cue-${idxHit}`);
      if (row) {
        row.className = 'mv-cue-row flex items-start gap-2.5 py-2.5 px-3 rounded-xl bg-emerald-500/15 border-l-4 border-emerald-400 shadow-lg shadow-emerald-950/50 text-xs sm:text-sm transition-all opacity-100 cursor-pointer';
        const curBox = row.querySelector('.mv-cue-text-wrap');
        if (curBox) curBox.innerHTML = renderCueLangLines(cue, pct, true);

        if (transcriptAutoScroll && idxHit !== activeTranscriptIdx) {
          const container = document.getElementById('mv-yt-transcript');
          if (container) {
            const top = row.offsetTop - container.offsetTop - container.clientHeight / 3;
            container.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
          }
        }
      }

      updateLiveBarWithCue(cue, pct);

      activeTranscriptIdx = idxHit;
      activeWordPct = wordStep;
    }
  }

  function renderInteractiveWords(text, lookupFn = 'mvLookupWord') {
    return String(text || '').split(/(\s+)/).map(tok => {
      if (!tok.trim()) return tok;
      return `<span onclick="event.stopPropagation(); ${lookupFn}('${escJs(tok)}')" class="cursor-pointer hover:bg-emerald-500/30 hover:text-emerald-200 rounded px-0.5 transition-colors">${esc(tok)}</span>`;
    }).join('');
  }

  // ============================================================
  // YOUTUBE IFRAME API (FOR SHORTCUTS, SEEK, AUTO-NEXT, NOTES)
  // ============================================================
  function loadYtApi() {
    if (ytApiLoaded) return;
    ytApiLoaded = true;
    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = function () {
      ytApiReady = true;
      if (typeof prevReady === 'function') prevReady();
      if (currentVideo && ytPlayerMode === 'youtube' && !ytPlayer) {
        mountYtIframePlayer(currentVideo.id);
      }
    };
    const tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    document.head.appendChild(tag);
  }

  function mountYtIframePlayer(vid) {
    const host = document.getElementById('mv-yt-player-host');
    if (!host) return;
    if (ytPlayerMode === 'alt') {
      if (ytPlayer && ytPlayer.destroy) { try { ytPlayer.destroy(); } catch (e) {} ytPlayer = null; }
      host.innerHTML = `<iframe id="mv-yt-frame" class="w-full h-full" src="${activeBase}/embed/${vid}?autoplay=1" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
      return;
    }

    if (ytPlayer && typeof ytPlayer.loadVideoById === 'function') {
      ytPlayer.loadVideoById(vid);
      return;
    }

    if (ytApiReady && window.YT && window.YT.Player) {
      host.innerHTML = '<div id="mv-yt-api-target" class="w-full h-full"></div>';
      ytPlayer = new window.YT.Player('mv-yt-api-target', {
        videoId: vid,
        width: '100%',
        height: '100%',
        host: 'https://www.youtube-nocookie.com',
        playerVars: {
          autoplay: 1,
          rel: 0,
          cc_load_policy: 1,
          hl: 'en',
          modestbranding: 1,
          origin: (location.protocol === 'http:' || location.protocol === 'https:') ? location.origin : undefined
        },
        events: {
          onStateChange: (ev) => {
            if (ev.data === 1) {
              errorSkipCount = 0; // phát thành công -> reset đếm bỏ qua lỗi
              updateLiveTranscriptHighlight();
            } else if (ev.data === 0 && st.autoNext) {
              mvPlayNext();
            } else if (ev.data === 3) {
              updateLiveTranscriptHighlight();
            }
          },
          onError: (ev) => {
            // YouTube có thể chặn tuổi/kích hoạt giới hạn nhúng theo video.
            // Không che/giả danh kiểm soát của YouTube; thử nguồn dự phòng,
            // sau đó cho phép tiếp tục danh sách thay vì bị khóa ở giới hạn 4.
            const code = ev && ev.data;
            if (st.autoNext) {
              errorSkipCount++;
              toast(`Video không phát được (lỗi ${code}) — thử nguồn dự phòng/tiếp theo…`, 'warning');
              if (ytPlayerMode !== 'alt') {
                ytPlayerMode = 'alt';
                setTimeout(() => { if (currentVideo) mvSwitchYtPlayer('alt'); }, 350);
              } else {
                setTimeout(() => { if (currentVideo) mvPlayNext(); }, 1200);
              }
            } else {
              toast(`Video không thể phát trong app (lỗi ${code}).`, 'warning');
            }
          }
        }
      });
    } else {
      const origin = (location.protocol === 'http:' || location.protocol === 'https:')
        ? `&origin=${encodeURIComponent(location.origin)}` : '';
      host.innerHTML = `<iframe id="mv-yt-frame" class="w-full h-full" src="https://www.youtube-nocookie.com/embed/${vid}?autoplay=1&rel=0&cc_load_policy=1&hl=en&enablejsapi=1${origin}" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
      loadYtApi();
    }
  }

  function getCurrentTime() {
    try {
      if (ytPlayer && typeof ytPlayer.getCurrentTime === 'function') return ytPlayer.getCurrentTime() || 0;
    } catch (e) {}
    return 0;
  }

  window.mvSeekTo = function (sec) {
    try {
      if (ytPlayer && typeof ytPlayer.seekTo === 'function') {
        ytPlayer.seekTo(Math.max(0, sec), true);
        if (typeof ytPlayer.playVideo === 'function') ytPlayer.playVideo();
        return;
      }
    } catch (e) {}
    toast('Tua video hoạt động tốt nhất ở Nguồn YouTube qua run_app.bat (localhost).', 'warning');
  };

  window.mvTogglePlayPause = function () {
    try {
      if (ytPlayer && typeof ytPlayer.getPlayerState === 'function') {
        const s = ytPlayer.getPlayerState();
        if (s === 1) ytPlayer.pauseVideo(); else ytPlayer.playVideo();
      }
    } catch (e) {}
  };

  window.mvToggleMute = function () {
    try {
      if (ytPlayer && typeof ytPlayer.isMuted === 'function') {
        if (ytPlayer.isMuted()) ytPlayer.unMute(); else ytPlayer.mute();
      }
    } catch (e) {}
  };

  window.mvFullscreen = function () {
    const el = document.getElementById('mv-yt-player-host');
    if (!el) return;
    if (document.fullscreenElement) document.exitFullscreen();
    else if (el.requestFullscreen) el.requestFullscreen();
  };

  // Global keyboard shortcuts when watching YouTube (Movies tab or Mini-player active)
  document.addEventListener('keydown', (e) => {
    if (!currentVideo) return;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
    const moviesOpen = !document.getElementById('tab-movies')?.classList.contains('hidden');
    if (!moviesOpen && !isMini) return;

    if (e.code === 'Space') { e.preventDefault(); mvTogglePlayPause(); }
    else if (e.key === 'j' || e.key === 'J') { e.preventDefault(); mvSeekTo(getCurrentTime() - 10); }
    else if (e.key === 'l' || e.key === 'L') { e.preventDefault(); mvSeekTo(getCurrentTime() + 10); }
    else if (e.key === 'm' || e.key === 'M') { e.preventDefault(); mvToggleMute(); }
    else if (e.key === 'f' || e.key === 'F') { e.preventDefault(); mvFullscreen(); }
  });

  // ============================================================
  // MINI-PLAYER (PERSISTS ACROSS TABS!)
  // ============================================================
  function ensureMiniDock() {
    let dock = document.getElementById('mv-mini-dock');
    if (!dock) {
      dock = document.createElement('div');
      dock.id = 'mv-mini-dock';
      dock.className = 'hidden fixed bottom-4 left-4 z-50 w-72 sm:w-80 bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden';
      dock.innerHTML = `
        <div class="flex items-center justify-between gap-2 px-3 py-1.5 bg-slate-950 border-b border-slate-800 text-[11px]">
          <span id="mv-mini-title" class="text-white font-semibold truncate">Đang phát</span>
          <div class="flex items-center gap-1 shrink-0">
            <button onclick="mvToggleMini(false)" class="px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 font-semibold">Phóng to</button>
            <button onclick="mvCloseYouTube()" class="px-1.5 py-0.5 rounded bg-slate-800 text-rose-300 font-semibold">✕</button>
          </div>
        </div>
        <div id="mv-mini-slot" class="aspect-video bg-black"></div>
      `;
      document.body.appendChild(dock);
    }
    return dock;
  }

  window.mvToggleMini = function (force) {
    const dock = ensureMiniDock();
    const host = document.getElementById('mv-yt-player-host');
    const inlineSlot = document.getElementById('mv-yt-inline-slot');
    const miniSlot = document.getElementById('mv-mini-slot');
    const wrap = document.getElementById('mv-yt-player-wrap');
    if (!host || !inlineSlot || !miniSlot) return;

    isMini = typeof force === 'boolean' ? force : !isMini;
    if (isMini) {
      miniSlot.appendChild(host);
      dock.classList.remove('hidden');
      const mt = document.getElementById('mv-mini-title');
      if (mt && currentVideo) mt.textContent = currentVideo.title;
      if (wrap) wrap.classList.add('hidden');
    } else {
      inlineSlot.appendChild(host);
      dock.classList.add('hidden');
      if (currentVideo && wrap) wrap.classList.remove('hidden');
      if (typeof switchTab === 'function') switchTab('movies');
    }
  };

  // ============================================================
  // YOUTUBE SEARCH, AUTOCOMPLETE, FILTERS & CHANNEL PROFILE
  // ============================================================
  function extractYouTubeId(input) {
    const s = String(input || '').trim();
    if (/^[a-zA-Z0-9_-]{11}$/.test(s)) return s;
    const patterns = [
      /[?&]v=([a-zA-Z0-9_-]{11})/,
      /youtu\.be\/([a-zA-Z0-9_-]{11})/,
      /youtube\.com\/embed\/([a-zA-Z0-9_-]{11})/,
      /youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/,
      /youtube\.com\/live\/([a-zA-Z0-9_-]{11})/
    ];
    for (const p of patterns) {
      const m = s.match(p);
      if (m) return m[1];
    }
    return '';
  }

  window.mvOnSearchInput = function (val) {
    clearTimeout(suggestTimer);
    const box = document.getElementById('mv-yt-suggest');
    if (!box) return;
    const q = String(val || '').trim();
    if (q.length < 2 || extractYouTubeId(q)) {
      box.classList.add('hidden');
      return;
    }
    suggestTimer = setTimeout(async () => {
      try {
        const data = await invFetch(`/api/v1/search/suggestions?q=${encodeURIComponent(q)}`, 4000);
        const list = (data && Array.isArray(data.suggestions)) ? data.suggestions.slice(0, 7) : [];
        if (!list.length) { box.classList.add('hidden'); return; }
        box.innerHTML = list.map(s => `
          <button type="button" onclick="mvPickSuggestion('${escJs(s)}')" class="w-full text-left px-3.5 py-2 text-xs text-slate-200 hover:bg-slate-800 flex items-center gap-2">
            <span class="text-slate-500">🔍</span> <span class="truncate">${esc(s)}</span>
          </button>
        `).join('');
        box.classList.remove('hidden');
      } catch (e) {
        box.classList.add('hidden');
      }
    }, 260);
  };

  window.mvPickSuggestion = function (q) {
    const input = document.getElementById('mv-yt-input');
    const box = document.getElementById('mv-yt-suggest');
    if (input) input.value = q;
    if (box) box.classList.add('hidden');
    mvYtAction();
  };

  window.mvSwitchSubView = function (view) {
    activeSubView = view;
    ['search', 'channel', 'history', 'playlists'].forEach(v => {
      const btn = document.getElementById('mv-sv-' + v);
      if (btn) {
        btn.className = v === view
          ? 'px-3 py-1.5 rounded-lg text-xs font-bold bg-rose-600/25 border border-rose-500/40 text-rose-200'
          : 'px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 border border-slate-700 text-slate-400 hover:text-white';
      }
    });
    const out = document.getElementById('mv-yt-results');
    if (!out) return;
    out.classList.remove('hidden');
    if (view === 'history') renderHistory();
    else if (view === 'playlists') renderPlaylistsView();
    else if (view === 'channel' && activeChannelData) renderChannelView(activeChannelData);
  };

  window.mvYtAction = async function (e) {
    if (e) e.preventDefault();
    const sBox = document.getElementById('mv-yt-suggest');
    if (sBox) sBox.classList.add('hidden');

    const input = document.getElementById('mv-yt-input');
    const raw = (input ? input.value : '').trim();
    if (!raw) return;

    const vid = extractYouTubeId(raw);
    if (vid) {
      mvPlayYouTube(vid, 'Video YouTube');
      return;
    }

    const type = document.getElementById('mv-f-type')?.value || 'video';
    const sortBy = document.getElementById('mv-f-sort')?.value || 'upload_date';
    const duration = document.getElementById('mv-f-dur')?.value || '';

    mvSwitchSubView('search');
    const box = document.getElementById('mv-yt-results');
    if (box) box.innerHTML = `<div class="py-6 text-center text-xs text-slate-400">Đang tìm ${type === 'channel' ? 'kênh' : 'video mới nhất'} cho “<b class="text-white">${esc(raw)}</b>”…</div>`;

    try {
      const apiKey = (localStorage.getItem(YT_KEY_STORAGE) || '').trim();
      if (apiKey && type === 'video') {
        const orderMap = { upload_date: 'date', view_count: 'viewCount', relevance: 'relevance' };
        const durParam = duration ? `&videoDuration=${duration}` : '';
        const data = await fetchJson(
          `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=50&order=${orderMap[sortBy] || 'date'}${durParam}&q=${encodeURIComponent(raw)}&key=${encodeURIComponent(apiKey)}`,
          8000
        );
        const items = (data.items || []).map(it => ({
          type: 'video',
          id: it.id?.videoId,
          title: it.snippet?.title || '',
          author: it.snippet?.channelTitle || '',
          authorId: it.snippet?.channelId || '',
          thumb: it.snippet?.thumbnails?.medium?.url || '',
          duration: '',
          publishedText: (it.snippet?.publishedAt || '').slice(0, 10),
          views: ''
        })).filter(x => x.id);
        renderSearchResults(raw, items, type, sortBy);
        return;
      }

      let path = `/api/v1/search?q=${encodeURIComponent(raw)}&type=${encodeURIComponent(type)}`;
      if (type === 'video') {
        path += `&sort_by=${encodeURIComponent(sortBy)}`;
        if (duration) path += `&duration=${encodeURIComponent(duration)}`;
      }
      const data = await invFetch(path, 8500);
      const list = Array.isArray(data) ? data : [];

      const items = list.map(it => {
        if (it.type === 'channel' || type === 'channel') {
          return {
            type: 'channel',
            authorId: it.authorId,
            author: it.author,
            thumb: thumbUrl('', it.authorThumbnails),
            subCount: it.subCount,
            videoCount: it.videoCount,
            description: it.description || ''
          };
        }
        return {
          type: 'video',
          id: it.videoId,
          title: it.title || '',
          author: it.author || '',
          authorId: it.authorId || '',
          thumb: thumbUrl(it.videoId, it.videoThumbnails),
          duration: fmtDuration(it.lengthSeconds),
          publishedText: it.publishedText || '',
          views: fmtNum(it.viewCount)
        };
      }).filter(x => x.id || x.authorId);

      renderSearchResults(raw, items, type, sortBy);
    } catch (err) {
      if (box) box.innerHTML = `<div class="bg-slate-950 border border-slate-800 rounded-2xl p-4 text-xs text-slate-300 flex flex-wrap items-center justify-between gap-2">
        <span>Máy chủ tìm kiếm tạm bận hoặc mất mạng. Thử lại sau hoặc dán trực tiếp link YouTube.</span>
        <a target="_blank" rel="noopener" href="https://www.youtube.com/results?search_query=${encodeURIComponent(raw)}" class="px-3 py-1.5 rounded-lg bg-rose-600/25 text-rose-200 font-semibold">Mở trên YouTube ↗</a>
      </div>`;
    }
  };

  function videoCardHtml(v, idxInQueue = -1, showRemoveFn = '') {
    return `
      <div class="group bg-slate-950 border border-slate-800 hover:border-rose-500/50 rounded-2xl overflow-hidden transition-all flex flex-col">
        <button type="button" onclick='mvPlayVideoObj(${JSON.stringify({ id:v.id, title:v.title, author:v.author||'', authorId:v.authorId||'', thumb:v.thumb||'', duration:v.duration||'' }).replace(/'/g, "&#39;")})' class="text-left flex-1 flex flex-col">
          <div class="relative aspect-video bg-slate-900 overflow-hidden w-full">
            <img src="${esc(v.thumb || ('https://i.ytimg.com/vi/' + v.id + '/mqdefault.jpg'))}" alt="" loading="lazy" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300">
            ${v.duration ? `<span class="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/85 text-white text-[10px] font-bold">${esc(v.duration)}</span>` : ''}
          </div>
          <div class="p-2.5 space-y-1 flex-1">
            <div class="text-xs font-bold text-slate-100 line-clamp-2 leading-snug group-hover:text-rose-200">${esc(v.title)}</div>
            <div class="text-[11px] text-slate-400 truncate">${esc(v.author || '')}${v.views ? ' • ' + esc(v.views) + ' lượt xem' : ''}${v.publishedText ? ' • ' + esc(v.publishedText) : ''}</div>
          </div>
        </button>
        <div class="px-2.5 pb-2.5 flex items-center justify-between gap-1 text-[10px]">
          ${v.authorId ? `<button type="button" onclick="mvOpenChannel('${escJs(v.authorId)}')" class="text-indigo-300 hover:underline truncate max-w-[140px]">Kênh: ${esc(v.author || 'Xem kênh')}</button>` : '<span></span>'}
          <div class="flex items-center gap-1 shrink-0">
            <button type="button" onclick='mvAddToPlaylistPrompt(${JSON.stringify({ id:v.id, title:v.title, author:v.author||'', authorId:v.authorId||'', thumb:v.thumb||'', duration:v.duration||'' }).replace(/'/g, "&#39;")})' class="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-emerald-500/20 text-slate-300 hover:text-emerald-300" title="Lưu vào danh sách phát">+ Lưu</button>
            ${showRemoveFn ? `<button type="button" onclick="${showRemoveFn}" class="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-rose-500/20 text-rose-300">Xóa</button>` : ''}
          </div>
        </div>
      </div>
    `;
  }

  function renderSearchResults(query, items, type, sortBy) {
    const box = document.getElementById('mv-yt-results');
    if (!box) return;
    if (!items.length) {
      box.innerHTML = `<div class="py-6 text-center text-xs text-slate-400">Không tìm thấy kết quả phù hợp cho “${esc(query)}”.</div>`;
      return;
    }
    if (type === 'channel') {
      box.innerHTML = `
        <div class="text-xs text-slate-400 mb-2">Kênh phù hợp cho “<b class="text-white">${esc(query)}</b>” (${items.length} kênh) — bấm để xem video mới nhất của kênh</div>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          ${items.map(c => `
            <button type="button" onclick="mvOpenChannel('${escJs(c.authorId)}')" class="text-left bg-slate-950 border border-slate-800 hover:border-indigo-500/50 rounded-2xl p-3 flex items-center gap-3 transition-colors">
              <img src="${esc(c.thumb)}" alt="" class="w-14 h-14 rounded-full object-cover bg-slate-800 shrink-0" onerror="this.style.visibility='hidden'">
              <div class="min-w-0">
                <div class="text-sm font-bold text-white truncate">${esc(c.author)}</div>
                <div class="text-[11px] text-emerald-400">${c.subCount ? fmtNum(c.subCount) + ' người đăng ký' : ''}${c.videoCount ? ' • ' + c.videoCount + ' video' : ''}</div>
                <div class="text-[11px] text-slate-400 line-clamp-2 mt-0.5">${esc(c.description || '')}</div>
              </div>
            </button>
          `).join('')}
        </div>`;
      return;
    }

    const sortLabel = sortBy === 'upload_date' ? 'mới nhất' : sortBy === 'view_count' ? 'nhiều lượt xem nhất' : 'liên quan nhất';
    box.innerHTML = `
      <div class="flex items-center justify-between text-xs text-slate-400 mb-2">
        <span>Kết quả <b class="text-emerald-300">${sortLabel}</b> cho “<b class="text-white">${esc(query)}</b>” (${items.length} video)</span>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        ${items.map(v => videoCardHtml(v)).join('')}
      </div>
    `;
  }

  window.mvOpenChannel = async function (authorId) {
    if (!authorId) return;
    mvSwitchSubView('channel');
    const box = document.getElementById('mv-yt-results');
    if (box) box.innerHTML = '<div class="py-6 text-center text-xs text-slate-400">Đang tải trang kênh & video mới nhất…</div>';
    try {
      const [info, vidsData] = await Promise.all([
        invFetch(`/api/v1/channels/${encodeURIComponent(authorId)}`, 8000),
        invFetch(`/api/v1/channels/${encodeURIComponent(authorId)}/videos?sort_by=newest`, 8000).catch(() => null)
      ]);
      const rawVids = (vidsData && Array.isArray(vidsData.videos)) ? vidsData.videos : (Array.isArray(info.latestVideos) ? info.latestVideos : []);
      const videos = rawVids.map(it => ({
        id: it.videoId,
        title: it.title || '',
        author: it.author || info.author || '',
        authorId: info.authorId || authorId,
        thumb: thumbUrl(it.videoId, it.videoThumbnails),
        duration: fmtDuration(it.lengthSeconds),
        publishedText: it.publishedText || '',
        views: fmtNum(it.viewCount)
      })).filter(x => x.id);

      activeChannelData = {
        authorId: info.authorId || authorId,
        author: info.author || 'Kênh YouTube',
        subCount: info.subCount || 0,
        description: info.description || '',
        thumb: thumbUrl('', info.authorThumbnails),
        videos
      };
      renderChannelView(activeChannelData);
      if (box) box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } catch (e) {
      if (box) box.innerHTML = '<div class="py-6 text-center text-xs text-rose-300">Không tải được thông tin kênh lúc này. Thử lại sau nhé.</div>';
    }
  };

  function renderChannelView(ch) {
    const box = document.getElementById('mv-yt-results');
    if (!box || !ch) return;
    box.innerHTML = `
      <div class="space-y-4">
        <div class="bg-slate-950 border border-indigo-500/30 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center gap-3">
          <img src="${esc(ch.thumb)}" alt="" class="w-16 h-16 rounded-full object-cover bg-slate-800 shrink-0" onerror="this.style.visibility='hidden'">
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-2">
              <h3 class="text-base font-extrabold text-white">${esc(ch.author)}</h3>
              ${ch.subCount ? `<span class="px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 text-[11px] font-bold">${fmtNum(ch.subCount)} đăng ký</span>` : ''}
            </div>
            <p class="text-xs text-slate-400 line-clamp-2 mt-1">${esc(ch.description || '')}</p>
          </div>
          <button type="button" onclick="mvSwitchSubView('channel')" class="px-3 py-1.5 rounded-lg bg-slate-800 text-xs font-semibold text-white shrink-0 text-center">Đang xem trong app</button>
        </div>
        <div class="text-xs font-bold text-emerald-300">Video mới nhất của ${esc(ch.author)} (${ch.videos.length} video)</div>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          ${ch.videos.map(v => videoCardHtml(v)).join('')}
        </div>
      </div>
    `;
  }

  // ============================================================
  // PLAY VIDEO, HISTORY, PLAYLISTS, RELATED, TRANSCRIPT & NOTES
  // ============================================================
  window.mvPlayVideoObj = function (vObj) {
    resetTranscriptState();
    currentVideo = { ...vObj };
    addToHistory(currentVideo);
    mvPlayYouTube(currentVideo.id, currentVideo.title);
    loadVideoDetailsAndTranscript(currentVideo.id);
    renderNotes();
    startTranscriptSync();
  };

  window.mvPlayYouTube = function (vid, title) {
    if (!currentVideo || currentVideo.id !== vid) {
      resetTranscriptState();
      currentVideo = { id: vid, title: title || 'Video YouTube', author: '', authorId: '', thumb: thumbUrl(vid), duration: '' };
      addToHistory(currentVideo);
      loadVideoDetailsAndTranscript(vid);
      renderNotes();
      startTranscriptSync();
    }

    const wrap = document.getElementById('mv-yt-player-wrap');
    const ext = document.getElementById('mv-yt-open-ext');
    const titleEl = document.getElementById('mv-yt-now-playing');
    const warnEl = document.getElementById('mv-yt-file-warn');
    const miniTitle = document.getElementById('mv-mini-title');
    if (warnEl) warnEl.classList.toggle('hidden', location.protocol !== 'file:');
    if (ext) ext.href = `https://www.youtube.com/watch?v=${vid}`;
    if (titleEl) titleEl.textContent = currentVideo.title || 'Đang phát video YouTube';
    if (miniTitle) miniTitle.textContent = currentVideo.title || 'Đang phát';

    const bYt = document.getElementById('mv-mode-yt');
    const bAlt = document.getElementById('mv-mode-alt');
    if (bYt) bYt.className = `px-2 py-1 rounded-lg text-[11px] font-semibold border ${ytPlayerMode === 'youtube' ? 'bg-rose-600/30 border-rose-500/50 text-rose-200' : 'bg-slate-800 border-slate-700 text-slate-400'}`;
    if (bAlt) bAlt.className = `px-2 py-1 rounded-lg text-[11px] font-semibold border ${ytPlayerMode === 'alt' ? 'bg-emerald-600/25 border-emerald-500/50 text-emerald-200' : 'bg-slate-800 border-slate-700 text-slate-400'}`;

    mountYtIframePlayer(vid);
    if (!isMini && wrap) {
      wrap.classList.remove('hidden');
      mountResultsInWatchLayout();
      wrap.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  function mountResultsInWatchLayout() {
    const slot = document.getElementById('mv-yt-side-slot');
    const results = document.getElementById('mv-yt-results');
    if (!slot || !results) return;
    slot.classList.remove('hidden');
    if (results.parentElement !== slot) slot.appendChild(results);
    results.classList.add('mv-side-results');
    results.classList.remove('hidden');
  }

  function mountResultsOutsideWatchLayout() {
    const wrap = document.getElementById('mv-yt-player-wrap');
    const results = document.getElementById('mv-yt-results');
    const slot = document.getElementById('mv-yt-side-slot');
    if (!wrap || !results || !slot) return;
    if (results.parentElement === slot) wrap.parentElement.insertBefore(results, wrap.nextSibling);
    results.classList.remove('mv-side-results');
    slot.classList.add('hidden');
  }

  window.mvSwitchYtPlayer = function (mode) {
    ytPlayerMode = mode;
    if (currentVideo) {
      if (ytPlayer && ytPlayer.destroy) { try { ytPlayer.destroy(); } catch (e) {} ytPlayer = null; }
      mvPlayYouTube(currentVideo.id, currentVideo.title);
    }
  };

  window.mvCloseYouTube = function () {
    videoLoadRunId++;
    stopTranscriptSync();
    resetTranscriptState();
    if (isMini) mvToggleMini(false);
    const wrap = document.getElementById('mv-yt-player-wrap');
    const host = document.getElementById('mv-yt-player-host');
    if (ytPlayer && ytPlayer.destroy) { try { ytPlayer.destroy(); } catch (e) {} ytPlayer = null; }
    if (host) host.innerHTML = '';
    if (wrap) wrap.classList.add('hidden');
    mountResultsOutsideWatchLayout();
    currentVideo = null;
  };

  window.mvToggleAutoNext = function (checked) {
    st.autoNext = !!checked;
    save();
  };

  window.mvPlayNext = function () {
    if (currentVideo && currentVideo.id) playedVideoIds.add(currentVideo.id);
    if (currentQueue.length && currentQueueIdx >= 0 && currentQueueIdx + 1 < currentQueue.length) {
      currentQueueIdx += 1;
      mvPlayVideoObj(currentQueue[currentQueueIdx]);
      return;
    }
    if (currentRecs.length) {
      // Chọn video tiếp theo CHƯA phát để tránh lặp lại cùng 1 video
      const next = currentRecs.find(r => r && r.id && !playedVideoIds.has(r.id)) || currentRecs[0];
      if (next && next.id !== (currentVideo && currentVideo.id)) {
        mvPlayVideoObj(next);
        return;
      }
    }
    toast('Đã hết video đề xuất chưa xem trong danh sách.', 'info');
  };

  async function loadYouTubeCaptionsFirst(vid) {
    const myLoad = videoLoadRunId;
    const stEl = document.getElementById('mv-tr-status');
    if (stEl) stEl.textContent = 'Đang tìm phụ đề YouTube có sẵn…';
    const ctrl = new AbortController();
    // New videos need a fast fallback instead of leaving the user staring at
    // an empty transcript while yt-dlp/translation warms up.
    const timeoutId = setTimeout(() => ctrl.abort(), 5000);
    try {
      const fastMode = transcriptLangMode === 'both' ? 1 : 0;
      const r = await fetch(`${getApiBase()}/api/captions?vid=${encodeURIComponent(vid)}&lang=${encodeURIComponent(asrSourceLang || 'auto')}&fast=${fastMode}`, { cache: 'no-store', signal: ctrl.signal });
      const d = await r.json();
      if (myLoad !== videoLoadRunId) return;
      if (r.ok && d.ok && d.has && Array.isArray(d.cues) && d.cues.length) {
        const applyCaptionPayload = (payload) => {
          ytCaptionsUsed = true;
          stopServerAudioAsr();
          stopAutoLiveSpeech();
          currentTranscript = payload.cues;
          rawEnCues = payload.cues;
          const trEl = document.getElementById('mv-yt-transcript');
          if (trEl) trEl.innerHTML = payload.cues.map((cue, i) => `
            <div id="mv-cue-${i}" onclick="mvSeekTo(${Math.floor(cue.start)})" class="mv-cue-row flex items-start gap-2.5 py-2 px-3 rounded-xl hover:bg-slate-800/60 border-l-2 border-transparent text-xs transition-all opacity-90 cursor-pointer">
              <span class="text-[10px] font-mono text-emerald-400 shrink-0 pt-0.5">${fmtDuration(cue.start)}</span>
              <div class="mv-cue-text-wrap min-w-0 flex-1 space-y-1">${renderCueLangLines(cue, 0, false)}</div>
            </div>`).join('');
          if (stEl) stEl.textContent = payload.partial
            ? `✓ Đã nạp ${payload.cues.length} dòng • đang dịch phần còn lại`
            : `✓ Đã nạp ${payload.cues.length} dòng phụ đề ${langCodeToLabel(payload.lang)} + tiếng Việt`;
          activeTranscriptIdx = -1;
          startTranscriptSync();
          updateLiveBarWithCue(payload.cues[0], 100);
        };
        applyCaptionPayload(d);
        if (fastMode && d.partial) {
          const pollFast = async () => {
            if (myLoad !== videoLoadRunId) return;
            try {
              const pr = await fetch(`${getApiBase()}/api/captions?vid=${encodeURIComponent(vid)}&lang=${encodeURIComponent(asrSourceLang || 'auto')}&fast=1`, { cache: 'no-store' });
              const pd = await pr.json();
              if (myLoad !== videoLoadRunId) return;
              if (pr.ok && pd.ok && pd.has && Array.isArray(pd.cues)) {
                applyCaptionPayload(pd);
                if (pd.partial) setTimeout(pollFast, 2000);
              }
            } catch (e) {
              setTimeout(pollFast, 2000);
            }
          };
          setTimeout(pollFast, 2000);
        }
        return;
      }
    } catch (e) {
      if (stEl && e && e.name === 'AbortError') stEl.textContent = '';
    }
    finally {
      clearTimeout(timeoutId);
    }
    if (myLoad !== videoLoadRunId) return;
    if (stEl) stEl.textContent = 'Không tìm thấy phụ đề YouTube có thể dịch cho video này.';
    window.mvGeminiTranscribeAuto();
  }

  async function prefetchNextCaptions(items) {
    const queue = (items || [])
      .filter(v => v && v.id && v.id !== (currentVideo && currentVideo.id))
      .slice(0, 3);
    for (const item of queue) {
      if (prefetchedCaptionIds.has(item.id)) continue;
      prefetchedCaptionIds.add(item.id);
      try {
        await fetch(`${getApiBase()}/api/captions?vid=${encodeURIComponent(item.id)}&lang=auto`, {
          cache: 'no-store'
        });
      } catch (e) {}
    }
  }

  async function loadVideoDetailsAndTranscript(vid) {
    const myLoad = ++videoLoadRunId;
    resetTranscriptState();
    ytCaptionsUsed = false;

    const metaEl = document.getElementById('mv-yt-meta');
    const recEl = document.getElementById('mv-yt-recs');
    if (metaEl) metaEl.innerHTML = '<div class="text-xs text-slate-500">Đang tải thông tin video…</div>';
    if (recEl) recEl.innerHTML = '<div class="text-xs text-slate-500">Đang tải đề xuất tiếp theo…</div>';

    // Ưu tiên phụ đề YouTube có sẵn: tải/có phụ đề sẵn là hiện đầy đủ gần như
    // ngay lập tức và không phụ thuộc Whisper. Chỉ fallback sang ASR audio khi
    // video thực sự không có phụ đề.
    loadYouTubeCaptionsFirst(vid);

    try {
      const d = await invFetch(`/api/v1/videos/${encodeURIComponent(vid)}`, 8500);
      if (myLoad !== videoLoadRunId) return;
      currentVideo = {
        ...currentVideo,
        title: d.title || currentVideo.title,
        author: d.author || currentVideo.author,
        authorId: d.authorId || currentVideo.authorId,
        publishedText: d.publishedText || '',
        likeCount: d.likeCount || 0,
        viewCount: d.viewCount || 0,
        description: d.description || ''
      };
      const titleEl = document.getElementById('mv-yt-now-playing');
      if (titleEl) titleEl.textContent = currentVideo.title;

      if (metaEl) {
        metaEl.innerHTML = `
          <div class="space-y-2">
            <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div class="flex flex-wrap items-center gap-2">
                ${d.authorId ? `<button onclick="mvOpenChannel('${escJs(d.authorId)}')" class="px-2.5 py-1 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-200 font-bold">👤 ${esc(d.author || 'Xem kênh')}</button>` : ''}
                ${d.viewCount ? `<span class="text-slate-400">👁 ${fmtNum(d.viewCount)} lượt xem</span>` : ''}
                ${d.likeCount ? `<span class="text-slate-400">👍 ${fmtNum(d.likeCount)} thích</span>` : ''}
                ${d.publishedText ? `<span class="text-slate-400">📅 ${esc(d.publishedText)}</span>` : ''}
              </div>
              <button onclick='mvAddToPlaylistPrompt(${JSON.stringify({ id:currentVideo.id, title:currentVideo.title, author:currentVideo.author, authorId:currentVideo.authorId, thumb:currentVideo.thumb||thumbUrl(currentVideo.id), duration:currentVideo.duration||'' }).replace(/'/g, "&#39;")})' class="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 font-semibold">+ Lưu Playlist</button>
            </div>
            ${d.description ? `<details class="bg-slate-950/70 border border-slate-800 rounded-xl p-2.5 text-xs text-slate-300">
              <summary class="cursor-pointer font-semibold text-slate-200">Xem mô tả video</summary>
              <div class="mt-2 whitespace-pre-wrap leading-relaxed max-h-40 overflow-y-auto">${esc(d.description.slice(0, 1500))}</div>
            </details>` : ''}
          </div>
        `;
      }

      // Recommended / Up Next
      currentRecs = (d.recommendedVideos || []).filter(r => r && r.videoId).slice(0, 8).map(r => ({
        id: r.videoId,
        title: r.title || '',
        author: r.author || '',
        authorId: r.authorId || '',
        thumb: thumbUrl(r.videoId, r.videoThumbnails),
        duration: fmtDuration(r.lengthSeconds),
        views: fmtNum(r.viewCount)
      }));
      renderWatchSideRecommendations(currentRecs);
      setTimeout(() => prefetchNextCaptions(currentRecs), 500);
      if (recEl) {
        recEl.innerHTML = currentRecs.length ? currentRecs.map(r => `
          <button type="button" onclick='mvPlayVideoObj(${JSON.stringify(r).replace(/'/g, "&#39;")})' class="w-full text-left flex gap-2 p-1.5 rounded-xl hover:bg-slate-800/70 transition-colors">
            <div class="relative w-28 aspect-video rounded-lg overflow-hidden bg-slate-900 shrink-0">
              <img src="${esc(r.thumb)}" alt="" loading="lazy" class="w-full h-full object-cover">
              ${r.duration ? `<span class="absolute bottom-0.5 right-0.5 px-1 rounded bg-black/85 text-[9px] text-white font-bold">${esc(r.duration)}</span>` : ''}
            </div>
            <div class="min-w-0 flex-1">
              <div class="text-[11px] font-bold text-slate-100 line-clamp-2 leading-snug">${esc(r.title)}</div>
              <div class="text-[10px] text-slate-400 truncate mt-0.5">${esc(r.author)}</div>
            </div>
          </button>
        `).join('') : '<div class="text-xs text-slate-500">Chưa có video đề xuất.</div>';
      }

    } catch (e) {
      if (myLoad !== videoLoadRunId) return;
      if (metaEl) metaEl.innerHTML = '';
      if (recEl) recEl.innerHTML = '<div class="text-xs text-slate-500">Không tải được video liên quan.</div>';
    }
  }

  function renderWatchSideRecommendations(items) {
    const side = document.getElementById('mv-yt-results');
    if (!side || !items || !items.length) return;
    if (!document.getElementById('mv-yt-side-slot') || document.getElementById('mv-yt-side-slot').classList.contains('hidden')) return;
    side.className = 'mv-side-results pt-1';
    side.innerHTML = `<div class="text-xs text-slate-400 mb-2">Video đề xuất cho video đang xem</div>
      <div class="grid grid-cols-1 gap-2">${items.map(r => `
        <button type="button" onclick='mvPlayVideoObj(${JSON.stringify(r).replace(/'/g, "&#39;")})' class="w-full text-left flex gap-2 p-1.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-rose-500/50">
          <img src="${esc(r.thumb)}" alt="" loading="lazy" class="w-28 aspect-video object-cover rounded-lg bg-slate-900">
          <span class="min-w-0">
            <span class="block text-[11px] font-bold text-slate-100 line-clamp-2">${esc(r.title)}</span>
            <span class="block text-[10px] text-slate-400 truncate">${esc(r.author)}</span>
          </span>
        </button>`).join('')}</div>`;
  }

  window.mvSetTranscriptLang = function (mode) {
    transcriptLangMode = mode;
    ['all5', 'both', 'vi', 'en', 'zh', 'ko', 'ja'].forEach(m => {
      const b = document.getElementById('mv-tr-lang-' + m);
      if (b) b.className = m === mode
        ? 'px-2 py-0.5 rounded bg-emerald-500/25 border border-emerald-500/40 text-emerald-200 font-bold'
        : 'px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-400 hover:text-white';
    });
    activeTranscriptIdx = -1;
    renderTranscript();
    if (currentTranscript.length) updateLiveBarWithCue(currentTranscript[0], 100);
  };

  window.mvToggleTrAutoScroll = function (checked) {
    transcriptAutoScroll = !!checked;
  };

  window.mvImportYtSub = function (lang, event) {
    const file = event.target.files && event.target.files[0];
    event.target.value = '';
    if (!file) return;
    const rd = new FileReader();
    rd.onload = () => {
      const cues = parseSubtitles(String(rd.result));
      if (lang === 'en') rawEnCues = cues; else rawViCues = cues;
      currentTranscript = mergeBilingualCues(rawEnCues, rawViCues);
      activeTranscriptIdx = -1;
      activeWordPct = -1;
      renderTranscript();
      if (currentTranscript.length) {
        stopAutoLiveSpeech();
        startTranscriptSync();
        if (!(rawEnCues.length && rawViCues.length)) autoTranslateMissingTrack();
      }
      toast(`Đã nạp ${cues.length} dòng phụ đề ${lang === 'en' ? 'Anh' : 'Việt'} vào Transcript!`, 'success');
    };
    rd.readAsText(file);
  };

  async function translateChunkGTX(lines, sl, tl) {
    const cleanLines = lines.map(l => String(l || '').replace(/\r?\n/g, ' ').trim());
    const joined = cleanLines.join('\n');
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sl}&tl=${tl}&dt=t&q=${encodeURIComponent(joined)}`;
    const data = await fetchJson(url, 8500);
    const full = Array.isArray(data && data[0]) ? data[0].map(p => (p && p[0]) || '').join('') : '';
    const split = full.split('\n').map(s => s.trim());
    if (split.length === cleanLines.length) return split;
    const out = [];
    for (const ln of cleanLines) {
      try {
        const u = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sl}&tl=${tl}&dt=t&q=${encodeURIComponent(ln)}`;
        const d = await fetchJson(u, 6000);
        out.push(Array.isArray(d && d[0]) ? d[0].map(p => (p && p[0]) || '').join('').trim() : ln);
      } catch (e) {
        out.push('');
      }
    }
    return out;
  }

  async function autoTranslateMissingTrack() {
    const myRun = ++translateRunId;
    if (!currentTranscript.length) return;

    const hasEn = rawEnCues.length > 0;
    const hasVi = rawViCues.length > 0;
    if (hasEn && hasVi) return;

    const sl = hasEn ? 'en' : 'vi';
    const tl = hasEn ? 'vi' : 'en';
    const total = currentTranscript.length;
    const stEl = document.getElementById('mv-tr-status');
    const batchSize = 18;
    const maxAutoLines = Math.min(total, 240);

    for (let i = 0; i < maxAutoLines; i += batchSize) {
      if (myRun !== translateRunId) return;
      const end = Math.min(i + batchSize, maxAutoLines);
      const slice = currentTranscript.slice(i, end);
      const srcTexts = slice.map(c => c[sl] || '');

      if (stEl) stEl.textContent = `Đang tự dịch ${sl.toUpperCase()}→${tl.toUpperCase()} (${i}/${maxAutoLines})…`;

      try {
        const translated = await translateChunkGTX(srcTexts, sl, tl);
        if (myRun !== translateRunId) return;

        for (let k = 0; k < slice.length; k++) {
          const cueIdx = i + k;
          const trText = translated[k] || '';
          if (!trText) continue;
          currentTranscript[cueIdx][tl] = trText;

          const row = document.getElementById(`mv-cue-${cueIdx}`);
          if (row) {
            const box = row.querySelector('.mv-cue-text-wrap');
            if (box) {
              const isAct = cueIdx === activeTranscriptIdx;
              const showEn = transcriptLangMode === 'both' || transcriptLangMode === 'en';
              const showVi = transcriptLangMode === 'both' || transcriptLangMode === 'vi';
              let enDiv = row.querySelector('.mv-cue-en');
              let viDiv = row.querySelector('.mv-cue-vi');
              if (tl === 'en' && showEn) {
                if (!enDiv) {
                  enDiv = document.createElement('div');
                  enDiv.className = 'mv-cue-en text-slate-100 leading-relaxed';
                  box.prepend(enDiv);
                }
                enDiv.innerHTML = renderProgressWords(trText, isAct ? activeWordPct * 8 : 0, isAct);
              } else if (tl === 'vi' && showVi) {
                if (!viDiv) {
                  viDiv = document.createElement('div');
                  viDiv.className = isAct
                    ? 'mv-cue-vi text-amber-200 font-semibold leading-relaxed'
                    : 'mv-cue-vi text-slate-400 italic leading-relaxed';
                  box.appendChild(viDiv);
                }
                viDiv.textContent = trText;
              }
            }
          }

          if (cueIdx === activeTranscriptIdx) {
            const liveEn = document.getElementById('mv-live-en');
            const liveVi = document.getElementById('mv-live-vi');
            if (tl === 'en' && liveEn) {
              liveEn.classList.remove('hidden');
              liveEn.innerHTML = renderProgressWords(trText, activeWordPct * 8, true);
            } else if (tl === 'vi' && liveVi) {
              liveVi.classList.remove('hidden');
              liveVi.textContent = trText;
            }
          }
        }
      } catch (e) {
        console.warn('Auto-translate batch error:', e);
        if (stEl) stEl.textContent = `EN: ${rawEnCues.length} • VI: ${rawViCues.length} (lỗi tự dịch)`;
        return;
      }
    }

    if (myRun === translateRunId && stEl) {
      const doneNote = total > maxAutoLines ? ` (tự dịch ${maxAutoLines}/${total} dòng đầu)` : ' (đã tự dịch đủ)';
      stEl.textContent = `EN: ${hasEn ? rawEnCues.length : maxAutoLines} • VI: ${hasVi ? rawViCues.length : maxAutoLines}${doneNote}`;
    }
  }

  function renderTranscript() {
    const trEl = document.getElementById('mv-yt-transcript');
    if (!trEl) return;
    if (!currentTranscript.length) {
      trEl.innerHTML = '<div class="mv-tr-empty text-xs text-slate-500 py-3">Đang tách &amp; dịch trực tiếp từ âm thanh video (Trung / Hàn / Nhật / Anh → 5 ngôn ngữ VI / EN / ZH / KO / JA)…</div>';
      return;
    }

    trEl.innerHTML = currentTranscript.map((cue, i) => `
      <div id="mv-cue-${i}" onclick="mvSeekTo(${Math.floor(cue.start)})" class="mv-cue-row flex items-start gap-2.5 py-2 px-3 rounded-xl hover:bg-slate-800/60 border-l-2 border-transparent text-xs transition-all opacity-90 cursor-pointer">
        <span class="text-[10px] font-mono text-emerald-400 shrink-0 pt-0.5">${fmtDuration(cue.start)}</span>
        <div class="mv-cue-text-wrap min-w-0 flex-1 space-y-1">${renderCueLangLines(cue, 0, i === activeTranscriptIdx)}</div>
      </div>
    `).join('');
  }

  // Watch History
  function addToHistory(v) {
    if (!v || !v.id) return;
    st.history = st.history.filter(x => x.id !== v.id);
    st.history.unshift({ id: v.id, title: v.title, author: v.author || '', authorId: v.authorId || '', thumb: v.thumb || thumbUrl(v.id), duration: v.duration || '', at: new Date().toLocaleString('vi-VN') });
    if (st.history.length > 40) st.history.pop();
    save();
  }

  window.mvClearHistory = function () {
    st.history = [];
    save();
    renderHistory();
  };

  function renderHistory() {
    const box = document.getElementById('mv-yt-results');
    if (!box) return;
    if (!st.history.length) {
      box.innerHTML = '<div class="py-6 text-center text-xs text-slate-400">Chưa có lịch sử xem.</div>';
      return;
    }
    box.innerHTML = `
      <div class="flex items-center justify-between text-xs text-slate-400 mb-2">
        <span>Lịch sử xem (${st.history.length} video)</span>
        <button onclick="mvClearHistory()" class="text-rose-400 hover:underline">Xóa lịch sử</button>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        ${st.history.map(v => videoCardHtml(v)).join('')}
      </div>
    `;
  }

  // Playlists
  window.mvAddToPlaylistPrompt = function (v) {
    const names = Object.keys(st.playlists);
    const chosen = prompt(`Chọn danh sách phát để lưu:\n${names.map((n, i) => `${i + 1}. ${n}`).join('\n')}\n\nNhập tên danh sách (hoặc tên mới):`, 'Xem sau');
    if (!chosen || !chosen.trim()) return;
    const name = chosen.trim();
    if (!Array.isArray(st.playlists[name])) st.playlists[name] = [];
    if (!st.playlists[name].some(x => x.id === v.id)) {
      st.playlists[name].unshift(v);
      save();
      toast(`Đã lưu "${v.title}" vào "${name}"!`, 'success');
    } else {
      toast(`Video đã có trong "${name}".`, 'info');
    }
    if (activeSubView === 'playlists') renderPlaylistsView();
  };

  window.mvSelectPlaylist = function (name) {
    activePlaylistName = name;
    renderPlaylistsView();
  };

  window.mvRemoveFromPlaylist = function (name, id) {
    if (!Array.isArray(st.playlists[name])) return;
    st.playlists[name] = st.playlists[name].filter(x => x.id !== id);
    save();
    renderPlaylistsView();
  };

  window.mvPlayPlaylist = function (name) {
    const list = st.playlists[name] || [];
    if (!list.length) return;
    currentQueue = [...list];
    currentQueueIdx = 0;
    mvPlayVideoObj(currentQueue[0]);
    toast(`Đang phát danh sách "${name}" (${list.length} video)!`, 'info');
  };

  function renderPlaylistsView() {
    const box = document.getElementById('mv-yt-results');
    if (!box) return;
    const names = Object.keys(st.playlists);
    if (!names.includes(activePlaylistName)) activePlaylistName = names[0];
    const items = st.playlists[activePlaylistName] || [];
    box.innerHTML = `
      <div class="space-y-3">
        <div class="flex flex-wrap items-center gap-1.5">
          ${names.map(n => `
            <button onclick="mvSelectPlaylist('${escJs(n)}')" class="px-3 py-1.5 rounded-lg text-xs font-semibold border ${n === activePlaylistName ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300' : 'bg-slate-800 border-slate-700 text-slate-300'}">${esc(n)} (${(st.playlists[n] || []).length})</button>
          `).join('')}
          ${items.length ? `<button onclick="mvPlayPlaylist('${escJs(activePlaylistName)}')" class="ml-auto px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold">▶ Phát toàn bộ</button>` : ''}
        </div>
        ${items.length ? `<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          ${items.map(v => videoCardHtml(v, -1, `mvRemoveFromPlaylist('${escJs(activePlaylistName)}','${escJs(v.id)}')`)).join('')}
        </div>` : '<div class="py-6 text-center text-xs text-slate-400">Danh sách này chưa có video. Bấm "+ Lưu" trên video bất kỳ để thêm vào.</div>'}
      </div>
    `;
  }

  // Timestamp Notes
  window.mvAddNote = function (e) {
    if (e) e.preventDefault();
    if (!currentVideo) return;
    const inp = document.getElementById('mv-note-input');
    const txt = (inp ? inp.value : '').trim();
    if (!txt) return;
    const t = Math.floor(getCurrentTime());
    if (!Array.isArray(st.notes[currentVideo.id])) st.notes[currentVideo.id] = [];
    st.notes[currentVideo.id].push({ time: t, text: txt });
    st.notes[currentVideo.id].sort((a, b) => a.time - b.time);
    save();
    inp.value = '';
    renderNotes();
    toast(`Đã đánh dấu ghi chú tại ${fmtDuration(t)}!`, 'success');
  };

  window.mvDeleteNote = function (vid, i) {
    if (!Array.isArray(st.notes[vid])) return;
    st.notes[vid].splice(i, 1);
    save();
    renderNotes();
  };

  function renderNotes() {
    const el = document.getElementById('mv-yt-notes');
    if (!el || !currentVideo) return;
    const notes = st.notes[currentVideo.id] || [];
    el.innerHTML = notes.length ? notes.map((n, i) => `
      <div class="flex items-start justify-between gap-2 bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-2 text-xs">
        <div class="flex items-start gap-2 min-w-0">
          <button onclick="mvSeekTo(${n.time})" class="text-[10px] font-mono font-bold text-amber-300 bg-amber-500/15 px-1.5 py-0.5 rounded shrink-0">${fmtDuration(n.time)}</button>
          <span class="text-slate-200 break-words">${esc(n.text)}</span>
        </div>
        <button onclick="mvDeleteNote('${escJs(currentVideo.id)}', ${i})" class="text-rose-400 text-[10px] shrink-0">Xóa</button>
      </div>
    `).join('') : '<div class="text-xs text-slate-500">Chưa có ghi chú mốc thời gian cho video này.</div>';
  }

  window.mvYtSearchQuick = function (q) {
    const input = document.getElementById('mv-yt-input');
    const typeSel = document.getElementById('mv-f-type');
    if (input) input.value = q;
    if (typeSel) typeSel.value = 'video';
    mvYtAction();
  };

  window.mvSetYtApiKey = function () {
    const cur = localStorage.getItem(YT_KEY_STORAGE) || '';
    const next = prompt('Tùy chọn: nhập YouTube Data API v3 Key (để trống để dùng máy chủ miễn phí):', cur);
    if (next === null) return;
    if (next.trim()) { localStorage.setItem(YT_KEY_STORAGE, next.trim()); toast('Đã lưu YouTube API Key!', 'success'); }
    else { localStorage.removeItem(YT_KEY_STORAGE); toast('Đã chuyển về máy chủ tìm kiếm miễn phí.', 'info'); }
  };

  // ============================================================
  // WORD LOOKUP POPUP (SHARED BETWEEN YOUTUBE TRANSCRIPT & LOCAL VIDEO)
  // ============================================================
  window.mvLookupWord = function (rawTok) {
    const v = document.getElementById('mv-video');
    if (v && !v.paused) v.pause();

    const cleaned = String(rawTok || '').replace(/^[^a-zA-Z]+|[^a-zA-Z]+$/g, '');
    const match = findWord(cleaned);
    const pop = document.getElementById('mv-word-popup');
    if (!pop) return;

    if (match) {
      pop.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span class="text-base font-bold text-white">${esc(match.word)}</span>
            <span class="text-xs text-emerald-400 ml-1.5">${esc(match.ipa || '')}</span>
            <span class="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-indigo-300 ml-1.5">${esc(match.level)} • ${esc(match.pos || '')}</span>
          </div>
          <div class="flex items-center gap-1.5">
            <button onclick="speakText('${escJs(match.word)}')" class="px-2.5 py-1 rounded-lg bg-indigo-500/20 text-indigo-300 text-xs font-semibold">Nghe</button>
            <button onclick='mvStudy(["${match.id}"])' class="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 text-xs font-semibold">Học Flashcard</button>
            <button onclick="document.getElementById('mv-word-popup').classList.add('hidden')" class="px-2 py-1 rounded-lg bg-slate-800 text-slate-400 text-xs">Đóng</button>
          </div>
        </div>
        <div class="text-sm text-slate-200 mt-1.5">${esc(match.meaning)}</div>
        ${match.defEn && match.defEn !== match.meaning ? `<div class="text-xs text-slate-400 italic mt-0.5">EN: ${esc(match.defEn)}</div>` : ''}
        ${match.exampleEn ? `<div class="text-xs text-slate-400 italic mt-1">Ví dụ: “${esc(match.exampleEn)}”</div>` : ''}
      `;
    } else {
      pop.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span class="text-sm font-bold text-white">${esc(cleaned || rawTok)}</span>
            <span class="text-xs text-slate-400 ml-2">Chưa có trong danh sách 6.000 từ</span>
          </div>
          <div class="flex items-center gap-1.5">
            <button onclick="speakText('${escJs(cleaned || rawTok)}')" class="px-2.5 py-1 rounded-lg bg-indigo-500/20 text-indigo-300 text-xs font-semibold">Nghe</button>
            <a target="_blank" rel="noopener" href="https://dictionary.cambridge.org/dictionary/english-vietnamese/${encodeURIComponent(cleaned.toLowerCase())}" class="px-2.5 py-1 rounded-lg bg-slate-800 text-emerald-300 text-xs font-semibold">Tra Cambridge</a>
            <button onclick="document.getElementById('mv-word-popup').classList.add('hidden')" class="px-2 py-1 rounded-lg bg-slate-800 text-slate-400 text-xs">Đóng</button>
          </div>
        </div>
      `;
    }
    pop.classList.remove('hidden');
    pop.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  window.mvQuickLookup = function (e) {
    if (e) e.preventDefault();
    const inp = document.getElementById('mv-quick-word');
    const raw = (inp ? inp.value : '').trim();
    if (raw) mvLookupWord(raw);
  };

  // ============================================================
  // LOCAL VIDEO PLAYER + DUAL SUBTITLES + QUOTES + SRT ANALYZER
  // ============================================================
  function findCue(cues, t) {
    for (let i = 0; i < cues.length; i++) if (t >= cues[i].start && t <= cues[i].end) return cues[i];
    return null;
  }

  function updateSubtitleOverlay() {
    const video = document.getElementById('mv-video');
    const enBox = document.getElementById('mv-sub-en');
    const viBox = document.getElementById('mv-sub-vi');
    if (!video || !enBox || !viBox) return;
    const t = video.currentTime;
    const en = enCues.length ? findCue(enCues, t) : null;
    const vi = viCues.length ? findCue(viCues, t) : null;
    if (en !== activeEnCue) {
      activeEnCue = en;
      if (showEnSub && en) { enBox.innerHTML = renderInteractiveWords(en.text); enBox.classList.remove('hidden'); }
      else enBox.classList.add('hidden');
    }
    if (vi !== activeViCue) {
      activeViCue = vi;
      if (showViSub && vi) { viBox.textContent = vi.text; viBox.classList.remove('hidden'); }
      else viBox.classList.add('hidden');
    }
  }

  window.mvToggleSub = lang => {
    if (lang === 'en') showEnSub = !showEnSub; else showViSub = !showViSub;
    activeEnCue = undefined; activeViCue = undefined; updateSubtitleOverlay();
    const bEn = document.getElementById('mv-btn-en'), bVi = document.getElementById('mv-btn-vi');
    if (bEn) bEn.className = `px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${showEnSub ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300' : 'bg-slate-800 border-slate-700 text-slate-400'}`;
    if (bVi) bVi.className = `px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${showViSub ? 'bg-amber-500/20 border-amber-500/40 text-amber-300' : 'bg-slate-800 border-slate-700 text-slate-400'}`;
  };
  window.mvSetSpeed = r => { const v = document.getElementById('mv-video'); if (v) v.playbackRate = Number(r); };
  window.mvReplayCue = () => { const v = document.getElementById('mv-video'); if (!v) return; v.currentTime = activeEnCue ? Math.max(0, activeEnCue.start - 0.1) : Math.max(0, v.currentTime - 5); v.play(); };

  window.mvSaveQuote = () => {
    const en = activeEnCue ? activeEnCue.text : '', vi = activeViCue ? activeViCue.text : '';
    if (!en) { toast('Chưa có câu phụ đề tiếng Anh đang phát!', 'warning'); return; }
    st.quotes.unshift({ en, vi, ts: new Date().toLocaleDateString('vi-VN') });
    if (st.quotes.length > 100) st.quotes.pop();
    save(); renderQuotes(); toast('Đã lưu câu thoại vào sổ!', 'success');
  };
  window.mvDeleteQuote = i => { st.quotes.splice(i, 1); save(); renderQuotes(); };

  function renderQuotes() {
    const el = document.getElementById('mv-quotes');
    if (!el) return;
    el.innerHTML = st.quotes.length ? st.quotes.slice(0, 20).map((q, i) => `
      <div class="bg-slate-950 border border-slate-800 rounded-xl p-3 flex items-start justify-between gap-2 text-xs">
        <div class="space-y-0.5"><div class="text-slate-100 font-medium">“${esc(q.en)}”</div>${q.vi ? `<div class="text-slate-400 italic">${esc(q.vi)}</div>` : ''}</div>
        <div class="flex items-center gap-1 shrink-0">
          <button onclick="speakText('${escJs(q.en)}')" class="px-2 py-1 rounded bg-slate-800 text-indigo-300">Nghe</button>
          <button onclick="mvDeleteQuote(${i})" class="px-2 py-1 rounded bg-slate-800 text-rose-400">Xóa</button>
        </div>
      </div>`).join('') : '<p class="text-xs text-slate-500">Chưa có câu thoại nào.</p>';
  }

  function analyze(text, id) {
    if (!idx || idxLen !== allVocab.length) buildIndex();
    const lines = text.replace(/\r/g,'').split(/\n\s*\n/).map(b =>
      b.split('\n').filter(l => !/^\d+$/.test(l.trim()) && !/-->/.test(l)).join(' ')
       .replace(/<[^>]+>|\{[^}]+\}|\[[^\]]*\]|\([^)]*\)/g,'').trim()).filter(Boolean);
    let total = 0, hit = 0; const freq = new Map();
    lines.forEach(line => {
      (line.toLowerCase().match(/[a-z']+/g) || []).forEach(t => {
        total++; const e = findWord(t); if (!e) return; hit++;
        const r = freq.get(e.id) || { e, n:0, line }; r.n++; freq.set(e.id, r);
      });
    });
    const all = [...freq.values()];
    const learn = all.filter(r => getWordStatus(r.e.id) !== 'MASTERED' && r.e.level !== 'A1-A2').sort((a,b) => b.n - a.n);
    const top = learn.slice(0, 40); st.words[id] = top.map(r => r.e.id); save();
    return { id, lines: lines.length, total, hit, distinct: all.length, mastered: all.length - learn.length, learn: learn.length, top };
  }

  window.mvStudy = ids => {
    const set = new Set(ids), l = allVocab.filter(w => set.has(w.id));
    if (!l.length) return;
    filteredVocab = l; currentCardIndex = 0; isCardFlipped = false;
    switchTab('vocab'); toast('Đã nạp ' + l.length + ' từ vào Flashcard', 'info');
  };
  window.mvPick = id => { activeId = id; document.getElementById('mv-file').click(); };
  window.mvCycle = id => { const n = NEXT[st.status[id] || '']; if (n) st.status[id] = n; else delete st.status[id]; save(); list(); };
  window.mvFilter = (k, v) => { f[k] = v; list(); };

  function result(r) {
    const m = M.find(x => x.id === r.id);
    const pct = r.total ? Math.round(r.hit / r.total * 100) : 0;
    const rows = r.top.map(x => `<div class="py-2 border-b border-slate-800 text-sm">
      <div class="flex flex-wrap items-baseline gap-2"><b class="text-white">${esc(x.e.word)}</b>
      <span class="text-slate-400 text-xs">${esc(x.e.ipa||'')} ${esc(x.e.pos||'')}</span>
      <span class="text-[10px] px-1.5 rounded bg-slate-800 text-emerald-300">${esc(x.e.level)}</span>
      <span class="text-[11px] text-amber-300">${x.n} lần</span></div>
      <div class="text-xs text-slate-300 mt-0.5">${esc(String(x.e.meaning).slice(0,110))}</div>
      <div class="text-xs text-slate-500 italic mt-0.5">“${esc(x.line.slice(0,140))}”</div></div>`).join('');
    return `<div class="bg-slate-900 border border-emerald-500/30 rounded-2xl p-4 space-y-3">
      <div class="flex justify-between items-start gap-2"><h3 class="font-bold text-white">Phân tích phụ đề: ${esc(m.title)}</h3>
      <button onclick="document.getElementById('mv-res').innerHTML=''" class="text-slate-400 text-xs hover:text-white">Đóng</button></div>
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
        <div class="bg-slate-950 rounded-xl p-2"><div class="text-lg font-bold text-emerald-400">${pct}%</div>số từ trong list 6000</div>
        <div class="bg-slate-950 rounded-xl p-2"><div class="text-lg font-bold text-indigo-400">${r.distinct}</div>từ khác nhau</div>
        <div class="bg-slate-950 rounded-xl p-2"><div class="text-lg font-bold text-sky-400">${r.mastered}</div>đã thuộc</div>
        <div class="bg-slate-950 rounded-xl p-2"><div class="text-lg font-bold text-amber-400">${r.learn}</div>B1+ chưa thuộc</div></div>
      <button onclick='mvStudy(${JSON.stringify(r.top.map(x => x.e.id))})' class="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm">Học trước ${r.top.length} từ hay gặp nhất</button>
      <div>${rows || '<p class="text-sm text-slate-400">Không tìm thấy từ nào.</p>'}</div></div>`;
  }

  function list() {
    const listEl = document.getElementById('mv-list');
    if (!listEl) return;
    const q = f.q.trim().toLowerCase();
    const items = M.filter(m => (f.lv === '0' || String(m.lv) === f.lv) && (!f.s || (st.status[m.id] || '') === f.s) &&
      (!q || (m.title + m.genre + m.themes).toLowerCase().includes(q)));
    listEl.innerHTML = items.map(m => {
      const s = st.status[m.id] || '';
      const sq = encodeURIComponent(m.title + ' ' + (typeof m.year === 'number' ? m.year : '') + ' phụ đề tiếng Việt');
      const saved = (st.words[m.id] || []).length;
      return `<div class="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2.5">
        <div class="flex justify-between gap-2">
          <div><h3 class="font-bold text-white">${esc(m.title)} <span class="text-slate-500 font-normal text-xs">${m.year}</span></h3>
          <p class="text-xs text-slate-400">${esc(m.genre)} • ${LV[m.lv]}</p></div>
          <button onclick="mvCycle('${m.id}')" class="h-fit px-2.5 py-1 rounded-lg text-[11px] font-semibold ${s ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-400 hover:text-white'}">${s ? ST[s] : '+ Danh sách'}</button>
        </div>
        <p class="text-xs text-slate-300">Từ vựng nổi bật: ${esc(m.themes)}</p>
        <div class="flex flex-wrap gap-2 pt-1 text-xs font-semibold">
          <button type="button" onclick="mvYtSearchQuick('${escJs(m.title + ' english clip subtitles')}')" class="px-3 py-1.5 rounded-lg bg-rose-600/25 hover:bg-rose-600/40 border border-rose-500/40 text-rose-200">▶ Tìm clip trong app</button>
          <a target="_blank" rel="noopener" href="https://www.justwatch.com/vn/search?q=${encodeURIComponent(m.title)}" class="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white">Tìm nơi xem (full)</a>
          <a target="_blank" rel="noopener" href="https://www.google.com/search?q=${sq}" class="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white">Tìm phụ đề</a>
          <button onclick="mvPick('${m.id}')" class="px-3 py-1.5 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-300">Phân tích .srt</button>
          ${saved ? `<button onclick='mvStudy(${JSON.stringify(st.words[m.id])})' class="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300">Ôn ${saved} từ đã lưu</button>` : ''}
        </div>
      </div>`;
    }).join('') || '<p class="text-sm text-slate-400">Không có phim phù hợp bộ lọc.</p>';
  }

  // ============================================================
  // RENDER MOVIES & YOUTUBE HUB
  // ============================================================
  window.renderMovies = function () {
    const root = document.getElementById('movies-root');
    if (!root) return;
    if (!root.dataset.ready) {
      root.dataset.ready = 1;
      root.innerHTML = `<div class="max-w-6xl mx-auto space-y-5">
        <!-- YouTube Hub -->
        <div class="bg-slate-900 border border-rose-500/30 rounded-3xl p-4 sm:p-5 space-y-4">
          <div class="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 class="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                <span class="inline-flex w-6 h-6 rounded-lg bg-rose-600 items-center justify-center text-xs">▶</span>
                YouTube Học Tiếng Anh trong App
              </h2>
              <p class="text-xs text-slate-400 mt-0.5">Tìm <b>video mới nhất</b> hoặc <b>kênh</b> ngay trong app • Transcript tương tác • Mini-player • Playlist • Ghi chú mốc thời gian</p>
            </div>
            <div class="flex items-center gap-1.5">
              <label class="flex items-center gap-1.5 text-[11px] text-slate-300 bg-slate-800 px-2.5 py-1.5 rounded-lg cursor-pointer">
                <input type="checkbox" ${st.autoNext ? 'checked' : ''} onchange="mvToggleAutoNext(this.checked)" class="accent-rose-500"> Tự chuyển tiếp
              </label>
              <button type="button" onclick="mvSetYtApiKey()" class="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-semibold">⚙️ API</button>
            </div>
          </div>

          <!-- Search + Filters + Autocomplete -->
          <div class="space-y-2">
            <form onsubmit="mvYtAction(event)" class="relative flex flex-col sm:flex-row gap-2">
              <div class="relative flex-1">
                <input id="mv-yt-input" type="text" autocomplete="off" oninput="mvOnSearchInput(this.value)" placeholder="Tìm video mới nhất, tìm kênh (vd: BBC Learning English) hoặc dán link YouTube..." class="w-full bg-slate-950 border border-slate-700 focus:border-rose-500 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white focus:outline-none">
                <div id="mv-yt-suggest" class="hidden absolute z-30 left-0 right-0 top-full mt-1 bg-slate-950 border border-slate-700 rounded-xl shadow-2xl overflow-hidden divide-y divide-slate-800/70"></div>
              </div>
              <button type="submit" class="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs sm:text-sm font-bold whitespace-nowrap transition-colors">Tìm / Phát ngay</button>
            </form>
            <div class="flex flex-wrap items-center gap-2 text-xs">
              <select id="mv-f-type" class="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200">
                <option value="video">Tìm Video</option>
                <option value="channel">Tìm Kênh</option>
              </select>
              <select id="mv-f-sort" class="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200">
                <option value="upload_date" selected>Mới nhất (Mặc định)</option>
                <option value="view_count">Nhiều lượt xem nhất</option>
                <option value="relevance">Liên quan nhất</option>
              </select>
              <select id="mv-f-dur" class="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200">
                <option value="">Mọi thời lượng</option>
                <option value="short">Ngắn (&lt; 4 phút)</option>
                <option value="medium">Vừa (4–20 phút)</option>
                <option value="long">Dài (&gt; 20 phút)</option>
              </select>
              <div class="flex flex-wrap items-center gap-1 ml-auto">
                <button id="mv-sv-search" type="button" onclick="mvSwitchSubView('search')" class="px-3 py-1.5 rounded-lg text-xs font-bold bg-rose-600/25 border border-rose-500/40 text-rose-200">Kết quả</button>
                <button id="mv-sv-channel" type="button" onclick="mvSwitchSubView('channel')" class="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 border border-slate-700 text-slate-400 hover:text-white">Trang kênh</button>
                <button id="mv-sv-history" type="button" onclick="mvSwitchSubView('history')" class="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 border border-slate-700 text-slate-400 hover:text-white">Lịch sử</button>
                <button id="mv-sv-playlists" type="button" onclick="mvSwitchSubView('playlists')" class="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 border border-slate-700 text-slate-400 hover:text-white">Playlist</button>
              </div>
            </div>
          </div>

          <!-- Quick Shortcuts -->
          <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span class="text-slate-400 mr-1">Gợi ý:</span>
            <button type="button" onclick="mvYtSearchQuick('BBC Learning English 6 minute english')" class="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200">BBC 6 Minute English</button>
            <button type="button" onclick="mvYtSearchQuick('TED-Ed english subtitles')" class="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200">TED-Ed</button>
            <button type="button" onclick="mvYtSearchQuick('Friends funny scenes english subtitles')" class="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200">Friends (Sub Anh)</button>
            <button type="button" onclick="mvYtSearchQuick('VOA Learning English')" class="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200">VOA Learning</button>
            <button type="button" onclick="mvOpenChannel('UCHaHD477h-FeBbVh9Sh7syA')" class="px-2.5 py-1 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-200">Kênh BBC Learning</button>
          </div>

          <!-- Embedded Player + Related + Transcript + Notes -->
          <div id="mv-yt-player-wrap" class="hidden space-y-3 pt-2 border-t border-slate-800">
            <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span id="mv-yt-now-playing" class="font-bold text-white truncate max-w-full lg:max-w-lg">Đang phát</span>
              <div class="flex flex-wrap items-center gap-1.5 shrink-0">
                <button type="button" onclick="mvSeekTo(getCurrentTime()-10)" class="px-2 py-1 rounded-lg bg-slate-800 text-slate-200 text-[11px]" title="Phím J">-10s</button>
                <button type="button" onclick="mvTogglePlayPause()" class="px-2 py-1 rounded-lg bg-slate-800 text-slate-200 text-[11px]" title="Phím Space">⏯</button>
                <button type="button" onclick="mvSeekTo(getCurrentTime()+10)" class="px-2 py-1 rounded-lg bg-slate-800 text-slate-200 text-[11px]" title="Phím L">+10s</button>
                <button type="button" onclick="mvPlayNext()" class="px-2 py-1 rounded-lg bg-slate-800 text-slate-200 text-[11px]">⏭ Tiếp</button>
                <button type="button" onclick="mvToggleMini(true)" class="px-2 py-1 rounded-lg bg-indigo-500/20 text-indigo-200 text-[11px] font-semibold">Thu nhỏ</button>
                <button id="mv-mode-yt" type="button" onclick="mvSwitchYtPlayer('youtube')" class="px-2 py-1 rounded-lg text-[11px] font-semibold border bg-rose-600/30 border-rose-500/50 text-rose-200">YouTube</button>
                <button id="mv-mode-alt" type="button" onclick="mvSwitchYtPlayer('alt')" class="px-2 py-1 rounded-lg text-[11px] font-semibold border bg-slate-800 border-slate-700 text-slate-400">Dự phòng</button>
                <button type="button" onclick="mvCloseYouTube()" class="px-2 py-1 rounded-lg bg-slate-800 hover:bg-rose-500/20 text-rose-300 text-[11px] font-semibold">Đóng</button>
              </div>
            </div>
            <div id="mv-yt-file-warn" class="hidden bg-amber-500/10 border border-amber-500/30 rounded-xl px-3.5 py-2 text-[11px] text-amber-200">
              <b>Lưu ý lỗi 153:</b> Hãy chạy file <b>run_app.bat</b> (mở qua <code>http://localhost:8000</code>) để xem trực tiếp không lỗi và dùng đủ phím tắt/tự chuyển video.
            </div>

            <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <!-- Player & Transcript -->
              <div class="lg:col-span-8 space-y-3">
                <div id="mv-yt-inline-slot">
                  <div id="mv-yt-player-host" class="w-full aspect-video bg-black rounded-2xl overflow-hidden border border-slate-800"></div>
                </div>
                <!-- Live Synced Subtitle Bar (Active Line + Real-time Progress) -->
                <div id="mv-yt-live-sub" class="hidden bg-slate-950/95 border border-emerald-500/40 rounded-2xl px-4 py-3 space-y-2 shadow-lg shadow-emerald-950/30">
                  <div class="flex items-center justify-between text-[10px]">
                    <span class="inline-flex items-center gap-1.5 font-bold text-emerald-300"><span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span> ĐANG NÓI (thời gian thực)</span>
                    <span id="mv-live-time" class="font-mono text-slate-400">0:00 → 0:08</span>
                  </div>
                  <div id="mv-live-multi" class="space-y-1.5 text-xs sm:text-sm"></div>
                  <div class="w-full h-1 bg-slate-800 rounded-full overflow-hidden">
                    <div id="mv-live-progress" class="h-full bg-gradient-to-r from-emerald-500 to-amber-400 transition-all duration-200" style="width: 10%"></div>
                  </div>
                </div>
                <div class="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                  <span>Phím tắt: <code>Space</code> phát/dừng • <code>J/L</code> ±10s • <code>M</code> tắt tiếng • <code>F</code> toàn màn hình</span>
                  <a id="mv-yt-open-ext" target="_blank" rel="noopener" href="https://www.youtube.com" class="px-2.5 py-1 rounded-lg bg-slate-800 text-white font-semibold">Mở trên YouTube ↗</a>
                </div>
                <div id="mv-yt-meta"></div>

                <!-- Interactive 5-Language Audio-Driven Transcript (no captions required!) -->
                <div class="bg-slate-950 border border-slate-800 rounded-2xl p-3 space-y-2.5">
                  <div class="flex items-center justify-between gap-2 text-[11px]">
                    <span class="text-xs font-bold text-emerald-300">Phụ đề gốc + Tiếng Việt</span>
                    <div class="flex items-center gap-1.5">
                      <select onchange="mvSetCaptionPair(this.value)" class="bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-[10px] text-white" title="Chọn thứ tự phụ đề song ngữ Anh - Việt">
                        <option value="vi">Anh + Việt</option>
                        <option value="vi-first">Việt + Anh</option>
                      </select>
                      <span id="mv-tr-status" class="text-[10px] text-amber-300"></span>
                    </div>
                  </div>
                  <div id="mv-yt-transcript" class="max-h-80 overflow-y-auto space-y-1.5 pr-1 scroll-smooth"></div>
                </div>

              </div>
              <aside id="mv-yt-side-slot" class="hidden lg:col-span-4 min-w-0">
                <div class="text-xs font-bold text-white mb-2">Video tiếp theo</div>
              </aside>
            </div>
          </div>

          <!-- Shared Word Popup -->
          <div id="mv-word-popup" class="hidden bg-slate-950 border border-emerald-500/40 rounded-2xl p-3.5"></div>

          <!-- Quick Oxford Lookup -->
          <form onsubmit="mvQuickLookup(event)" class="flex gap-2 pt-2 border-t border-slate-800/80">
            <input id="mv-quick-word" type="text" placeholder="Tra nhanh từ vừa nghe (vd: persevere, crucial...)" class="flex-1 bg-slate-950 border border-slate-700 focus:border-emerald-500 rounded-xl px-3 py-2 text-xs text-white focus:outline-none">
            <button type="submit" class="px-3.5 py-2 rounded-xl bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-500/40 text-emerald-300 text-xs font-semibold whitespace-nowrap">Tra Oxford</button>
          </form>

          <!-- Results / Channel / History / Playlists Area (moves beside the player when watching) -->
          <div id="mv-yt-results" class="hidden pt-1"></div>
        </div>

        <!-- Local video block removed: tab Video is captions-only -->
        <div hidden style="display:none!important" class="bg-slate-900 border border-indigo-500/30 rounded-3xl p-4 sm:p-5 space-y-4">
          <div>
            <h2 class="text-base sm:text-lg font-bold text-white">🎬 Trình phát file video & phụ đề song ngữ</h2>
            <p class="text-xs text-slate-400 mt-0.5">Chọn file video (.mp4/.webm/.mkv) + phụ đề .srt/.vtt Anh & Việt. Bấm trực tiếp vào từ trong phụ đề để tra Oxford và lưu câu thoại.</p>
          </div>
          <div class="flex flex-wrap items-center gap-2 text-xs">
            <label class="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold cursor-pointer">
              Chọn video (.mp4/.webm)<input id="mv-video-input" type="file" accept="video/*,.mkv" class="hidden">
            </label>
            <label class="px-3.5 py-2 rounded-xl bg-indigo-600/25 border border-indigo-500/40 text-indigo-200 font-semibold cursor-pointer">
              + Phụ đề Anh<input id="mv-en-sub-input" type="file" accept=".srt,.vtt,.txt" class="hidden">
            </label>
            <label class="px-3.5 py-2 rounded-xl bg-amber-600/20 border border-amber-500/40 text-amber-200 font-semibold cursor-pointer">
              + Phụ đề Việt<input id="mv-vi-sub-input" type="file" accept=".srt,.vtt,.txt" class="hidden">
            </label>
            <span id="mv-player-status" class="text-[11px] text-slate-400 ml-1">Chưa chọn video</span>
          </div>
          <div class="relative bg-black rounded-2xl overflow-hidden border border-slate-800">
            <video id="mv-video" controls class="w-full max-h-[420px] bg-black" preload="metadata"></video>
            <div class="pointer-events-none absolute inset-x-0 bottom-14 px-4 flex flex-col items-center gap-1 text-center">
              <div id="mv-sub-en" class="pointer-events-auto hidden bg-black/80 text-white text-base sm:text-xl font-bold px-3.5 py-1.5 rounded-xl max-w-3xl"></div>
              <div id="mv-sub-vi" class="hidden bg-black/75 text-amber-200 text-xs sm:text-sm font-medium px-3 py-1 rounded-lg max-w-3xl"></div>
            </div>
          </div>
          <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div class="flex flex-wrap items-center gap-1.5">
              <button onclick="mvReplayCue()" class="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-200 font-semibold">↺ Nghe lại câu</button>
              <button onclick="mvSaveQuote()" class="px-3 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 font-semibold">★ Lưu câu thoại</button>
              <button id="mv-btn-en" onclick="mvToggleSub('en')" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold border bg-emerald-500/20 border-emerald-500/40 text-emerald-300">Sub Anh</button>
              <button id="mv-btn-vi" onclick="mvToggleSub('vi')" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold border bg-amber-500/20 border-amber-500/40 text-amber-300">Sub Việt</button>
            </div>
            <select onchange="mvSetSpeed(this.value)" class="bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white">
              <option value="0.75">0.75x</option><option value="0.9">0.9x</option><option value="1" selected>1x</option><option value="1.25">1.25x</option>
            </select>
          </div>
        </div>

        <!-- Saved Quotes -->
        <div hidden style="display:none!important" class="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2.5">
          <h3 class="text-sm font-bold text-white">Sổ câu thoại đã lưu</h3>
          <div id="mv-quotes" class="space-y-2 max-h-48 overflow-y-auto"></div>
        </div>

        <!-- Curated 16 Movies -->
        <div hidden style="display:none!important" class="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <h2 class="text-base sm:text-lg font-bold text-white">Gợi ý 16 phim & series dễ học</h2>
          <div class="flex flex-wrap gap-2 mt-3">
            <input oninput="mvFilter('q',this.value)" placeholder="Tìm phim, chủ đề…" class="flex-1 min-w-[140px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white">
            <select onchange="mvFilter('lv',this.value)" class="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"><option value="0">Mọi độ khó</option><option value="1">Dễ</option><option value="2">Vừa</option><option value="3">Khó</option></select>
            <select onchange="mvFilter('s',this.value)" class="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"><option value="">Mọi trạng thái</option><option value="want">Muốn xem</option><option value="watching">Đang xem</option><option value="done">Đã xem</option></select>
          </div>
          <input id="mv-file" type="file" accept=".srt,.txt,.vtt" class="hidden">
        </div>
        <div id="mv-res"></div>
        <div id="mv-list" class="grid gap-3 sm:grid-cols-2"></div>
      </div>`;

      document.getElementById('mv-file').addEventListener('change', e => {
        const file = e.target.files[0]; e.target.value = '';
        if (!file || !activeId) return;
        const rd = new FileReader();
        rd.onload = () => { const out = document.getElementById('mv-res'); out.innerHTML = result(analyze(String(rd.result), activeId)); out.scrollIntoView({ behavior:'smooth' }); list(); };
        rd.readAsText(file);
      });

      const videoEl = document.getElementById('mv-video');
      const statusEl = document.getElementById('mv-player-status');
      videoEl.addEventListener('timeupdate', updateSubtitleOverlay);
      document.getElementById('mv-video-input').addEventListener('change', e => {
        const file = e.target.files[0]; e.target.value = ''; if (!file) return;
        if (videoUrl) URL.revokeObjectURL(videoUrl);
        videoUrl = URL.createObjectURL(file); videoEl.src = videoUrl; videoEl.load();
        statusEl.textContent = `Đã nạp: ${file.name}`;
      });
      document.getElementById('mv-en-sub-input').addEventListener('change', e => {
        const file = e.target.files[0]; e.target.value = ''; if (!file) return;
        const rd = new FileReader();
        rd.onload = () => { enCues = parseSubtitles(String(rd.result)); activeEnCue = undefined; updateSubtitleOverlay(); toast(`Đã nạp ${enCues.length} dòng phụ đề Anh!`, 'success'); };
        rd.readAsText(file);
      });
      document.getElementById('mv-vi-sub-input').addEventListener('change', e => {
        const file = e.target.files[0]; e.target.value = ''; if (!file) return;
        const rd = new FileReader();
        rd.onload = () => { viCues = parseSubtitles(String(rd.result)); activeViCue = undefined; updateSubtitleOverlay(); toast(`Đã nạp ${viCues.length} dòng phụ đề Việt!`, 'success'); };
        rd.readAsText(file);
      });

      document.addEventListener('click', (e) => {
        const sBox = document.getElementById('mv-yt-suggest');
        if (sBox && !sBox.contains(e.target) && e.target.id !== 'mv-yt-input') sBox.classList.add('hidden');
      });

      // Remove captions-only UI sections from DOM (not merely CSS-hidden).
      root.querySelectorAll('[hidden][style*="display:none"]').forEach(el => el.remove());
      root.querySelector('#mv-list')?.remove();
      root.querySelector('#mv-res')?.remove();
    }
    list();
    renderQuotes();
    loadYtApi();
  };
})();
