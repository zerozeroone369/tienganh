// LexiGram 6000 — Tab Tiếng Trung HSK 3.0 (11.000 từ) + Hán Việt + Luyện nét viết
(function () {
    const LEVEL_META = [
        { id: '1', label: 'HSK 1', desc: 'Cơ bản nhất' },
        { id: '2', label: 'HSK 2', desc: 'Giao tiếp đơn giản' },
        { id: '3', label: 'HSK 3', desc: 'Sơ trung cấp' },
        { id: '4', label: 'HSK 4', desc: 'Trung cấp' },
        { id: '5', label: 'HSK 5', desc: 'Trung cao cấp' },
        { id: '6', label: 'HSK 6', desc: 'Cao cấp' },
        { id: '7-9', label: 'HSK 7–9', desc: 'Chuyên sâu' }
    ];

    const STORE_KEY = 'lexigram_zh_progress_v2';
    const SCRIPT_KEY = 'lexigram_zh_script_v1';
    function loadScriptPref() {
        try { return localStorage.getItem(SCRIPT_KEY) === 'trad' ? 'trad' : 'simp'; }
        catch (e) { return 'simp'; }
    }
    const state = {
        script: loadScriptPref(), // 'simp' | 'trad'
        level: '1',
        mode: 'flashcard', // flashcard | quiz | search | write
        filter: 'all',     // all | due | mastered
        cardIdx: 0,
        revealed: false,
        showPinyinFront: false,
        quizItem: null,
        quizOptions: [],
        quizPicked: null,
        quizScore: 0,
        quizTotal: 0,
        searchQ: '',
        searchLvl: 'all',
        // Writing practice state
        writeWordKey: '',
        writeCharIdx: 0,
        showGuide: true,
        brushSize: 12,
        brushColor: '#f8fafc',
        strokes: [], // array of stroke point arrays
        drawing: false,
        curStroke: null,
        strokeAnimStatus: ''
    };

    function loadProgress() {
        try {
            return JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {};
        } catch (e) {
            return {};
        }
    }

    function saveProgress(prog) {
        try {
            localStorage.setItem(STORE_KEY, JSON.stringify(prog));
        } catch (e) { /* ignore quota */ }
    }

    let progress = loadProgress();

    function getData() {
        return Array.isArray(window.ZH_DATA) ? window.ZH_DATA : [];
    }

    function getViMap() {
        return window.ZH_VI && typeof window.ZH_VI === 'object' ? window.ZH_VI : {};
    }

    function wordKey(w) {
        return w[0] + '|' + w[1];
    }

    function cleanHanzi(raw) {
        return String(raw || '').replace(/[0-9]+$/, '').trim();
    }

    function toTrad(simpStr) {
        const clean = cleanHanzi(simpStr);
        if (window.ZH_TRAD && window.ZH_TRAD[clean]) return window.ZH_TRAD[clean];
        const chMap = window.ZH_CHAR_TRAD;
        if (!chMap) return clean;
        return Array.from(clean).map(ch => chMap[ch] || ch).join('');
    }

    function displayHanzi(simpRaw) {
        const clean = cleanHanzi(simpRaw);
        return state.script === 'trad' ? toTrad(clean) : clean;
    }

    function lookupMeta(w) {
        const key = wordKey(w);
        const viMap = getViMap();
        const entry = viMap[key] || viMap[w[0]];
        let vi = '';
        let hv = '';
        if (Array.isArray(entry)) {
            vi = entry[0] || '';
            hv = entry[1] || '';
        } else if (typeof entry === 'string') {
            vi = entry;
        }
        const hanziSimp = cleanHanzi(w[0]);
        const hanziTrad = toTrad(hanziSimp);
        return {
            hanziRaw: w[0],
            hanziSimp,
            hanziTrad,
            hanzi: state.script === 'trad' ? hanziTrad : hanziSimp,
            pinyin: w[1] || '',
            defEn: w[2] || '(chưa có nghĩa tiếng Anh)',
            level: w[3] || '1',
            vi,
            hv,
            key
        };
    }

    function esc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function stripDiacritics(s) {
        return String(s || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/đ/g, 'd')
            .replace(/Đ/g, 'D')
            .toLowerCase();
    }

    function speakZh(text, rate) {
        const clean = cleanHanzi(text);
        if (!clean) return;
        if (window.lexiAudio && typeof window.lexiAudio.speakZh === 'function') {
            window.lexiAudio.speakZh(clean, rate || 0.85);
            return;
        }
        if (!('speechSynthesis' in window)) return;
        try {
            window.speechSynthesis.cancel();
            const u = new SpeechSynthesisUtterance(clean);
            u.lang = 'zh-CN';
            u.rate = rate || 0.85;
            const voices = window.speechSynthesis.getVoices() || [];
            const zhVoice = voices.find(v => /zh[-_]?(CN|Hans)/i.test(v.lang)) || voices.find(v => /^zh/i.test(v.lang));
            if (zhVoice) u.voice = zhVoice;
            window.speechSynthesis.speak(u);
        } catch (e) { /* ignore */ }
    }

    function speakViText(text) {
        if (!text || !window.lexiAudio || typeof window.lexiAudio.speakVi !== 'function') return;
        window.lexiAudio.speakVi(text, 1.0);
    }

    function getLevelWords(levelId) {
        const data = getData();
        return data.filter(w => String(w[3]) === String(levelId));
    }

    function getFilteredDeck() {
        const words = getLevelWords(state.level);
        if (state.filter === 'mastered') return words.filter(w => progress[wordKey(w)] === 1);
        if (state.filter === 'due') return words.filter(w => progress[wordKey(w)] !== 1);
        return words;
    }

    function getLevelStats(levelId) {
        const words = getLevelWords(levelId);
        let learned = 0;
        for (let i = 0; i < words.length; i++) {
            if (progress[wordKey(words[i])] === 1) learned++;
        }
        return { total: words.length, learned };
    }

    function markWord(key, known) {
        if (known) progress[key] = 1;
        else progress[key] = 0;
        saveProgress(progress);
        if (known && typeof window.addXP === 'function') {
            try { window.addXP(2); } catch (e) { /* ignore */ }
        }
    }

    function pickQuiz() {
        const pool = getLevelWords(state.level);
        if (!pool.length) {
            state.quizItem = null;
            state.quizOptions = [];
            return;
        }
        const item = pool[Math.floor(Math.random() * pool.length)];
        const opts = [item];
        const usedKeys = new Set([wordKey(item)]);
        let guard = 0;
        while (opts.length < 4 && guard < 200) {
            guard++;
            const cand = pool[Math.floor(Math.random() * pool.length)];
            const ck = wordKey(cand);
            if (!usedKeys.has(ck)) {
                usedKeys.add(ck);
                opts.push(cand);
            }
        }
        for (let i = opts.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            const tmp = opts[i]; opts[i] = opts[j]; opts[j] = tmp;
        }
        state.quizItem = item;
        state.quizOptions = opts;
        state.quizPicked = null;
    }

    function findWordByKey(key) {
        const data = getData();
        return data.find(w => wordKey(w) === key) || null;
    }

    function ensureWriteWord() {
        if (state.writeWordKey) {
            const found = findWordByKey(state.writeWordKey);
            if (found) return found;
        }
        const deck = getLevelWords(state.level);
        if (deck.length) {
            const w = deck[state.cardIdx % deck.length];
            state.writeWordKey = wordKey(w);
            state.writeCharIdx = 0;
            return w;
        }
        return null;
    }

    function getCjkChars(wordStr) {
        return Array.from(cleanHanzi(wordStr)).filter(ch => {
            const c = ch.codePointAt(0);
            return (c >= 0x4E00 && c <= 0x9FFF) || (c >= 0x3400 && c <= 0x4DBF);
        });
    }

    function render() {
        const root = document.getElementById('zh-root');
        if (!root) return;

        const data = getData();
        if (!data.length) {
            root.innerHTML = `
                <div class="bg-slate-900 border border-rose-500/40 rounded-2xl p-6 text-center space-y-2">
                    <p class="text-rose-300 font-bold text-base">Chưa nạp dữ liệu từ vựng Tiếng Trung (zh_data.js)</p>
                    <p class="text-slate-400 text-xs">Hãy đảm bảo các file <code>zh_data.js</code>, <code>zh_vi.js</code> và <code>zh.js</code> nằm cùng thư mục với <code>index.html</code>.</p>
                </div>`;
            return;
        }

        const totalLearned = Object.values(progress).filter(v => v === 1).length;
        const levelButtons = LEVEL_META.map(lv => {
            const st = getLevelStats(lv.id);
            const active = state.level === lv.id;
            const pct = st.total ? Math.round((st.learned / st.total) * 100) : 0;
            return `
                <button data-zh-level="${esc(lv.id)}" class="p-2.5 rounded-xl border text-left transition-all ${active
                    ? 'bg-rose-500/15 border-rose-500/60 text-white shadow-sm'
                    : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'}">
                    <div class="flex items-center justify-between gap-1">
                        <span class="text-xs font-extrabold">${esc(lv.label)}</span>
                        <span class="text-[10px] ${active ? 'text-rose-300' : 'text-slate-400'}">${st.learned}/${st.total}</span>
                    </div>
                    <div class="w-full h-1 bg-slate-800 rounded-full mt-1.5 overflow-hidden">
                        <div class="h-full bg-rose-500" style="width:${pct}%"></div>
                    </div>
                </button>`;
        }).join('');

        const modeTabs = [
            { id: 'flashcard', label: 'Flashcard', icon: 'layers' },
            { id: 'quiz', label: 'Trắc nghiệm', icon: 'help-circle' },
            { id: 'write', label: 'Luyện nét viết', icon: 'pen-tool' },
            { id: 'search', label: 'Tra từ (11k)', icon: 'search' }
        ].map(m => {
            const active = state.mode === m.id;
            return `
                <button data-zh-mode="${m.id}" class="px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors ${active
                    ? 'bg-rose-600 text-white shadow-md shadow-rose-600/20'
                    : 'bg-slate-900 border border-slate-800 text-slate-300 hover:bg-slate-800'}">
                    <i data-lucide="${m.icon}" class="w-3.5 h-3.5"></i> ${m.label}
                </button>`;
        }).join('');

        let bodyHtml = '';
        if (state.mode === 'flashcard') bodyHtml = renderFlashcardHtml();
        else if (state.mode === 'quiz') bodyHtml = renderQuizHtml();
        else if (state.mode === 'write') bodyHtml = renderWriteHtml();
        else if (state.mode === 'search') bodyHtml = renderSearchHtml();

        root.innerHTML = `
            <div class="space-y-4">
                <!-- Header -->
                <div class="bg-gradient-to-br from-slate-900 via-slate-900 to-rose-950/30 border border-rose-500/25 rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <div class="flex items-center gap-2 flex-wrap">
                            <h2 class="text-lg sm:text-xl font-extrabold text-white">Tiếng Trung — HSK 3.0 (2025)</h2>
                            <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30">11.000 từ</span>
                            <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">Việt • Anh • Hán Việt</span>
                        </div>
                        <p class="text-xs text-slate-400 mt-1">Đủ 7 cấp đề cương HSK 3.0 chính thức • Tiến độ tách theo từng cách đọc (60 chữ đa âm) • Luyện viết chữ Hán trên ô điền tự</p>
                    </div>
                    <div class="flex items-center gap-3 shrink-0">
                        <div class="flex items-center bg-slate-950 border border-slate-700 rounded-xl p-0.5" title="Chuyển chữ Giản thể (HSK Đại lục) / Phồn thể (Đài Loan, Hồng Kông)">
                            <button data-zh-script="simp" class="px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors ${state.script === 'simp' ? 'bg-rose-600 text-white' : 'text-slate-400 hover:text-white'}">Giản thể</button>
                            <button data-zh-script="trad" class="px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors ${state.script === 'trad' ? 'bg-amber-600 text-white' : 'text-slate-400 hover:text-white'}">Phồn thể</button>
                        </div>
                        <div class="text-right">
                            <div class="text-[10px] text-slate-400 uppercase font-semibold">Đã thuộc</div>
                            <div class="text-xl font-extrabold text-rose-400">${totalLearned.toLocaleString('vi-VN')} <span class="text-xs text-slate-500">/ ${data.length.toLocaleString('vi-VN')}</span></div>
                        </div>
                    </div>
                </div>

                <!-- Level Grid -->
                <div class="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                    ${levelButtons}
                </div>

                <!-- Mode Switcher -->
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex flex-wrap items-center gap-2">${modeTabs}</div>
                    ${state.mode === 'flashcard' ? `
                        <div class="flex items-center gap-1.5 bg-slate-900 border border-slate-800 p-1 rounded-xl text-[11px]">
                            <button data-zh-filter="all" class="px-2.5 py-1 rounded-lg font-semibold ${state.filter === 'all' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'}">Tất cả</button>
                            <button data-zh-filter="due" class="px-2.5 py-1 rounded-lg font-semibold ${state.filter === 'due' ? 'bg-amber-600/30 text-amber-300' : 'text-slate-400 hover:text-white'}">Chưa thuộc</button>
                            <button data-zh-filter="mastered" class="px-2.5 py-1 rounded-lg font-semibold ${state.filter === 'mastered' ? 'bg-emerald-600/30 text-emerald-300' : 'text-slate-400 hover:text-white'}">Đã thuộc</button>
                        </div>
                    ` : ''}
                </div>

                <!-- Mode Body -->
                ${bodyHtml}

                <!-- Attribution -->
                <div class="text-[11px] text-slate-500 border-t border-slate-800/80 pt-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                        Nguồn dữ liệu:
                        <a href="https://github.com/marpalo/hsk-vocabulary-dataset" target="_blank" rel="noopener" class="text-slate-400 hover:text-rose-300 underline">marpalo/hsk-vocabulary-dataset</a> (CC BY 4.0) •
                        Nghĩa Anh: <a href="https://cc-cedict.org" target="_blank" rel="noopener" class="text-slate-400 hover:text-rose-300 underline">CC-CEDICT</a> (CC BY-SA 4.0) •
                        Hán Việt: <code>ph0ngp/hanviet-pinyin-wordlist</code> &amp; <code>hanViet.json</code>.
                    </div>
                    <div>60 chữ đa âm được lưu tiến độ theo từng cách đọc (<code>chữ|pinyin</code>).</div>
                </div>
            </div>
        `;

        bindEvents(root);
        if (state.mode === 'write') initWriteCanvas();
        if (window.lucide && typeof window.lucide.createIcons === 'function') {
            window.lucide.createIcons();
        }
    }

    function renderFlashcardHtml() {
        const deck = getFilteredDeck();
        if (!deck.length) {
            return `
                <div class="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center space-y-2">
                    <p class="text-white font-bold">Không còn thẻ nào trong bộ lọc này!</p>
                    <button data-zh-filter="all" class="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-bold text-white">Xem tất cả thẻ HSK ${esc(state.level)}</button>
                </div>`;
        }
        if (state.cardIdx >= deck.length) state.cardIdx = 0;
        if (state.cardIdx < 0) state.cardIdx = deck.length - 1;
        const m = lookupMeta(deck[state.cardIdx]);
        const isKnown = progress[m.key] === 1;

        return `
            <div class="max-w-2xl mx-auto space-y-4">
                <div class="flex items-center justify-between text-xs text-slate-400">
                    <span>Thẻ <b class="text-white">${state.cardIdx + 1}</b> / ${deck.length.toLocaleString('vi-VN')} • HSK ${esc(m.level)} ${isKnown ? '<span class="ml-1 text-emerald-400 font-bold">• Đã thuộc</span>' : ''}</span>
                    <label class="flex items-center gap-1.5 cursor-pointer select-none">
                        <input type="checkbox" id="zh-toggle-py" ${state.showPinyinFront ? 'checked' : ''} class="accent-rose-500">
                        <span>Hiện Pinyin mặt trước</span>
                    </label>
                </div>

                <div id="zh-flashcard" class="bg-slate-900 border ${isKnown ? 'border-emerald-500/40' : 'border-slate-700'} rounded-3xl p-6 sm:p-10 text-center space-y-4 shadow-xl min-h-[290px] flex flex-col items-center justify-center">
                    <button data-zh-speak="${esc(m.hanzi)}" class="text-6xl sm:text-7xl font-bold text-white hover:text-rose-300 transition-colors cursor-pointer tracking-wider" title="Bấm để nghe phát âm">
                        ${esc(m.hanzi)}
                    </button>
                    <div class="flex items-center gap-2">
                        <button data-zh-speak="${esc(m.hanzi)}" class="px-3 py-1 rounded-full bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 flex items-center gap-1">
                            <i data-lucide="volume-2" class="w-3.5 h-3.5 text-rose-400"></i> Nghe
                        </button>
                        <button data-zh-speak-slow="${esc(m.hanzi)}" class="px-3 py-1 rounded-full bg-slate-800 hover:bg-slate-700 text-xs text-slate-300">Chậm 0.6x</button>
                        <button data-zh-write-key="${esc(m.key)}" class="px-3 py-1 rounded-full bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-xs text-rose-300 font-semibold flex items-center gap-1">
                            <i data-lucide="pen-tool" class="w-3.5 h-3.5"></i> Luyện viết
                        </button>
                    </div>

                    ${(state.showPinyinFront || state.revealed) ? `
                        <div class="text-xl font-bold text-amber-300 tracking-wide">${esc(m.pinyin)}</div>
                    ` : ''}

                    ${state.revealed ? `
                        <div class="w-full border-t border-slate-800 pt-4 space-y-2.5 text-left sm:text-center">
                            ${m.hv ? `
                                <div class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-extrabold tracking-wide">
                                    Hán Việt: ${esc(m.hv)}
                                </div>` : ''}
                            <div class="text-lg sm:text-xl font-bold text-emerald-300">${esc(m.vi || '(chưa có nghĩa tiếng Việt)')}</div>
                            <div class="text-xs sm:text-sm text-slate-400 italic">${esc(m.defEn)}</div>
                            <div class="flex flex-wrap items-center justify-center gap-2 pt-1 text-[11px] text-slate-400">
                                ${m.vi ? `<button data-zh-speak-vi="${esc(m.vi.split(';')[0])}" class="px-2 py-0.5 rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300">🔊 Nghe nghĩa Việt</button>` : ''}
                                <span>So sánh phát âm:</span>
                                <a href="https://forvo.com/word/${encodeURIComponent(m.hanzi)}/#zh" target="_blank" rel="noopener" class="text-amber-300 hover:underline">Forvo</a>
                                <span>•</span>
                                <a href="https://www.mdbg.net/chinese/dictionary?page=worddict&wdrst=0&wdqb=${encodeURIComponent(m.hanzi)}" target="_blank" rel="noopener" class="text-sky-300 hover:underline">MDBG</a>
                                <span>•</span>
                                <a href="https://dict.youdao.com/result?word=${encodeURIComponent(m.hanzi)}&lang=zh" target="_blank" rel="noopener" class="text-rose-300 hover:underline">Youdao</a>
                            </div>
                        </div>
                    ` : `
                        <button id="zh-reveal-btn" class="mt-2 px-6 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-sm font-bold text-white">
                            Hiện nghĩa &amp; Âm Hán Việt
                        </button>
                    `}
                </div>

                <div class="grid grid-cols-4 gap-2">
                    <button id="zh-prev-btn" class="py-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-300">← Trước</button>
                    <button id="zh-miss-btn" class="py-3 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/40 text-xs font-bold text-rose-300">Chưa nhớ</button>
                    <button id="zh-know-btn" class="py-3 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-xs font-bold text-emerald-300">Đã nhớ ✓</button>
                    <button id="zh-next-btn" class="py-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-300">Tiếp →</button>
                </div>
            </div>
        `;
    }

    function renderQuizHtml() {
        if (!state.quizItem) pickQuiz();
        if (!state.quizItem) {
            return `<div class="bg-slate-900 border border-slate-800 rounded-2xl p-6 text-center text-slate-400 text-sm">Không có dữ liệu cho cấp này.</div>`;
        }
        const m = lookupMeta(state.quizItem);
        const answered = state.quizPicked !== null;
        const pct = state.quizTotal ? Math.round((state.quizScore / state.quizTotal) * 100) : 0;

        const optsHtml = state.quizOptions.map(opt => {
            const om = lookupMeta(opt);
            const isCorrect = om.key === m.key;
            const isPicked = state.quizPicked === om.key;
            let cls = 'bg-slate-950 border-slate-700 hover:border-rose-500/60 text-slate-100';
            if (answered) {
                if (isCorrect) cls = 'bg-emerald-600/20 border-emerald-500 text-emerald-200';
                else if (isPicked) cls = 'bg-rose-600/20 border-rose-500 text-rose-200';
                else cls = 'bg-slate-950/60 border-slate-800 text-slate-500';
            }
            return `
                <button data-zh-pick="${esc(om.key)}" ${answered ? 'disabled' : ''} class="p-3.5 rounded-xl border text-left transition-all ${cls}">
                    <div class="text-sm font-bold">${esc(om.vi || om.defEn)}</div>
                    ${answered ? `<div class="text-[11px] opacity-80 mt-0.5">${esc(om.hanzi)} (${esc(om.pinyin)})${om.hv ? ' • ' + esc(om.hv) : ''}</div>` : ''}
                </button>`;
        }).join('');

        return `
            <div class="max-w-2xl mx-auto bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-7 space-y-5">
                <div class="flex items-center justify-between text-xs text-slate-400">
                    <span>Trắc nghiệm HSK ${esc(state.level)}</span>
                    <span class="font-bold text-emerald-400">Điểm: ${state.quizScore}/${state.quizTotal} (${pct}%)</span>
                </div>
                <div class="text-center py-3 space-y-2">
                    <button data-zh-speak="${esc(m.hanzi)}" class="text-6xl font-bold text-white hover:text-rose-300 transition-colors cursor-pointer">${esc(m.hanzi)}</button>
                    <div class="text-xs text-slate-400">Bấm chữ Hán để nghe phát âm</div>
                    ${answered ? `
                        <div class="space-y-1 pt-2">
                            <div class="text-lg font-bold text-amber-300">${esc(m.pinyin)} ${m.hv ? `<span class="text-xs px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 ml-1">${esc(m.hv)}</span>` : ''}</div>
                            <div class="text-xs text-slate-400 italic">${esc(m.defEn)}</div>
                        </div>
                    ` : ''}
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">${optsHtml}</div>
                ${answered ? `
                    <div class="flex items-center justify-between gap-2 pt-2">
                        <button data-zh-write-key="${esc(m.key)}" class="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-slate-200 flex items-center gap-1.5">
                            <i data-lucide="pen-tool" class="w-3.5 h-3.5 text-rose-400"></i> Luyện viết từ này
                        </button>
                        <button id="zh-quiz-next" class="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-bold text-white">Câu tiếp theo →</button>
                    </div>
                ` : ''}
            </div>
        `;
    }

    function renderWriteHtml() {
        const w = ensureWriteWord();
        if (!w) {
            return `<div class="bg-slate-900 border border-slate-800 rounded-2xl p-6 text-center text-slate-400">Chưa có từ để luyện viết.</div>`;
        }
        const m = lookupMeta(w);
        const chars = getCjkChars(m.hanzi);
        if (state.writeCharIdx >= chars.length) state.writeCharIdx = 0;
        const activeChar = chars[state.writeCharIdx] || m.hanzi[0] || '';

        const deck = getLevelWords(state.level);
        const curPos = deck.findIndex(x => wordKey(x) === m.key);

        const charBtns = chars.map((ch, idx) => `
            <button data-zh-char-idx="${idx}" class="w-12 h-12 rounded-xl border text-2xl font-bold transition-all ${idx === state.writeCharIdx
                ? 'bg-rose-500/20 border-rose-500 text-white shadow-md'
                : 'bg-slate-950 border-slate-700 text-slate-400 hover:text-white'}">${esc(ch)}</button>
        `).join('');

        return `
            <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <!-- Left: Canvas Pad -->
                <div class="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-3xl p-5 flex flex-col items-center space-y-4">
                    <div class="w-full flex items-center justify-between gap-2 flex-wrap">
                        <div class="flex items-center gap-2">
                            <span class="text-xs font-bold text-slate-300">Chọn chữ để viết:</span>
                            <div class="flex items-center gap-1.5">${charBtns}</div>
                        </div>
                        <button data-zh-speak="${esc(m.hanzi)}" class="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                            <i data-lucide="volume-2" class="w-3.5 h-3.5 text-rose-400"></i> Nghe
                        </button>
                    </div>

                    <!-- TianZiGe Canvas -->
                    <div class="relative w-full max-w-[360px] aspect-square rounded-2xl overflow-hidden border-2 border-rose-500/40 bg-slate-950 shadow-inner select-none touch-none">
                        <canvas id="zh-write-canvas" width="420" height="420" class="w-full h-full cursor-crosshair block"></canvas>
                        <div id="zh-stroke-anim-box" class="hidden absolute inset-0 bg-slate-950/95 flex flex-col items-center justify-center p-2"></div>
                    </div>

                    ${state.strokeAnimStatus ? `<div class="text-[11px] text-amber-300 text-center">${esc(state.strokeAnimStatus)}</div>` : ''}

                    <!-- Tools -->
                    <div class="w-full max-w-[420px] flex flex-wrap items-center justify-center gap-2">
                        <button id="zh-write-guide" class="px-3 py-2 rounded-xl text-xs font-bold border ${state.showGuide ? 'bg-amber-500/20 border-amber-500/50 text-amber-200' : 'bg-slate-800 border-slate-700 text-slate-300'}">
                            ${state.showGuide ? 'Ẩn chữ mẫu' : 'Hiện chữ mẫu'}
                        </button>
                        <button id="zh-write-undo" class="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200">Hoàn tác</button>
                        <button id="zh-write-clear" class="px-3 py-2 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/40 text-xs font-bold text-rose-300">Xóa</button>
                        <button id="zh-write-anim" class="px-3 py-2 rounded-xl bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/40 text-xs font-bold text-indigo-300">Xem nét mẫu</button>
                    </div>

                    <div class="flex flex-wrap items-center justify-center gap-3 text-xs text-slate-400">
                        <label class="flex items-center gap-2">
                            <span>Nét:</span>
                            <input id="zh-brush-size" type="range" min="5" max="24" value="${state.brushSize}" class="w-24 accent-rose-500">
                            <span class="text-slate-200 font-bold w-5">${state.brushSize}</span>
                        </label>
                        <div class="flex items-center gap-1.5">
                            <span>Màu:</span>
                            ${['#f8fafc', '#fb7185', '#fbbf24', '#34d399'].map(c => `
                                <button data-zh-color="${c}" class="w-5 h-5 rounded-full border-2 ${state.brushColor === c ? 'border-white scale-110' : 'border-slate-700'}" style="background:${c}"></button>
                            `).join('')}
                        </div>
                    </div>
                </div>

                <!-- Right: Word Info & Quick Jump -->
                <div class="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-3xl p-5 flex flex-col justify-between space-y-4">
                    <div class="space-y-3">
                        <div class="flex items-center justify-between">
                            <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30">HSK ${esc(m.level)}</span>
                            <span class="text-[11px] text-slate-400">Ký tự đang tập: <b class="text-white text-sm">${esc(activeChar)}</b></span>
                        </div>
                        <div class="text-4xl font-bold text-white tracking-wider">${esc(m.hanzi)}</div>
                        <div class="text-lg font-bold text-amber-300">${esc(m.pinyin)}</div>
                        ${m.hv ? `<div class="inline-block px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-extrabold">Hán Việt: ${esc(m.hv)}</div>` : ''}
                        <div class="text-base font-bold text-emerald-300">${esc(m.vi || '(chưa có nghĩa Việt)')}</div>
                        <div class="text-xs text-slate-400 italic">${esc(m.defEn)}</div>

                        <div class="bg-slate-950/70 border border-slate-800 rounded-2xl p-3 text-xs text-slate-400 space-y-1">
                            <div class="font-bold text-slate-200">Mẹo luyện nét chữ Hán:</div>
                            <p>• Viết theo nguyên tắc: <b>Ngang trước sổ sau, phẩy trước mác sau, trên trước dưới sau, trái trước phải sau</b>.</p>
                            <p>• Bật chữ mẫu mờ để đồ theo 3–5 lần, sau đó ẩn chữ mẫu để tự viết lại.</p>
                            <p>• Bấm <b>"Xem nét mẫu"</b> (cần mạng) để xem thứ tự từng nét chuẩn.</p>
                        </div>
                    </div>

                    <div class="space-y-2">
                        <div class="flex items-center gap-2">
                            <button id="zh-write-mark" class="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white">Đánh dấu đã nhớ từ này ✓</button>
                        </div>
                        <div class="grid grid-cols-2 gap-2">
                            <button id="zh-write-prev" class="py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200">← Từ trước</button>
                            <button id="zh-write-next" class="py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200">Từ tiếp →</button>
                        </div>
                        ${curPos >= 0 ? `<div class="text-[11px] text-center text-slate-500">Vị trí trong HSK ${esc(state.level)}: ${curPos + 1} / ${deck.length}</div>` : ''}
                    </div>
                </div>
            </div>
        `;
    }

    function renderSearchHtml() {
        const data = getData();
        const q = (state.searchQ || '').trim();
        const qNorm = stripDiacritics(q);
        const matches = [];
        for (let i = 0; i < data.length; i++) {
            const w = data[i];
            if (state.searchLvl !== 'all' && String(w[3]) !== state.searchLvl) continue;
            if (!q) {
                matches.push(w);
                if (matches.length >= 60) break;
                continue;
            }
            const m = lookupMeta(w);
            const hay = `${m.hanziSimp} ${m.hanziTrad} ${m.pinyin} ${stripDiacritics(m.pinyin)} ${m.hv} ${stripDiacritics(m.hv)} ${m.vi} ${stripDiacritics(m.vi)} ${m.defEn.toLowerCase()}`;
            if (hay.includes(q.toLowerCase()) || hay.includes(qNorm)) {
                matches.push(w);
                if (matches.length >= 80) break;
            }
        }

        const rows = matches.map(w => {
            const m = lookupMeta(w);
            const known = progress[m.key] === 1;
            return `
                <div class="bg-slate-950/70 border border-slate-800 hover:border-slate-600 rounded-2xl p-3 flex items-center justify-between gap-3">
                    <div class="flex items-center gap-3 min-w-0">
                        <button data-zh-speak="${esc(m.hanzi)}" class="text-2xl font-bold text-white hover:text-rose-300 shrink-0 min-w-[60px] text-left cursor-pointer" title="Nghe phát âm">${esc(m.hanzi)}</button>
                        <div class="min-w-0">
                            <div class="flex items-center gap-2 flex-wrap">
                                <span class="text-xs font-bold text-amber-300">${esc(m.pinyin)}</span>
                                ${m.hv ? `<span class="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 font-bold">${esc(m.hv)}</span>` : ''}
                                <span class="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">HSK ${esc(m.level)}</span>
                                ${known ? '<span class="text-[10px] text-emerald-400 font-bold">✓ Đã thuộc</span>' : ''}
                            </div>
                            <div class="text-xs text-emerald-300 font-semibold truncate mt-0.5">${esc(m.vi || '')}</div>
                            <div class="text-[11px] text-slate-500 truncate">${esc(m.defEn)}</div>
                        </div>
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0">
                        <button data-zh-write-key="${esc(m.key)}" class="px-2.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-[11px] font-bold text-rose-300">Viết</button>
                        <button data-zh-speak="${esc(m.hanzi)}" class="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300" title="Nghe">
                            <i data-lucide="volume-2" class="w-3.5 h-3.5"></i>
                        </button>
                    </div>
                </div>`;
        }).join('');

        return `
            <div class="bg-slate-900 border border-slate-800 rounded-3xl p-4 sm:p-5 space-y-4">
                <div class="flex flex-col sm:flex-row gap-2">
                    <div class="relative flex-1">
                        <i data-lucide="search" class="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"></i>
                        <input id="zh-search-input" type="text" value="${esc(state.searchQ)}" placeholder="Tìm theo chữ Hán, pinyin, âm Hán Việt, nghĩa Việt hoặc tiếng Anh..." class="w-full bg-slate-950 border border-slate-700 focus:border-rose-500 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white focus:outline-none">
                    </div>
                    <select id="zh-search-lvl" class="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none">
                        <option value="all" ${state.searchLvl === 'all' ? 'selected' : ''}>Tất cả HSK (11.000)</option>
                        ${LEVEL_META.map(lv => `<option value="${lv.id}" ${state.searchLvl === lv.id ? 'selected' : ''}>${lv.label}</option>`).join('')}
                    </select>
                </div>
                <div class="text-[11px] text-slate-400">Hiển thị ${matches.length} kết quả${matches.length >= 80 ? ' (đang giới hạn 80 dòng đầu — gõ thêm để lọc chính xác hơn)' : ''}</div>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-[560px] overflow-y-auto pr-1">${rows || '<div class="text-slate-500 text-sm p-4">Không tìm thấy từ phù hợp.</div>'}</div>
            </div>
        `;
    }

    function drawWriteCanvas() {
        const canvas = document.getElementById('zh-write-canvas');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const W = canvas.width;
        const H = canvas.height;
        ctx.clearRect(0, 0, W, H);

        // Background
        ctx.fillStyle = '#090f1d';
        ctx.fillRect(0, 0, W, H);

        // TianZiGe (田字格) dashed guide lines
        ctx.save();
        ctx.strokeStyle = 'rgba(244, 63, 94, 0.25)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([8, 6]);
        // Center horizontal & vertical
        ctx.beginPath();
        ctx.moveTo(0, H / 2); ctx.lineTo(W, H / 2);
        ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H);
        ctx.stroke();
        // Diagonals (MiZiGe subtle)
        ctx.strokeStyle = 'rgba(244, 63, 94, 0.14)';
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(W, H);
        ctx.moveTo(W, 0); ctx.lineTo(0, H);
        ctx.stroke();
        ctx.restore();

        // Outer border
        ctx.strokeStyle = 'rgba(244, 63, 94, 0.45)';
        ctx.lineWidth = 3;
        ctx.strokeRect(1.5, 1.5, W - 3, H - 3);

        // Ghost guide character
        const w = ensureWriteWord();
        if (state.showGuide && w) {
            const disp = displayHanzi(w[0]);
            const chars = getCjkChars(disp);
            const ch = chars[state.writeCharIdx] || disp[0] || '';
            if (ch) {
                ctx.save();
                ctx.fillStyle = 'rgba(251, 191, 36, 0.20)';
                ctx.font = `400 ${Math.round(W * 0.74)}px "KaiTi", "STKaiti", "BiauKai", "DFKai-SB", "Noto Serif SC", "Noto Serif TC", "Microsoft YaHei", serif`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(ch, W / 2, H / 2 + W * 0.03);
                ctx.restore();
            }
        }

        // User strokes
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (const st of state.strokes) {
            if (!st.pts || !st.pts.length) continue;
            ctx.strokeStyle = st.color || '#f8fafc';
            ctx.lineWidth = st.size || 12;
            ctx.beginPath();
            ctx.moveTo(st.pts[0].x, st.pts[0].y);
            for (let i = 1; i < st.pts.length; i++) {
                ctx.lineTo(st.pts[i].x, st.pts[i].y);
            }
            if (st.pts.length === 1) ctx.lineTo(st.pts[0].x + 0.1, st.pts[0].y + 0.1);
            ctx.stroke();
        }
        ctx.restore();
    }

    function initWriteCanvas() {
        const canvas = document.getElementById('zh-write-canvas');
        if (!canvas) return;
        drawWriteCanvas();

        function getPos(e) {
            const rect = canvas.getBoundingClientRect();
            const touch = e.touches && e.touches[0] ? e.touches[0] : (e.changedTouches && e.changedTouches[0] ? e.changedTouches[0] : null);
            const cx = touch ? touch.clientX : e.clientX;
            const cy = touch ? touch.clientY : e.clientY;
            return {
                x: (cx - rect.left) * (canvas.width / rect.width),
                y: (cy - rect.top) * (canvas.height / rect.height)
            };
        }

        function startDraw(e) {
            e.preventDefault();
            state.drawing = true;
            const st = { pts: [getPos(e)], color: state.brushColor, size: state.brushSize };
            state.strokes.push(st);
            state.curStroke = st;
            drawWriteCanvas();
        }

        function moveDraw(e) {
            if (!state.drawing || !state.curStroke) return;
            e.preventDefault();
            state.curStroke.pts.push(getPos(e));
            drawWriteCanvas();
        }

        function endDraw() {
            state.drawing = false;
            state.curStroke = null;
        }

        canvas.addEventListener('mousedown', startDraw);
        canvas.addEventListener('mousemove', moveDraw);
        window.addEventListener('mouseup', endDraw);
        canvas.addEventListener('touchstart', startDraw, { passive: false });
        canvas.addEventListener('touchmove', moveDraw, { passive: false });
        canvas.addEventListener('touchend', endDraw);
    }

    function showStrokeOrderAnimation() {
        const w = ensureWriteWord();
        const box = document.getElementById('zh-stroke-anim-box');
        if (!w || !box) return;
        const chars = getCjkChars(displayHanzi(w[0]));
        const ch = chars[state.writeCharIdx] || '';
        if (!ch) return;

        box.classList.remove('hidden');
        box.innerHTML = `<div class="text-xs text-slate-300">Đang tải thứ tự nét cho <b class="text-white text-lg">${esc(ch)}</b>...</div>`;
        state.strokeAnimStatus = '';

        // Fetch stroke SVG data directly from jsdelivr (hanzi-writer-data) — works cleanly without external script loader!
        const url = `https://cdn.jsdelivr.net/npm/hanzi-writer-data@latest/${encodeURIComponent(ch)}.json`;
        fetch(url)
            .then(r => {
                if (!r.ok) throw new Error('HTTP ' + r.status);
                return r.json();
            })
            .then(data => {
                if (!data || !Array.isArray(data.strokes)) throw new Error('Bad data');
                const strokePaths = data.strokes.map((d, i) => `
                    <path d="${d}" fill="rgba(255,255,255,0.12)" class="zh-s-bg" />
                `).join('');
                box.innerHTML = `
                    <div class="relative w-full h-full flex flex-col items-center justify-center">
                        <svg viewBox="0 0 1024 1024" class="w-64 h-64 sm:w-72 sm:h-72">
                            <g transform="scale(1, -1) translate(0, -900)">
                                ${strokePaths}
                                ${data.strokes.map((d, i) => `<path id="zh-st-${i}" d="${d}" fill="#fb7185" opacity="0" style="transition: opacity 0.25s ease;" />`).join('')}
                            </g>
                        </svg>
                        <div class="flex items-center gap-2 mt-1">
                            <span id="zh-st-label" class="text-[11px] text-amber-300 font-bold">Tổng: ${data.strokes.length} nét</span>
                            <button id="zh-st-replay" class="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] text-white font-semibold">Xem lại</button>
                            <button id="zh-st-close" class="px-2.5 py-1 rounded-lg bg-rose-600/30 hover:bg-rose-600/50 text-[11px] text-rose-200 font-semibold">Đóng &amp; Viết</button>
                        </div>
                    </div>
                `;
                let timer = null;
                function play() {
                    if (timer) clearInterval(timer);
                    data.strokes.forEach((_, i) => {
                        const el = document.getElementById('zh-st-' + i);
                        if (el) el.setAttribute('opacity', '0');
                    });
                    let idx = 0;
                    const lbl = document.getElementById('zh-st-label');
                    timer = setInterval(() => {
                        if (idx >= data.strokes.length) {
                            clearInterval(timer);
                            if (lbl) lbl.textContent = `Hoàn tất ${data.strokes.length} nét!`;
                            return;
                        }
                        const el = document.getElementById('zh-st-' + idx);
                        if (el) el.setAttribute('opacity', '1');
                        if (lbl) lbl.textContent = `Nét ${idx + 1} / ${data.strokes.length}`;
                        idx++;
                    }, 520);
                }
                play();
                const replayBtn = document.getElementById('zh-st-replay');
                if (replayBtn) replayBtn.onclick = play;
                const closeBtn = document.getElementById('zh-st-close');
                if (closeBtn) closeBtn.onclick = () => {
                    if (timer) clearInterval(timer);
                    box.classList.add('hidden');
                };
            })
            .catch(() => {
                box.classList.add('hidden');
                state.strokeAnimStatus = 'Không tải được thứ tự nét (cần kết nối mạng). Bạn vẫn có thể đồ theo chữ mẫu mờ offline!';
                render();
            });
    }

    function bindEvents(root) {
        root.querySelectorAll('[data-zh-script]').forEach(btn => {
            btn.addEventListener('click', () => {
                state.script = btn.dataset.zhScript === 'trad' ? 'trad' : 'simp';
                try { localStorage.setItem(SCRIPT_KEY, state.script); } catch (e) {}
                state.strokes = [];
                state.strokeAnimStatus = '';
                render();
            });
        });

        root.querySelectorAll('[data-zh-level]').forEach(btn => {
            btn.addEventListener('click', () => {
                state.level = btn.dataset.zhLevel;
                state.cardIdx = 0;
                state.revealed = false;
                state.quizItem = null;
                state.writeWordKey = '';
                state.writeCharIdx = 0;
                state.strokes = [];
                state.strokeAnimStatus = '';
                render();
            });
        });

        root.querySelectorAll('[data-zh-mode]').forEach(btn => {
            btn.addEventListener('click', () => {
                state.mode = btn.dataset.zhMode;
                state.strokeAnimStatus = '';
                if (state.mode === 'quiz' && !state.quizItem) pickQuiz();
                render();
            });
        });

        root.querySelectorAll('[data-zh-filter]').forEach(btn => {
            btn.addEventListener('click', () => {
                state.filter = btn.dataset.zhFilter;
                state.cardIdx = 0;
                state.revealed = false;
                render();
            });
        });

        root.querySelectorAll('[data-zh-speak]').forEach(btn => {
            btn.addEventListener('click', () => speakZh(btn.dataset.zhSpeak, 0.85));
        });
        root.querySelectorAll('[data-zh-speak-slow]').forEach(btn => {
            btn.addEventListener('click', () => speakZh(btn.dataset.zhSpeakSlow, 0.55));
        });
        root.querySelectorAll('[data-zh-speak-vi]').forEach(btn => {
            btn.addEventListener('click', () => speakViText(btn.dataset.zhSpeakVi));
        });

        root.querySelectorAll('[data-zh-write-key]').forEach(btn => {
            btn.addEventListener('click', () => {
                state.writeWordKey = btn.dataset.zhWriteKey;
                state.writeCharIdx = 0;
                state.strokes = [];
                state.strokeAnimStatus = '';
                state.mode = 'write';
                render();
            });
        });

        const togglePy = root.querySelector('#zh-toggle-py');
        if (togglePy) {
            togglePy.addEventListener('change', () => {
                state.showPinyinFront = togglePy.checked;
                render();
            });
        }

        const revealBtn = root.querySelector('#zh-reveal-btn');
        if (revealBtn) revealBtn.addEventListener('click', () => { state.revealed = true; render(); });

        const prevBtn = root.querySelector('#zh-prev-btn');
        if (prevBtn) prevBtn.addEventListener('click', () => { state.cardIdx--; state.revealed = false; render(); });

        const nextBtn = root.querySelector('#zh-next-btn');
        if (nextBtn) nextBtn.addEventListener('click', () => { state.cardIdx++; state.revealed = false; render(); });

        const missBtn = root.querySelector('#zh-miss-btn');
        if (missBtn) missBtn.addEventListener('click', () => {
            const deck = getFilteredDeck();
            if (deck[state.cardIdx]) markWord(wordKey(deck[state.cardIdx]), false);
            state.cardIdx++; state.revealed = false; render();
        });

        const knowBtn = root.querySelector('#zh-know-btn');
        if (knowBtn) knowBtn.addEventListener('click', () => {
            const deck = getFilteredDeck();
            if (deck[state.cardIdx]) markWord(wordKey(deck[state.cardIdx]), true);
            state.cardIdx++; state.revealed = false; render();
        });

        // Quiz
        root.querySelectorAll('[data-zh-pick]').forEach(btn => {
            btn.addEventListener('click', () => {
                if (state.quizPicked !== null || !state.quizItem) return;
                const picked = btn.dataset.zhPick;
                state.quizPicked = picked;
                state.quizTotal++;
                const ok = picked === wordKey(state.quizItem);
                if (ok) {
                    state.quizScore++;
                    markWord(wordKey(state.quizItem), true);
                }
                render();
            });
        });
        const quizNext = root.querySelector('#zh-quiz-next');
        if (quizNext) quizNext.addEventListener('click', () => { pickQuiz(); render(); });

        // Search
        const sInput = root.querySelector('#zh-search-input');
        if (sInput) {
            let t = null;
            sInput.addEventListener('input', () => {
                state.searchQ = sInput.value;
                clearTimeout(t);
                t = setTimeout(() => {
                    const pos = sInput.selectionStart || sInput.value.length;
                    render();
                    const ni = document.getElementById('zh-search-input');
                    if (ni) {
                        ni.focus();
                        try { ni.setSelectionRange(pos, pos); } catch (e) { /* ignore */ }
                    }
                }, 160);
            });
        }
        const sLvl = root.querySelector('#zh-search-lvl');
        if (sLvl) sLvl.addEventListener('change', () => { state.searchLvl = sLvl.value; render(); });

        // Writing controls
        root.querySelectorAll('[data-zh-char-idx]').forEach(btn => {
            btn.addEventListener('click', () => {
                state.writeCharIdx = Number(btn.dataset.zhCharIdx) || 0;
                state.strokes = [];
                state.strokeAnimStatus = '';
                render();
            });
        });
        const gBtn = root.querySelector('#zh-write-guide');
        if (gBtn) gBtn.addEventListener('click', () => { state.showGuide = !state.showGuide; render(); });
        const uBtn = root.querySelector('#zh-write-undo');
        if (uBtn) uBtn.addEventListener('click', () => { state.strokes.pop(); drawWriteCanvas(); });
        const cBtn = root.querySelector('#zh-write-clear');
        if (cBtn) cBtn.addEventListener('click', () => { state.strokes = []; drawWriteCanvas(); });
        const aBtn = root.querySelector('#zh-write-anim');
        if (aBtn) aBtn.addEventListener('click', showStrokeOrderAnimation);

        const bSlider = root.querySelector('#zh-brush-size');
        if (bSlider) bSlider.addEventListener('input', () => {
            state.brushSize = Number(bSlider.value) || 12;
            const span = bSlider.nextElementSibling;
            if (span) span.textContent = String(state.brushSize);
        });
        root.querySelectorAll('[data-zh-color]').forEach(btn => {
            btn.addEventListener('click', () => {
                state.brushColor = btn.dataset.zhColor;
                render();
            });
        });
        const wMark = root.querySelector('#zh-write-mark');
        if (wMark) wMark.addEventListener('click', () => {
            const w = ensureWriteWord();
            if (w) markWord(wordKey(w), true);
            const deck = getLevelWords(state.level);
            const idx = deck.findIndex(x => wordKey(x) === state.writeWordKey);
            if (deck.length) {
                const nw = deck[(idx + 1) % deck.length];
                state.writeWordKey = wordKey(nw);
                state.writeCharIdx = 0;
                state.strokes = [];
                state.strokeAnimStatus = '';
            }
            render();
        });
        const wPrev = root.querySelector('#zh-write-prev');
        if (wPrev) wPrev.addEventListener('click', () => {
            const deck = getLevelWords(state.level);
            const idx = deck.findIndex(x => wordKey(x) === state.writeWordKey);
            if (deck.length) {
                const nw = deck[(idx - 1 + deck.length) % deck.length];
                state.writeWordKey = wordKey(nw);
                state.writeCharIdx = 0;
                state.strokes = [];
                state.strokeAnimStatus = '';
                render();
            }
        });
        const wNext = root.querySelector('#zh-write-next');
        if (wNext) wNext.addEventListener('click', () => {
            const deck = getLevelWords(state.level);
            const idx = deck.findIndex(x => wordKey(x) === state.writeWordKey);
            if (deck.length) {
                const nw = deck[(idx + 1) % deck.length];
                state.writeWordKey = wordKey(nw);
                state.writeCharIdx = 0;
                state.strokes = [];
                state.strokeAnimStatus = '';
                render();
            }
        });
    }

    window.renderChinese = render;
})();
