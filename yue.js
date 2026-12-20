// LexiGram 6000 — Tab Tiếng Quảng Đông (廣東話 / 粵語) — Phồn thể + Jyutping + Hán Việt + Luyện nét viết
(function () {
    const LEVEL_META = [
        { id: 'daily', label: 'Giao tiếp HK', desc: 'Khẩu ngữ hằng ngày (口語)' },
        { id: 'basic', label: 'Cơ bản', desc: 'Từ vựng cốt lõi (HSK 1–3)' },
        { id: 'adv', label: 'Nâng cao', desc: 'Mở rộng (HSK 4–5)' }
    ];

    const STORE_KEY = 'lexigram_yue_progress_v1';
    const state = {
        level: 'daily',
        mode: 'flashcard', // flashcard | quiz | write | search
        filter: 'all',
        cardIdx: 0,
        revealed: false,
        showJyutFront: false,
        quizItem: null,
        quizOptions: [],
        quizPicked: null,
        quizScore: 0,
        quizTotal: 0,
        searchQ: '',
        searchLvl: 'all',
        writeWord: '',
        writeCharIdx: 0,
        showGuide: true,
        brushSize: 12,
        brushColor: '#f8fafc',
        strokes: [],
        drawing: false,
        curStroke: null,
        strokeAnimStatus: ''
    };

    function loadProgress() {
        try { return JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {}; }
        catch (e) { return {}; }
    }
    function saveProgress(p) {
        try { localStorage.setItem(STORE_KEY, JSON.stringify(p)); } catch (e) {}
    }
    let progress = loadProgress();

    function getData() {
        return Array.isArray(window.YUE_DATA) ? window.YUE_DATA : [];
    }
    function esc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;')
            .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }
    function stripDiacritics(s) {
        return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
    }
    function hasVietStyleEnding(jp) {
        return /(?:^|\s)[a-z]+[ptkm][1-6](?:\s|$)/i.test(String(jp || ''));
    }
    function parseItem(row) {
        return {
            trad: row[0] || '',
            jp: row[1] || '',
            vi: row[2] || '',
            en: row[3] || '',
            hv: row[4] || '',
            level: row[5] || 'daily',
            key: (row[0] || '') + '|' + (row[1] || '')
        };
    }
    function speakYue(text, rate) {
        if (!text) return;
        if (window.lexiAudio && typeof window.lexiAudio.speakYue === 'function') {
            window.lexiAudio.speakYue(text, rate || 0.85);
            return;
        }
        if ('speechSynthesis' in window) {
            try {
                window.speechSynthesis.cancel();
                const u = new SpeechSynthesisUtterance(text);
                u.lang = 'zh-HK';
                u.rate = rate || 0.85;
                window.speechSynthesis.speak(u);
            } catch (e) {}
        }
    }
    function getLevelWords(lv) {
        return getData().filter(r => String(r[5]) === String(lv));
    }
    function getFilteredDeck() {
        const list = getLevelWords(state.level);
        if (state.filter === 'mastered') return list.filter(r => progress[parseItem(r).key] === 1);
        if (state.filter === 'due') return list.filter(r => progress[parseItem(r).key] !== 1);
        return list;
    }
    function getLevelStats(lv) {
        const list = getLevelWords(lv);
        let learned = 0;
        for (const r of list) if (progress[parseItem(r).key] === 1) learned++;
        return { total: list.length, learned };
    }
    function markWord(key, known) {
        progress[key] = known ? 1 : 0;
        saveProgress(progress);
        if (known && typeof window.addXP === 'function') {
            try { window.addXP(2); } catch (e) {}
        }
    }
    function pickQuiz() {
        const pool = getLevelWords(state.level);
        if (!pool.length) { state.quizItem = null; state.quizOptions = []; return; }
        const item = pool[Math.floor(Math.random() * pool.length)];
        const opts = [item];
        const used = new Set([parseItem(item).key]);
        let g = 0;
        while (opts.length < 4 && g < 200) {
            g++;
            const c = pool[Math.floor(Math.random() * pool.length)];
            const ck = parseItem(c).key;
            if (!used.has(ck)) { used.add(ck); opts.push(c); }
        }
        opts.sort(() => Math.random() - 0.5);
        state.quizItem = item;
        state.quizOptions = opts;
        state.quizPicked = null;
    }
    function getCjkChars(str) {
        return Array.from(String(str || '')).filter(ch => {
            const c = ch.codePointAt(0);
            return (c >= 0x4E00 && c <= 0x9FFF) || (c >= 0x3400 && c <= 0x4DBF);
        });
    }
    function ensureWriteItem() {
        const data = getData();
        if (state.writeWord) {
            const found = data.find(r => parseItem(r).key === state.writeWord);
            if (found) return parseItem(found);
        }
        const deck = getLevelWords(state.level);
        if (deck.length) {
            const it = parseItem(deck[state.cardIdx % deck.length]);
            state.writeWord = it.key;
            state.writeCharIdx = 0;
            return it;
        }
        return null;
    }

    function render() {
        const root = document.getElementById('yue-root');
        if (!root) return;
        const data = getData();
        if (!data.length) {
            root.innerHTML = `<div class="bg-slate-900 border border-amber-500/40 rounded-2xl p-6 text-center text-amber-200 text-sm">Chưa nạp được <code>yue_data.js</code>. Hãy kiểm tra file nằm cùng thư mục với <code>index.html</code>.</div>`;
            return;
        }
        const totalLearned = Object.values(progress).filter(v => v === 1).length;
        const levelBtns = LEVEL_META.map(lv => {
            const st = getLevelStats(lv.id);
            const active = state.level === lv.id;
            const pct = st.total ? Math.round((st.learned / st.total) * 100) : 0;
            return `
                <button data-yue-lvl="${lv.id}" class="p-3 rounded-xl border text-left transition-all ${active
                    ? 'bg-amber-500/15 border-amber-500/60 text-white'
                    : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'}">
                    <div class="flex items-center justify-between gap-2">
                        <span class="text-xs font-extrabold">${esc(lv.label)}</span>
                        <span class="text-[10px] ${active ? 'text-amber-300' : 'text-slate-400'}">${st.learned}/${st.total}</span>
                    </div>
                    <div class="text-[10px] text-slate-400 mt-0.5">${esc(lv.desc)}</div>
                    <div class="w-full h-1 bg-slate-800 rounded-full mt-2 overflow-hidden">
                        <div class="h-full bg-amber-500" style="width:${pct}%"></div>
                    </div>
                </button>`;
        }).join('');

        const modeBtns = [
            { id: 'flashcard', label: 'Flashcard', icon: 'layers' },
            { id: 'quiz', label: 'Trắc nghiệm', icon: 'help-circle' },
            { id: 'write', label: 'Luyện nét viết', icon: 'pen-tool' },
            { id: 'search', label: 'Tra từ', icon: 'search' }
        ].map(m => `
            <button data-yue-mode="${m.id}" class="px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors ${state.mode === m.id
                ? 'bg-amber-600 text-white shadow-md shadow-amber-600/20'
                : 'bg-slate-900 border border-slate-800 text-slate-300 hover:bg-slate-800'}">
                <i data-lucide="${m.icon}" class="w-3.5 h-3.5"></i> ${m.label}
            </button>`).join('');

        let body = '';
        if (state.mode === 'flashcard') body = renderFlashcard();
        else if (state.mode === 'quiz') body = renderQuiz();
        else if (state.mode === 'write') body = renderWrite();
        else body = renderSearch();

        root.innerHTML = `
            <div class="space-y-4">
                <div class="bg-gradient-to-br from-slate-900 via-slate-900 to-amber-950/30 border border-amber-500/25 rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <div class="flex items-center gap-2 flex-wrap">
                            <h2 class="text-lg sm:text-xl font-extrabold text-white">Tiếng Quảng Đông — 廣東話 (粵語)</h2>
                            <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">${data.length.toLocaleString('vi-VN')} từ</span>
                            <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">Phồn thể • Jyutping • Hán Việt</span>
                        </div>
                        <p class="text-xs text-slate-400 mt-1">Tiếng Hồng Kông / Ma Cao / Quảng Đông • Giữ âm cuối <b>-p, -t, -k, -m</b> rất gần với âm Hán Việt (ví dụ: <b>學 hok6</b> ↔ HỌC) • Phát âm <code>zh-HK</code>.</p>
                    </div>
                    <div class="text-right shrink-0">
                        <div class="text-[10px] text-slate-400 uppercase font-semibold">Đã thuộc</div>
                        <div class="text-xl font-extrabold text-amber-400">${totalLearned.toLocaleString('vi-VN')} <span class="text-xs text-slate-500">/ ${data.length.toLocaleString('vi-VN')}</span></div>
                    </div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">${levelBtns}</div>

                <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex flex-wrap items-center gap-2">${modeBtns}</div>
                    ${state.mode === 'flashcard' ? `
                        <div class="flex items-center gap-1.5 bg-slate-900 border border-slate-800 p-1 rounded-xl text-[11px]">
                            <button data-yue-filter="all" class="px-2.5 py-1 rounded-lg font-semibold ${state.filter === 'all' ? 'bg-slate-700 text-white' : 'text-slate-400'}">Tất cả</button>
                            <button data-yue-filter="due" class="px-2.5 py-1 rounded-lg font-semibold ${state.filter === 'due' ? 'bg-amber-600/30 text-amber-300' : 'text-slate-400'}">Chưa thuộc</button>
                            <button data-yue-filter="mastered" class="px-2.5 py-1 rounded-lg font-semibold ${state.filter === 'mastered' ? 'bg-emerald-600/30 text-emerald-300' : 'text-slate-400'}">Đã thuộc</button>
                        </div>` : ''}
                </div>

                ${body}

                <div class="text-[11px] text-slate-500 border-t border-slate-800/80 pt-3 flex flex-wrap items-center justify-between gap-2">
                    <div>Phiên âm Jyutping: <a href="https://github.com/rime/rime-cantonese" target="_blank" rel="noopener" class="text-slate-400 hover:text-amber-300 underline">rime/rime-cantonese</a> (CC BY 4.0) • Phồn thể: OpenCC • Nghĩa Việt: tiếng mẹ đẻ chính.</div>
                    <div>Lưu ý: Số 1–6 trong Jyutping là 6 thanh điệu tiếng Quảng Đông.</div>
                </div>
            </div>
        `;
        bindEvents(root);
        if (state.mode === 'write') initWriteCanvas();
        if (window.lucide && typeof window.lucide.createIcons === 'function') window.lucide.createIcons();
    }

    function renderFlashcard() {
        const deck = getFilteredDeck();
        if (!deck.length) {
            return `<div class="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center space-y-2"><p class="text-white font-bold">Không còn thẻ trong bộ lọc này!</p><button data-yue-filter="all" class="px-4 py-2 rounded-xl bg-amber-600 text-xs font-bold text-white">Xem tất cả</button></div>`;
        }
        if (state.cardIdx >= deck.length) state.cardIdx = 0;
        if (state.cardIdx < 0) state.cardIdx = deck.length - 1;
        const m = parseItem(deck[state.cardIdx]);
        const isKnown = progress[m.key] === 1;
        const vietEnd = hasVietStyleEnding(m.jp);

        return `
            <div class="max-w-2xl mx-auto space-y-4">
                <div class="flex items-center justify-between text-xs text-slate-400">
                    <span>Thẻ <b class="text-white">${state.cardIdx + 1}</b> / ${deck.length} ${isKnown ? '<span class="text-emerald-400 font-bold">• Đã thuộc</span>' : ''}</span>
                    <label class="flex items-center gap-1.5 cursor-pointer select-none">
                        <input type="checkbox" id="yue-toggle-jp" ${state.showJyutFront ? 'checked' : ''} class="accent-amber-500">
                        <span>Hiện Jyutping mặt trước</span>
                    </label>
                </div>

                <div class="bg-slate-900 border ${isKnown ? 'border-emerald-500/40' : 'border-slate-700'} rounded-3xl p-6 sm:p-10 text-center space-y-4 shadow-xl min-h-[290px] flex flex-col items-center justify-center">
                    <button data-yue-speak="${esc(m.trad)}" class="text-6xl sm:text-7xl font-bold text-white hover:text-amber-300 transition-colors cursor-pointer tracking-wider" title="Bấm để nghe giọng Quảng Đông (zh-HK)">${esc(m.trad)}</button>
                    <div class="flex items-center gap-2 flex-wrap justify-center">
                        <button data-yue-speak="${esc(m.trad)}" class="px-3 py-1 rounded-full bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 flex items-center gap-1"><i data-lucide="volume-2" class="w-3.5 h-3.5 text-amber-400"></i> Nghe Quảng Đông</button>
                        <button data-yue-speak-slow="${esc(m.trad)}" class="px-3 py-1 rounded-full bg-slate-800 hover:bg-slate-700 text-xs text-slate-300">Chậm 0.6x</button>
                        <button data-yue-write-key="${esc(m.key)}" class="px-3 py-1 rounded-full bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-xs text-amber-300 font-semibold flex items-center gap-1"><i data-lucide="pen-tool" class="w-3.5 h-3.5"></i> Luyện viết</button>
                    </div>
                    ${(state.showJyutFront || state.revealed) ? `
                        <div class="space-y-1">
                            <div class="text-xl font-bold text-amber-300 tracking-wide">
                                <span class="text-xs font-semibold text-slate-400 mr-1.5 align-middle">Jyutping:</span>${esc(m.jp)}
                                ${vietEnd ? '<span class="ml-1.5 text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 align-middle">âm cuối -p/-t/-k/-m</span>' : ''}
                            </div>
                            ${/^(?:m|ng)[1-6]/i.test(m.jp) ? `<div class="text-[11px] text-slate-400">💡 <b>m4 / ng</b> là phụ âm mũi đứng riêng (đọc gần "ừm / ngờm"), số <b>1–6</b> là 6 thanh điệu tiếng Quảng Đông — không phải lỗi chữ.</div>` : `<div class="text-[11px] text-slate-500">(Số 1–6 là ký hiệu 6 thanh điệu chuẩn Jyutping của tiếng Quảng Đông)</div>`}
                        </div>` : ''}
                    ${state.revealed ? `
                        <div class="w-full border-t border-slate-800 pt-4 space-y-2 text-center">
                            ${m.hv ? `<div class="inline-flex items-center px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-extrabold">Hán Việt: ${esc(m.hv)}</div>` : ''}
                            <div class="text-lg sm:text-xl font-bold text-emerald-300">${esc(m.vi)}</div>
                            ${m.en ? `<div class="text-xs sm:text-sm text-slate-400 italic">${esc(m.en)}</div>` : ''}
                            <div class="flex flex-wrap items-center justify-center gap-2 pt-1 text-[11px] text-slate-400">
                                ${m.vi ? `<button data-yue-speak-vi="${esc(m.vi.split(';')[0])}" class="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300">🔊 Nghe nghĩa Việt</button>` : ''}
                                <span>Đối chiếu:</span>
                                <a href="https://forvo.com/word/${encodeURIComponent(m.trad)}/#yue" target="_blank" rel="noopener" class="text-amber-300 hover:underline">Forvo</a>
                                <span>•</span>
                                <a href="https://words.hk/zidin/${encodeURIComponent(m.trad)}" target="_blank" rel="noopener" class="text-sky-300 hover:underline">Words.hk</a>
                            </div>
                        </div>` : `
                        <button id="yue-reveal-btn" class="mt-2 px-6 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-sm font-bold text-white">Hiện Jyutping, Nghĩa &amp; Hán Việt</button>`}
                </div>

                <div class="grid grid-cols-4 gap-2">
                    <button id="yue-prev-btn" class="py-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-300">← Trước</button>
                    <button id="yue-miss-btn" class="py-3 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/40 text-xs font-bold text-rose-300">Chưa nhớ</button>
                    <button id="yue-know-btn" class="py-3 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-xs font-bold text-emerald-300">Đã nhớ ✓</button>
                    <button id="yue-next-btn" class="py-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-300">Tiếp →</button>
                </div>
            </div>`;
    }

    function renderQuiz() {
        if (!state.quizItem) pickQuiz();
        if (!state.quizItem) return `<div class="bg-slate-900 border border-slate-800 rounded-2xl p-6 text-center text-slate-400">Chưa có dữ liệu.</div>`;
        const m = parseItem(state.quizItem);
        const answered = state.quizPicked !== null;
        const pct = state.quizTotal ? Math.round((state.quizScore / state.quizTotal) * 100) : 0;

        const opts = state.quizOptions.map(r => {
            const om = parseItem(r);
            const ok = om.key === m.key;
            const picked = state.quizPicked === om.key;
            let cls = 'bg-slate-950 border-slate-700 hover:border-amber-500/60 text-slate-100';
            if (answered) {
                if (ok) cls = 'bg-emerald-600/20 border-emerald-500 text-emerald-200';
                else if (picked) cls = 'bg-rose-600/20 border-rose-500 text-rose-200';
                else cls = 'bg-slate-950/60 border-slate-800 text-slate-500';
            }
            return `
                <button data-yue-pick="${esc(om.key)}" ${answered ? 'disabled' : ''} class="p-3.5 rounded-xl border text-left transition-all ${cls}">
                    <div class="text-sm font-bold">${esc(om.vi || om.en)}</div>
                    ${answered ? `<div class="text-[11px] opacity-80 mt-0.5">${esc(om.trad)} (${esc(om.jp)})${om.hv ? ' • ' + esc(om.hv) : ''}</div>` : ''}
                </button>`;
        }).join('');

        return `
            <div class="max-w-2xl mx-auto bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-7 space-y-5">
                <div class="flex items-center justify-between text-xs text-slate-400">
                    <span>Trắc nghiệm Quảng Đông</span>
                    <span class="font-bold text-emerald-400">Điểm: ${state.quizScore}/${state.quizTotal} (${pct}%)</span>
                </div>
                <div class="text-center py-3 space-y-2">
                    <button data-yue-speak="${esc(m.trad)}" class="text-6xl font-bold text-white hover:text-amber-300 cursor-pointer">${esc(m.trad)}</button>
                    <div class="text-xs text-slate-400">Bấm chữ Hán phồn thể để nghe giọng Quảng Đông</div>
                    ${answered ? `<div class="text-lg font-bold text-amber-300">${esc(m.jp)}${m.hv ? ` <span class="text-xs px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 ml-1">${esc(m.hv)}</span>` : ''}</div>` : ''}
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">${opts}</div>
                ${answered ? `<div class="flex justify-end"><button id="yue-quiz-next" class="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-xs font-bold text-white">Câu tiếp theo →</button></div>` : ''}
            </div>`;
    }

    function renderWrite() {
        const m = ensureWriteItem();
        if (!m) return `<div class="bg-slate-900 border border-slate-800 rounded-2xl p-6 text-center text-slate-400">Chưa có từ để luyện viết.</div>`;
        const chars = getCjkChars(m.trad);
        if (state.writeCharIdx >= chars.length) state.writeCharIdx = 0;
        const activeChar = chars[state.writeCharIdx] || m.trad[0] || '';
        const charBtns = chars.map((ch, idx) => `
            <button data-yue-char-idx="${idx}" class="w-12 h-12 rounded-xl border text-2xl font-bold ${idx === state.writeCharIdx ? 'bg-amber-500/20 border-amber-500 text-white' : 'bg-slate-950 border-slate-700 text-slate-400 hover:text-white'}">${esc(ch)}</button>`).join('');

        return `
            <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div class="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-3xl p-5 flex flex-col items-center space-y-4">
                    <div class="w-full flex items-center justify-between gap-2 flex-wrap">
                        <div class="flex items-center gap-2"><span class="text-xs font-bold text-slate-300">Chữ phồn thể:</span><div class="flex gap-1.5">${charBtns}</div></div>
                        <button data-yue-speak="${esc(m.trad)}" class="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1.5"><i data-lucide="volume-2" class="w-3.5 h-3.5 text-amber-400"></i> Nghe</button>
                    </div>
                    <div class="relative w-full max-w-[360px] aspect-square rounded-2xl overflow-hidden border-2 border-amber-500/40 bg-slate-950 select-none touch-none">
                        <canvas id="yue-write-canvas" width="420" height="420" class="w-full h-full cursor-crosshair block"></canvas>
                        <div id="yue-stroke-anim-box" class="hidden absolute inset-0 bg-slate-950/95 flex flex-col items-center justify-center p-2"></div>
                    </div>
                    ${state.strokeAnimStatus ? `<div class="text-[11px] text-amber-300 text-center">${esc(state.strokeAnimStatus)}</div>` : ''}
                    <div class="flex flex-wrap items-center justify-center gap-2">
                        <button id="yue-write-guide" class="px-3 py-2 rounded-xl text-xs font-bold border ${state.showGuide ? 'bg-amber-500/20 border-amber-500/50 text-amber-200' : 'bg-slate-800 border-slate-700 text-slate-300'}">${state.showGuide ? 'Ẩn chữ mẫu' : 'Hiện chữ mẫu'}</button>
                        <button id="yue-write-undo" class="px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200">Hoàn tác</button>
                        <button id="yue-write-clear" class="px-3 py-2 rounded-xl bg-rose-600/20 border border-rose-500/40 text-xs font-bold text-rose-300">Xóa</button>
                        <button id="yue-write-anim" class="px-3 py-2 rounded-xl bg-indigo-600/20 border border-indigo-500/40 text-xs font-bold text-indigo-300">Xem nét mẫu</button>
                    </div>
                </div>
                <div class="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-3xl p-5 flex flex-col justify-between space-y-4">
                    <div class="space-y-3">
                        <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">Đang tập: ${esc(activeChar)}</span>
                        <div class="text-4xl font-bold text-white tracking-wider">${esc(m.trad)}</div>
                        <div class="text-lg font-bold text-amber-300">${esc(m.jp)}</div>
                        ${m.hv ? `<div class="inline-block px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-extrabold">Hán Việt: ${esc(m.hv)}</div>` : ''}
                        <div class="text-base font-bold text-emerald-300">${esc(m.vi)}</div>
                        <div class="text-xs text-slate-400 italic">${esc(m.en)}</div>
                    </div>
                    <div class="space-y-2">
                        <button id="yue-write-mark" class="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white">Đánh dấu đã nhớ ✓</button>
                        <div class="grid grid-cols-2 gap-2">
                            <button id="yue-write-prev" class="py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200">← Từ trước</button>
                            <button id="yue-write-next" class="py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200">Từ tiếp →</button>
                        </div>
                    </div>
                </div>
            </div>`;
    }

    function renderSearch() {
        const data = getData();
        const q = (state.searchQ || '').trim();
        const qn = stripDiacritics(q);
        const matches = [];
        for (const r of data) {
            if (state.searchLvl !== 'all' && r[5] !== state.searchLvl) continue;
            const m = parseItem(r);
            if (!q) { matches.push(m); if (matches.length >= 60) break; continue; }
            const hay = `${m.trad} ${m.jp} ${stripDiacritics(m.jp)} ${m.hv} ${stripDiacritics(m.hv)} ${m.vi} ${stripDiacritics(m.vi)} ${m.en.toLowerCase()}`;
            if (hay.includes(q.toLowerCase()) || hay.includes(qn)) {
                matches.push(m);
                if (matches.length >= 80) break;
            }
        }
        const rows = matches.map(m => `
            <div class="bg-slate-950/70 border border-slate-800 rounded-2xl p-3 flex items-center justify-between gap-3">
                <div class="flex items-center gap-3 min-w-0">
                    <button data-yue-speak="${esc(m.trad)}" class="text-2xl font-bold text-white hover:text-amber-300 shrink-0 min-w-[60px] text-left">${esc(m.trad)}</button>
                    <div class="min-w-0">
                        <div class="flex items-center gap-1.5 flex-wrap">
                            <span class="text-xs font-bold text-amber-300">${esc(m.jp)}</span>
                            ${m.hv ? `<span class="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 font-bold">${esc(m.hv)}</span>` : ''}
                        </div>
                        <div class="text-xs text-emerald-300 font-semibold truncate">${esc(m.vi)}</div>
                        <div class="text-[11px] text-slate-500 truncate">${esc(m.en)}</div>
                    </div>
                </div>
                <button data-yue-write-key="${esc(m.key)}" class="px-2.5 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-[11px] font-bold text-amber-300 shrink-0">Viết</button>
            </div>`).join('');
        return `
            <div class="bg-slate-900 border border-slate-800 rounded-3xl p-4 sm:p-5 space-y-4">
                <div class="flex flex-col sm:flex-row gap-2">
                    <input id="yue-search-input" type="text" value="${esc(state.searchQ)}" placeholder="Tìm theo chữ phồn thể, Jyutping, Hán Việt, nghĩa Việt hoặc Anh..." class="flex-1 bg-slate-950 border border-slate-700 focus:border-amber-500 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none">
                    <select id="yue-search-lvl" class="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white">
                        <option value="all" ${state.searchLvl === 'all' ? 'selected' : ''}>Tất cả</option>
                        ${LEVEL_META.map(lv => `<option value="${lv.id}" ${state.searchLvl === lv.id ? 'selected' : ''}>${lv.label}</option>`).join('')}
                    </select>
                </div>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-[560px] overflow-y-auto pr-1">${rows || '<div class="text-slate-500 text-sm p-4">Không tìm thấy từ phù hợp.</div>'}</div>
            </div>`;
    }

    function drawWriteCanvas() {
        const canvas = document.getElementById('yue-write-canvas');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const W = canvas.width, H = canvas.height;
        ctx.fillStyle = '#090f1d';
        ctx.fillRect(0, 0, W, H);
        ctx.save();
        ctx.strokeStyle = 'rgba(245,158,11,0.28)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(0, H/2); ctx.lineTo(W, H/2);
        ctx.moveTo(W/2, 0); ctx.lineTo(W/2, H);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(245,158,11,0.14)';
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(W, H);
        ctx.moveTo(W, 0); ctx.lineTo(0, H);
        ctx.stroke();
        ctx.restore();
        const m = ensureWriteItem();
        if (state.showGuide && m) {
            const ch = getCjkChars(m.trad)[state.writeCharIdx] || m.trad[0] || '';
            if (ch) {
                ctx.save();
                ctx.fillStyle = 'rgba(251,191,36,0.22)';
                ctx.font = `400 ${Math.round(W * 0.74)}px "DFKai-SB", "BiauKai", "MingLiU", "PMingLiU", "Noto Serif TC", "Microsoft JhengHei", serif`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(ch, W/2, H/2 + W*0.03);
                ctx.restore();
            }
        }
        ctx.save();
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        for (const st of state.strokes) {
            if (!st.pts.length) continue;
            ctx.strokeStyle = st.color; ctx.lineWidth = st.size;
            ctx.beginPath(); ctx.moveTo(st.pts[0].x, st.pts[0].y);
            for (let i = 1; i < st.pts.length; i++) ctx.lineTo(st.pts[i].x, st.pts[i].y);
            ctx.stroke();
        }
        ctx.restore();
    }

    function initWriteCanvas() {
        const canvas = document.getElementById('yue-write-canvas');
        if (!canvas) return;
        drawWriteCanvas();
        const getPos = e => {
            const r = canvas.getBoundingClientRect();
            const t = e.touches && e.touches[0] ? e.touches[0] : (e.changedTouches && e.changedTouches[0] ? e.changedTouches[0] : null);
            return { x: ((t ? t.clientX : e.clientX) - r.left) * (canvas.width / r.width), y: ((t ? t.clientY : e.clientY) - r.top) * (canvas.height / r.height) };
        };
        const down = e => { e.preventDefault(); state.drawing = true; const st = { pts: [getPos(e)], color: state.brushColor, size: state.brushSize }; state.strokes.push(st); state.curStroke = st; drawWriteCanvas(); };
        const move = e => { if (!state.drawing || !state.curStroke) return; e.preventDefault(); state.curStroke.pts.push(getPos(e)); drawWriteCanvas(); };
        const up = () => { state.drawing = false; state.curStroke = null; };
        canvas.addEventListener('mousedown', down);
        canvas.addEventListener('mousemove', move);
        window.addEventListener('mouseup', up);
        canvas.addEventListener('touchstart', down, { passive: false });
        canvas.addEventListener('touchmove', move, { passive: false });
        canvas.addEventListener('touchend', up);
    }

    function showStrokeAnim() {
        const m = ensureWriteItem();
        const box = document.getElementById('yue-stroke-anim-box');
        if (!m || !box) return;
        const ch = getCjkChars(m.trad)[state.writeCharIdx] || '';
        if (!ch) return;
        box.classList.remove('hidden');
        box.innerHTML = `<div class="text-xs text-slate-300">Đang tải thứ tự nét cho <b class="text-white text-lg">${esc(ch)}</b>...</div>`;
        fetch(`https://cdn.jsdelivr.net/npm/hanzi-writer-data@latest/${encodeURIComponent(ch)}.json`)
            .then(r => { if (!r.ok) throw new Error('404'); return r.json(); })
            .then(data => {
                box.innerHTML = `
                    <div class="flex flex-col items-center">
                        <svg viewBox="0 0 1024 1024" class="w-64 h-64">
                            <g transform="scale(1,-1) translate(0,-900)">
                                ${data.strokes.map(d => `<path d="${d}" fill="rgba(255,255,255,0.12)" />`).join('')}
                                ${data.strokes.map((d, i) => `<path id="yue-st-${i}" d="${d}" fill="#fbbf24" opacity="0" style="transition:opacity 0.25s" />`).join('')}
                            </g>
                        </svg>
                        <div class="flex gap-2 mt-1">
                            <span id="yue-st-lbl" class="text-[11px] text-amber-300 font-bold">Tổng ${data.strokes.length} nét</span>
                            <button id="yue-st-close" class="px-2.5 py-1 rounded-lg bg-amber-600/30 text-[11px] text-amber-200 font-semibold">Đóng &amp; Viết</button>
                        </div>
                    </div>`;
                let i = 0;
                const timer = setInterval(() => {
                    if (i >= data.strokes.length) { clearInterval(timer); return; }
                    const el = document.getElementById('yue-st-' + i);
                    if (el) el.setAttribute('opacity', '1');
                    const lbl = document.getElementById('yue-st-lbl');
                    if (lbl) lbl.textContent = `Nét ${i+1} / ${data.strokes.length}`;
                    i++;
                }, 520);
                const c = document.getElementById('yue-st-close');
                if (c) c.onclick = () => { clearInterval(timer); box.classList.add('hidden'); };
            })
            .catch(() => {
                box.classList.add('hidden');
                state.strokeAnimStatus = 'Chưa có dữ liệu nét online cho ký tự này. Bạn vẫn đồ theo chữ mẫu mờ offline bình thường!';
                render();
            });
    }

    function bindEvents(root) {
        root.querySelectorAll('[data-yue-lvl]').forEach(b => b.addEventListener('click', () => {
            state.level = b.dataset.yueLvl; state.cardIdx = 0; state.revealed = false; state.quizItem = null; state.writeWord = ''; state.strokes = []; render();
        }));
        root.querySelectorAll('[data-yue-mode]').forEach(b => b.addEventListener('click', () => {
            state.mode = b.dataset.yueMode; state.strokeAnimStatus = ''; if (state.mode === 'quiz' && !state.quizItem) pickQuiz(); render();
        }));
        root.querySelectorAll('[data-yue-filter]').forEach(b => b.addEventListener('click', () => {
            state.filter = b.dataset.yueFilter; state.cardIdx = 0; state.revealed = false; render();
        }));
        root.querySelectorAll('[data-yue-speak]').forEach(b => b.addEventListener('click', () => speakYue(b.dataset.yueSpeak, 0.85)));
        root.querySelectorAll('[data-yue-speak-slow]').forEach(b => b.addEventListener('click', () => speakYue(b.dataset.yueSpeakSlow, 0.55)));
        root.querySelectorAll('[data-yue-speak-vi]').forEach(b => b.addEventListener('click', () => { if (window.lexiAudio) window.lexiAudio.speakVi(b.dataset.yueSpeakVi, 1.0); }));
        root.querySelectorAll('[data-yue-write-key]').forEach(b => b.addEventListener('click', () => {
            state.writeWord = b.dataset.yueWriteKey; state.writeCharIdx = 0; state.strokes = []; state.mode = 'write'; render();
        }));
        const jp = root.querySelector('#yue-toggle-jp');
        if (jp) jp.addEventListener('change', () => { state.showJyutFront = jp.checked; render(); });
        const rev = root.querySelector('#yue-reveal-btn');
        if (rev) rev.addEventListener('click', () => { state.revealed = true; render(); });
        const pv = root.querySelector('#yue-prev-btn');
        if (pv) pv.addEventListener('click', () => { state.cardIdx--; state.revealed = false; render(); });
        const nx = root.querySelector('#yue-next-btn');
        if (nx) nx.addEventListener('click', () => { state.cardIdx++; state.revealed = false; render(); });
        const ms = root.querySelector('#yue-miss-btn');
        if (ms) ms.addEventListener('click', () => { const d = getFilteredDeck(); if (d[state.cardIdx]) markWord(parseItem(d[state.cardIdx]).key, false); state.cardIdx++; state.revealed = false; render(); });
        const kn = root.querySelector('#yue-know-btn');
        if (kn) kn.addEventListener('click', () => { const d = getFilteredDeck(); if (d[state.cardIdx]) markWord(parseItem(d[state.cardIdx]).key, true); state.cardIdx++; state.revealed = false; render(); });
        root.querySelectorAll('[data-yue-pick]').forEach(b => b.addEventListener('click', () => {
            if (state.quizPicked !== null || !state.quizItem) return;
            state.quizPicked = b.dataset.yuePick; state.quizTotal++;
            if (state.quizPicked === parseItem(state.quizItem).key) { state.quizScore++; markWord(parseItem(state.quizItem).key, true); }
            render();
        }));
        const qn = root.querySelector('#yue-quiz-next');
        if (qn) qn.addEventListener('click', () => { pickQuiz(); render(); });
        const si = root.querySelector('#yue-search-input');
        if (si) {
            let t = null;
            si.addEventListener('input', () => {
                state.searchQ = si.value; clearTimeout(t);
                t = setTimeout(() => { const p = si.selectionStart || si.value.length; render(); const ni = document.getElementById('yue-search-input'); if (ni) { ni.focus(); try { ni.setSelectionRange(p, p); } catch (e) {} } }, 160);
            });
        }
        const sl = root.querySelector('#yue-search-lvl');
        if (sl) sl.addEventListener('change', () => { state.searchLvl = sl.value; render(); });
        root.querySelectorAll('[data-yue-char-idx]').forEach(b => b.addEventListener('click', () => { state.writeCharIdx = Number(b.dataset.yueCharIdx) || 0; state.strokes = []; render(); }));
        const g = root.querySelector('#yue-write-guide'); if (g) g.addEventListener('click', () => { state.showGuide = !state.showGuide; render(); });
        const u = root.querySelector('#yue-write-undo'); if (u) u.addEventListener('click', () => { state.strokes.pop(); drawWriteCanvas(); });
        const c = root.querySelector('#yue-write-clear'); if (c) c.addEventListener('click', () => { state.strokes = []; drawWriteCanvas(); });
        const a = root.querySelector('#yue-write-anim'); if (a) a.addEventListener('click', showStrokeAnim);
        const stepWrite = (delta, mark) => {
            const d = getLevelWords(state.level);
            if (!d.length) return;
            if (mark) markWord(state.writeWord, true);
            const idx = Math.max(0, d.findIndex(r => parseItem(r).key === state.writeWord));
            state.writeWord = parseItem(d[(idx + delta + d.length) % d.length]).key;
            state.writeCharIdx = 0; state.strokes = []; state.strokeAnimStatus = ''; render();
        };
        const wm = root.querySelector('#yue-write-mark'); if (wm) wm.addEventListener('click', () => stepWrite(1, true));
        const wp = root.querySelector('#yue-write-prev'); if (wp) wp.addEventListener('click', () => stepWrite(-1, false));
        const wn = root.querySelector('#yue-write-next'); if (wn) wn.addEventListener('click', () => stepWrite(1, false));
    }

    window.renderCantonese = render;
})();
