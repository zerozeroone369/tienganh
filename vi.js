// LexiGram 6000 — Tab Tiếng Việt (Từ điển 78.341 mục + Ca dao – Tục ngữ + Âm/Thanh điệu + Ngữ pháp/Xưng hô + Luyện tập & SRS)
(function () {
    const SRS_KEY = 'lexigram_vi_srs_v1';
    const AUD_KEY = 'lexigram_vi_audience_v1';

    const AUDIENCES = [
        { id: 'adult', label: 'Người Việt nâng cao', desc: 'Sắc thái từ, Hán–Việt, sửa lỗi câu & dấu câu' },
        { id: 'student', label: 'Học sinh tiểu học/THCS', desc: 'Chính tả, từ láy, từ loại, ca dao tục ngữ' },
        { id: 'foreign', label: 'Người nước ngoài học TV', desc: '6 thanh điệu, đại từ xưng hô, mẫu câu SVO' }
    ];

    const TAG_LABELS = {
        all: 'Tất cả (78k)',
        DEF: 'Có nghĩa (31k)',
        TN: 'Thành ngữ / Tục ngữ',
        ĐP: 'Địa phương (Bắc/Trung/Nam)',
        SL: 'Tiếng lóng',
        M: 'Từ mượn (Anh/Pháp)',
        CN: 'Chuyên ngành',
        L: 'Từ láy (8.7k)'
    };

    const TONES = [
        { name: 'Thanh ngang', mark: 'không dấu', ex: 'ma', desc: 'Đọc đều, phẳng, độ cao trung bình.' },
        { name: 'Thanh huyền', mark: '`', ex: 'mà', desc: 'Hạ giọng thấp dần, thả lỏng cổ họng.' },
        { name: 'Thanh sắc', mark: '´', ex: 'má', desc: 'Lên cao dần, dứt khoát.' },
        { name: 'Thanh hỏi', mark: '̉', ex: 'mả', desc: 'Hạ thấp rồi hơi nhích lên (giọng Bắc/Nam khác nhẹ).' },
        { name: 'Thanh ngã', mark: '˜', ex: 'mã', desc: 'Miền Bắc: gãy giữa chừng rồi bật lên; Miền Nam thường gần thanh hỏi.' },
        { name: 'Thanh nặng', mark: '.', ex: 'mạ', desc: 'Hạ thấp nhanh và ngắt gọn (âm tắc thanh hầu).' }
    ];

    const CONFUSING_PAIRS = [
        { pair: 'l / n', ex: 'lúa non — núa lon / làm — nằm', tip: 'l: đầu lưỡi chạm nướu hơi thoát hai bên. n: âm đi qua mũi (bịt mũi lại sẽ không đọc được n).' },
        { pair: 'ch / tr', ex: 'châu — trâu / che — tre / chung — trung', tip: 'tr: cong nhẹ đầu lưỡi lên vòm cứng. ch: mặt lưỡi áp gần vòm trước, âm mềm hơn.' },
        { pair: 's / x', ex: 'sao — xao / sẻ — xẻ / sông — xông', tip: 's: uốn nhẹ đầu lưỡi, hơi dày. x: lưỡi phẳng, xì hơi nhẹ.' },
        { pair: 'd / gi / r', ex: 'da — gia — ra / dầu — giàu — rầu', tip: 'Giọng Bắc hay nhập d/gi/r thành /z/; giọng Nam r đọc rung nhẹ, d/gi gần âm /j/.' }
    ];

    const PRONOUNS = [
        { ctx: 'Giao tiếp gia đình / thân mật', pair: 'ông/bà — cháu, bố/mẹ — con, anh/chị — em', note: 'Luôn xác định vai vế tuổi tác trước khi xưng hô.' },
        { ctx: 'Công sở / lịch sự', pair: 'tôi — anh/chị, em — anh/chị (lớn tuổi hơn), chúng tôi — quý vị', note: 'Tránh dùng "mày/tao" hoặc "bạn" với cấp trên, khách hàng.' },
        { ctx: 'Bạn bè cùng trang lứa', pair: 'mình — bạn / cậu — tớ / tao — mày (rất thân)', note: 'Tùy mức độ thân thiết và vùng miền (Nam hay dùng tui/bà/ông).' },
        { ctx: 'Nhắn tin / dịch vụ', pair: 'em/shop — anh/chị, em — cô/chú/bác', note: 'Gọi đúng xưng hô giúp câu nói tự nhiên và lịch sự.' }
    ];

    const CONNECTORS = [
        { word: 'Tuy nhiên / Nhưng', use: 'Tương phản, đối lập ý', ex: 'Trời mưa to; tuy nhiên, cả đội vẫn hoàn thành đúng hẹn.' },
        { word: 'Mặc dù … nhưng …', use: 'Nhượng bộ (không bỏ "nhưng" tùy tiện trong văn chuẩn)', ex: 'Mặc dù bài khó, em ấy vẫn làm rất cẩn thận.' },
        { word: 'Bởi vì … cho nên …', use: 'Nguyên nhân – kết quả', ex: 'Bởi vì ôn tập mỗi ngày, bạn ấy nhớ từ rất lâu.' },
        { word: 'Hơn nữa / Bên cạnh đó', use: 'Bổ sung ý cùng chiều', ex: 'Ứng dụng dễ dùng; hơn nữa, dữ liệu chạy hoàn toàn offline.' }
    ];

    const SYNONYM_NOTES = [
        { pair: 'bảo vệ / giữ gìn', diff: '"Bảo vệ" thường nhấn mạnh ngăn chặn tác hại từ bên ngoài; "giữ gìn" nhấn mạnh chăm chút, duy trì lâu dài (giữ gìn sức khỏe, giữ gìn truyền thống).' },
        { pair: 'hi sinh / chết', diff: '"Hi sinh" mang sắc thái trang trọng, cao cả (vì người khác, lý tưởng); "chết" là từ trung tính/đời thường.' },
        { pair: 'phụ nữ / đàn bà', diff: '"Phụ nữ" (Hán–Việt) trang trọng, lịch sự hơn trong văn viết và truyền thông.' },
        { pair: 'cố gắng / nỗ lực', diff: '"Nỗ lực" (Hán–Việt) thường dùng trong bối cảnh học thuật, công việc, nhấn mạnh cường độ lớn.' }
    ];

    const PRACTICE_QS = [
        {
            type: 'fill',
            aud: 'adult',
            prompt: 'Chọn từ đúng sắc thái trang trọng cho bản tin thời sự: "Lực lượng cứu hộ đã ____ suốt đêm để hỗ trợ người dân."',
            options: ['nỗ lực', 'ráng hết sức', 'cố mạng', 'cày'],
            ans: 0,
            explain: '"Nỗ lực" là từ Hán–Việt có sắc thái trang trọng, phù hợp văn bản báo chí/hành chính.'
        },
        {
            type: 'error',
            aud: 'adult',
            prompt: 'Câu nào mắc lỗi THIẾU CHỦ NGỮ (cần sửa)?',
            options: [
                'Qua câu chuyện này giúp em hiểu thêm về lòng biết ơn.',
                'Câu chuyện này giúp em hiểu thêm về lòng biết ơn.',
                'Em hiểu thêm về lòng biết ơn qua câu chuyện này.',
                'Nhờ câu chuyện ấy, em hiểu thêm về lòng biết ơn.'
            ],
            ans: 0,
            explain: 'Dùng "Qua..." biến cả cụm "Qua câu chuyện này" thành trạng ngữ nên động từ "giúp" bị thiếu chủ ngữ. Bỏ "Qua" hoặc thêm dấu phẩy + chủ ngữ.'
        },
        {
            type: 'error',
            aud: 'student',
            prompt: 'Chọn câu viết ĐÚNG chính tả tiếng Việt:',
            options: [
                'Anh ấy sắp xếp sách vở rất gọn gàng.',
                'Anh ấy sấp sếp sách vở rất gọn gàng.',
                'Anh ấy sắp xếch sách vở rất gọn gàng.',
                'Anh ấy xắp xếp sách vở rất gọn gàng.'
            ],
            ans: 0,
            explain: 'Đúng chính tả là "sắp xếp" (âm đầu s — x).'
        },
        {
            type: 'fill',
            aud: 'student',
            prompt: 'Từ nào sau đây là TỪ LÁY?',
            options: ['lung linh', 'hoa hồng', 'bàn ghế', 'xe đạp'],
            ans: 0,
            explain: '"Lung linh" là từ láy âm đầu /l/ tạo sắc thái gợi hình; các từ còn lại là từ ghép.'
        },
        {
            type: 'fill',
            aud: 'foreign',
            prompt: 'Khi nói chuyện với khách hàng lớn tuổi hơn, cách xưng hô lịch sự nhất là:',
            options: ['em — anh/chị (hoặc cô/chú/bác)', 'tao — mày', 'mình — ông', 'tớ — cậu'],
            ans: 0,
            explain: 'Trong dịch vụ và giao tiếp lịch sự tiếng Việt, người trẻ hơn nên xưng "em/cháu" và gọi khách theo vai vế tuổi tác.'
        },
        {
            type: 'fill',
            aud: 'foreign',
            prompt: 'Từ "mã" (thanh ngã) và "mả" (thanh hỏi) phân biệt nhau nhờ:',
            options: ['Thanh điệu (6 thanh điệu tiếng Việt)', 'Phụ âm đầu', 'Nguyên âm chính', 'Độ dài từ'],
            ans: 0,
            explain: 'Tiếng Việt là ngôn ngữ thanh điệu; chỉ đổi dấu thanh là đổi hoàn toàn nghĩa của từ (ma, mà, má, mả, mã, mạ).'
        },
        {
            type: 'fill',
            aud: 'adult',
            prompt: 'Điền từ nối phù hợp: "____ dự án có tiến độ gấp, cả nhóm vẫn đảm bảo chất lượng."',
            options: ['Mặc dù', 'Bởi vì', 'Cho nên', 'Do đó'],
            ans: 0,
            explain: 'Hai vế mang quan hệ nhượng bộ — tương phản nên dùng "Mặc dù ... vẫn ...".'
        },
        {
            type: 'error',
            aud: 'student',
            prompt: 'Chọn cách viết đúng nghĩa "miền Nam dùng để gọi quả dứa":',
            options: ['trái thơm', 'trái lê', 'trái chanh', 'trái nhãn'],
            ans: 0,
            explain: 'Miền Bắc gọi là "quả dứa", miền Nam gọi là "trái thơm", miền Tây gọi là "khóm".'
        }
    ];

    function loadJson(key, fallback) {
        try { return JSON.parse(localStorage.getItem(key) || 'null') || fallback; }
        catch (e) { return fallback; }
    }
    function saveJson(key, val) {
        try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
    }

    const state = {
        audience: (() => { try { return localStorage.getItem(AUD_KEY) || 'adult'; } catch (e) { return 'adult'; } })(),
        subTab: 'dict', // dict | cadao | phonetics | syntax | practice | srs
        dictQ: '',
        dictTag: 'all',
        dictLetter: 'Tất cả',
        dictPage: 1,
        cadaoQ: '',
        cadaoCat: 'all',
        hvQ: '',
        hvLetter: 'A',
        hvPage: 1,
        practiceIdx: 0,
        practicePicked: null,
        practiceScore: 0,
        practiceTotal: 0,
        srsIdx: 0,
        srsReveal: false,
        srsItems: loadJson(SRS_KEY, [])
    };

    function esc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;')
            .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }
    function norm(s) {
        return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
    }
    function speakVi(text, rate) {
        // Tab Tiếng Việt không còn chức năng đọc giọng theo yêu cầu.
        return;
    }
    function addToSrs(word, meaning, example, tag) {
        if (!word) return;
        if (state.srsItems.some(x => x.word === word)) {
            if (typeof showToast === 'function') showToast(`"${word}" đã có trong hộp SRS Tiếng Việt.`, 'info');
            return;
        }
        state.srsItems.unshift({ word, meaning: meaning || '', example: example || '', tag: tag || '', known: 0 });
        saveJson(SRS_KEY, state.srsItems);
        if (typeof showToast === 'function') showToast(`Đã lưu "${word}" vào SRS Tiếng Việt!`, 'success');
    }

    function getDict() { return Array.isArray(window.VI_DICT) ? window.VI_DICT : []; }
    function getCadao() { return Array.isArray(window.VI_CADAO) ? window.VI_CADAO : []; }

    function rowMeta(r) {
        if (!Array.isArray(r)) return { word: String(r), pos: '', def: '', ex: '', tag: 'W' };
        return {
            word: r[0] || '',
            pos: r[1] || '',
            def: r[2] || '',
            ex: r[3] || '',
            tag: r[4] || (r[2] ? 'D' : 'W')
        };
    }

    function render() {
        const root = document.getElementById('vi-root');
        if (!root) return;
        const dict = getDict();
        const cadao = getCadao();

        const audBtns = AUDIENCES.map(a => `
            <button data-vi-aud="${a.id}" class="px-3 py-2 rounded-xl border text-left transition-all ${state.audience === a.id
                ? 'bg-emerald-500/15 border-emerald-500/60 text-white'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-600'}">
                <div class="text-xs font-bold">${esc(a.label)}</div>
                <div class="text-[10px] opacity-80">${esc(a.desc)}</div>
            </button>`).join('');

        const tabs = [
            { id: 'dict', label: `Từ điển (${(dict.length / 1000).toFixed(1)}k)`, icon: 'book-open' },
            { id: 'hanviet', label: 'Hán Việt (11k)', icon: 'languages' },
            { id: 'cadao', label: `Ca dao (${cadao.length})`, icon: 'scroll-text' },
            { id: 'phonetics', label: 'Âm – 6 Thanh điệu', icon: 'audio-lines' },
            { id: 'syntax', label: 'Ngữ pháp & Xưng hô', icon: 'messages-square' },
            { id: 'practice', label: 'Luyện tập chủ động', icon: 'sparkles' },
            { id: 'srs', label: `Ôn tập SRS (${state.srsItems.length})`, icon: 'layers' }
        ].map(t => `
            <button data-vi-tab="${t.id}" class="px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap transition-colors ${state.subTab === t.id
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
                : 'bg-slate-900 border border-slate-800 text-slate-300 hover:bg-slate-800'}">
                <i data-lucide="${t.icon}" class="w-3.5 h-3.5"></i> ${t.label}
            </button>`).join('');

        let body = '';
        if (state.subTab === 'dict') body = renderDict(dict);
        else if (state.subTab === 'hanviet') body = renderHanViet();
        else if (state.subTab === 'cadao') body = renderCadao(cadao);
        else if (state.subTab === 'phonetics') body = renderPhonetics();
        else if (state.subTab === 'syntax') body = renderSyntax();
        else if (state.subTab === 'practice') body = renderPractice();
        else body = renderSrs();

        root.innerHTML = `
            <div class="space-y-4">
                <div class="bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950/30 border border-emerald-500/25 rounded-3xl p-5 space-y-3">
                    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                            <div class="flex items-center gap-2 flex-wrap">
                                <h2 class="text-lg sm:text-xl font-extrabold text-white">Tiếng Việt — Từ điển, Ngữ pháp &amp; Ca dao</h2>
                                <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">${dict.length.toLocaleString('vi-VN')} mục từ</span>
                                <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">${cadao.length} câu ca dao</span>
                            </div>
                            <p class="text-xs text-slate-400 mt-1">Gồm vntk/dictionary (31k+ từ có giải nghĩa &amp; ví dụ), undertheseanlp/dictionary (Hồ Ngọc Đức, tudientv, Wiktionary), Viet74K và mục chọn lọc từ láy, địa phương, tiếng lóng, từ mượn, chuyên ngành.</p>
                        </div>
                        <div class="text-[11px] text-slate-400">Chế độ đọc giọng tiếng Việt đã được tắt theo yêu cầu.</div>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">${audBtns}</div>
                </div>

                <div class="flex items-center gap-2 overflow-x-auto pb-1">${tabs}</div>

                ${body}
            </div>
        `;
        bindEvents(root);
        if (window.lucide && typeof window.lucide.createIcons === 'function') window.lucide.createIcons();
    }

    const DICT_LETTERS = ['Tất cả', 'A', 'B', 'C', 'D', 'Đ', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z', '#'];

    function dictFirstLetter(w) {
        const s = String(w || '').trim();
        if (!s) return '#';
        const c0 = s[0].toUpperCase();
        if (c0 === 'Đ') return 'Đ';
        const base = c0.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        return /^[A-Z]$/.test(base) ? base : '#';
    }

    function renderDict(dict) {
        const q = state.dictQ.trim();
        const ql = q.toLowerCase();
        const qn = norm(q);
        const pageSize = 60;

        // Đếm đầy đủ 78.341 mục từ theo từng chữ cái (có xét bộ lọc nhãn hiện tại)
        const letterCounts = {};
        const tagFilteredTotal = [];
        for (let i = 0; i < dict.length; i++) {
            const m = rowMeta(dict[i]);
            if (state.dictTag === 'DEF' && !m.def) continue;
            else if (state.dictTag !== 'all' && state.dictTag !== 'DEF' && m.tag !== state.dictTag) continue;
            const fl = dictFirstLetter(m.word);
            letterCounts[fl] = (letterCounts[fl] || 0) + 1;
            tagFilteredTotal.push({ m, fl });
        }

        const matches = [];
        for (let i = 0; i < tagFilteredTotal.length; i++) {
            const { m, fl } = tagFilteredTotal[i];
            if (!q && state.dictLetter !== 'Tất cả' && fl !== state.dictLetter) continue;
            if (q) {
                const hay = m.word.toLowerCase() + ' ' + (m.def ? m.def.toLowerCase() : '');
                if (!hay.includes(ql) && !norm(m.word).includes(qn)) continue;
            }
            matches.push(m);
        }

        // Luôn sắp xếp theo bảng chữ cái. Dữ liệu nguồn được ghép theo nhiều
        // nguồn nên mặc định "Tất cả" không được phép giữ thứ tự nguồn (dễ
        // khiến trang đầu chỉ toàn thành ngữ/địa phương).
        const letterRank = Object.fromEntries(DICT_LETTERS.map((lt, i) => [lt, i]));
        matches.sort((a, b) => {
            const wa = String(a.word || '').trim();
            const wb = String(b.word || '').trim();
            const la = dictFirstLetter(wa);
            const lb = dictFirstLetter(wb);
            const ra = letterRank[la] == null ? 999 : letterRank[la];
            const rb = letterRank[lb] == null ? 999 : letterRank[lb];
            if (ra !== rb) return ra - rb;
            const ka = norm(wa).replace(/^[^a-z0-9]+/g, '');
            const kb = norm(wb).replace(/^[^a-z0-9]+/g, '');
            const c = ka.localeCompare(kb, 'vi', { sensitivity: 'base', numeric: true });
            return c || wa.localeCompare(wb, 'vi', { sensitivity: 'base', numeric: true });
        });

        const totalPages = Math.max(1, Math.ceil(matches.length / pageSize));
        if (state.dictPage > totalPages) state.dictPage = 1;
        if (state.dictPage < 1) state.dictPage = 1;
        const slice = matches.slice((state.dictPage - 1) * pageSize, state.dictPage * pageSize);

        const letterBarHtml = DICT_LETTERS.map(lt => {
            const cnt = lt === 'Tất cả' ? tagFilteredTotal.length : (letterCounts[lt] || 0);
            const active = !q && state.dictLetter === lt;
            return `
                <button data-vi-dict-letter="${lt}" class="px-2 py-1 rounded-lg border text-[11px] font-bold transition-colors ${active
                    ? 'bg-emerald-500 text-slate-950 border-emerald-400 shadow-sm'
                    : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-emerald-500/50 hover:text-emerald-200'}">
                    ${lt} <span class="text-[9px] opacity-70">(${cnt.toLocaleString('vi-VN')})</span>
                </button>`;
        }).join('');

        const tagColor = { TN: 'amber', ĐP: 'sky', SL: 'rose', M: 'indigo', CN: 'violet', L: 'teal', D: 'emerald', W: 'slate' };
        const rows = slice.map(m => {
            const col = tagColor[m.tag] || 'slate';
            const speakText = m.def ? `${m.word}. ${m.def.slice(0, 110)}` : m.word;
            return `
                <div class="bg-slate-950/75 border border-slate-800 hover:border-slate-600 rounded-2xl p-3.5 space-y-1.5">
                    <div class="flex items-start justify-between gap-2">
                        <div class="min-w-0">
                            <div class="flex items-center gap-1.5 flex-wrap">
                                <button class="text-sm sm:text-base font-bold text-white hover:text-emerald-300 text-left">${esc(m.word)}</button>
                                ${m.pos ? `<span class="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">${esc(m.pos)}</span>` : ''}
                                <span class="text-[10px] px-1.5 py-0.5 rounded bg-${col}-500/15 text-${col}-300 font-semibold">${esc(m.tag)}</span>
                            </div>
                        </div>
                        <div class="flex items-center gap-1 shrink-0">
                            <button data-vi-srs-word="${esc(m.word)}" data-vi-srs-def="${esc(m.def)}" data-vi-srs-ex="${esc(m.ex)}" data-vi-srs-tag="${esc(m.tag)}" class="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[10px] font-bold text-slate-200">+ SRS</button>
                        </div>
                    </div>
                    ${m.def ? `<div class="text-xs text-slate-200 leading-snug">${esc(m.def)}</div>` : `<div class="text-[11px] text-slate-500 italic">(Chưa có giải nghĩa trong bộ dữ liệu hiện tại)</div>`}
                    ${m.ex ? `<div class="text-[11px] text-emerald-300/90 italic">VD: “${esc(m.ex)}”</div>` : ''}
                </div>`;
        }).join('');

        return `
            <div class="bg-slate-900 border border-slate-800 rounded-3xl p-4 sm:p-5 space-y-4">
                <div class="flex flex-col sm:flex-row gap-2">
                    <div class="relative flex-1">
                        <i data-lucide="search" class="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"></i>
                        <input id="vi-dict-search" type="text" value="${esc(state.dictQ)}" placeholder="Tìm trong toàn bộ ${dict.length.toLocaleString('vi-VN')} từ tiếng Việt (có/không dấu)..." class="w-full bg-slate-950 border border-slate-700 focus:border-emerald-500 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white focus:outline-none">
                    </div>
                    <select id="vi-dict-tag" class="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white">
                        ${Object.entries(TAG_LABELS).map(([k, v]) => `<option value="${k}" ${state.dictTag === k ? 'selected' : ''}>${esc(v)}</option>`).join('')}
                    </select>
                </div>

                <div class="flex flex-wrap gap-1.5">${letterBarHtml}</div>

                <div class="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                    <span>${q ? `Tìm thấy <b class="text-white">${matches.length.toLocaleString('vi-VN')}</b> kết quả` : `Mục <b class="text-emerald-300">${esc(state.dictLetter)}</b>: <b class="text-white">${matches.length.toLocaleString('vi-VN')}</b> từ`} — trang <b class="text-white">${state.dictPage}/${totalPages}</b></span>
                    <div class="flex items-center gap-1.5">
                        <button id="vi-page-prev" ${state.dictPage <= 1 ? 'disabled' : ''} class="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 font-bold">← Trước</button>
                        <button id="vi-page-next" ${state.dictPage >= totalPages ? 'disabled' : ''} class="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 font-bold">Sau →</button>
                    </div>
                </div>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">${rows || '<div class="text-slate-500 text-sm p-4">Không tìm thấy từ phù hợp.</div>'}</div>
                ${totalPages > 1 ? `
                    <div class="flex items-center justify-center gap-2 pt-1 text-xs">
                        <button id="vi-page-prev2" ${state.dictPage <= 1 ? 'disabled' : ''} class="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 font-bold">← Trang trước</button>
                        <span class="text-slate-400">Trang <b class="text-white">${state.dictPage}</b> / ${totalPages}</span>
                        <button id="vi-page-next2" ${state.dictPage >= totalPages ? 'disabled' : ''} class="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 font-bold">Trang sau →</button>
                    </div>` : ''}
            </div>`;
    }

    const CORE_HANVIET = [
        { hv: 'QUỐC', hz: '國 / 国', meaning: 'nước, đất nước', words: 'quốc gia, tổ quốc, ái quốc, quốc kỳ, quốc tế' },
        { hv: 'NHÂN', hz: '人 / 仁', meaning: 'người; lòng thương người', words: 'nhân loại, nhân tài, công nhân, nhân ái, nhân văn' },
        { hv: 'HỌC', hz: '學 / 学', meaning: 'học, nghiên cứu', words: 'học tập, khoa học, triết học, đại học, học vấn' },
        { hv: 'THIÊN', hz: '天 / 千', meaning: 'trời; một nghìn', words: 'thiên nhiên, thiên văn, thiên tài, thiên niên kỷ' },
        { hv: 'ĐỊA', hz: '地', meaning: 'đất, mặt đất, nơi chốn', words: 'địa lý, địa cầu, địa phương, địa vị, bản địa' },
        { hv: 'THỦY', hz: '水', meaning: 'nước', words: 'thủy lợi, thủy điện, thủy sản, thủy tinh, phong thủy' },
        { hv: 'HỎA', hz: '火', meaning: 'lửa', words: 'hỏa hoạn, hỏa lực, núi lửa (hỏa sơn), cứu hỏa' },
        { hv: 'TÂM', hz: '心', meaning: 'trái tim, tấm lòng, trung tâm', words: 'tâm lý, tâm huyết, yên tâm, đồng tâm, trung tâm' },
        { hv: 'SINH', hz: '生', meaning: 'sống, nảy nở, sinh ra', words: 'sinh vật, sinh thái, học sinh, sinh tồn, vệ sinh' },
        { hv: 'MINH', hz: '明', meaning: 'sáng, rõ ràng', words: 'văn minh, thông minh, bình minh, minh bạch, chứng minh' },
        { hv: 'ĐẠO', hz: '道', meaning: 'con đường, lẽ sống, đạo lý', words: 'đạo đức, đại lộ / đại đạo, đạo diễn, tôn trọng đạo lý' },
        { hv: 'VĂN', hz: '文', meaning: 'chữ viết, văn hóa, vẻ đẹp tinh thần', words: 'văn học, văn hóa, văn minh, văn bản, văn phòng' }
    ];

    const HV_LETTERS = ['Tất cả', 'A', 'B', 'C', 'D', 'Đ', 'E', 'G', 'H', 'I', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'X', 'Y'];

    function hvFirstLetter(hvStr) {
        const s = String(hvStr || '').trim().toUpperCase();
        if (!s) return '';
        if (s[0] === 'Đ') return 'Đ';
        const base = s[0].normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        return base;
    }

    function renderHanViet() {
        const q = (state.hvQ || '').trim();
        const ql = q.toLowerCase();
        const qn = norm(q);
        const zhData = Array.isArray(window.ZH_DATA) ? window.ZH_DATA : [];
        const zhVi = window.ZH_VI && typeof window.ZH_VI === 'object' ? window.ZH_VI : {};

        // Gom toàn bộ 11.000 mục Hán Việt và đếm theo từng chữ cái
        const letterCounts = {};
        const allItems = [];
        for (let i = 0; i < zhData.length; i++) {
            const w = zhData[i];
            const key = w[0] + '|' + w[1];
            const entry = zhVi[key] || zhVi[w[0]];
            const vi = Array.isArray(entry) ? (entry[0] || '') : '';
            const hv = Array.isArray(entry) ? (entry[1] || '') : '';
            if (!hv) continue;
            const fl = hvFirstLetter(hv);
            letterCounts[fl] = (letterCounts[fl] || 0) + 1;
            allItems.push({ hz: w[0].replace(/[0-9]+$/, ''), py: w[1], hv, vi, lvl: w[3], fl });
        }

        const filtered = allItems.filter(m => {
            if (!q && state.hvLetter !== 'Tất cả' && m.fl !== state.hvLetter) return false;
            if (q) {
                const hay = `${m.hv.toLowerCase()} ${norm(m.hv)} ${m.hz} ${m.py.toLowerCase()} ${m.vi.toLowerCase()} ${norm(m.vi)}`;
                if (!hay.includes(ql) && !hay.includes(qn)) return false;
            }
            return true;
        });
        filtered.sort((a, b) => a.hv.localeCompare(b.hv, 'vi'));

        const pageSize = 80;
        const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
        if (state.hvPage > totalPages) state.hvPage = 1;
        if (state.hvPage < 1) state.hvPage = 1;
        const pageItems = filtered.slice((state.hvPage - 1) * pageSize, state.hvPage * pageSize);

        const letterBarHtml = HV_LETTERS.map(lt => {
            const cnt = lt === 'Tất cả' ? allItems.length : (letterCounts[lt] || 0);
            const active = !q && state.hvLetter === lt;
            return `
                <button data-vi-hv-letter="${lt}" class="px-2.5 py-1.5 rounded-lg border text-xs font-bold transition-colors ${active
                    ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-sm'
                    : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-amber-500/50 hover:text-amber-200'}">
                    ${lt} <span class="text-[10px] opacity-70">(${cnt})</span>
                </button>`;
        }).join('');

        const coreHtml = CORE_HANVIET.map(c => `
            <div class="bg-slate-950/80 border border-slate-800 hover:border-amber-500/50 rounded-2xl p-3.5 space-y-1.5">
                <div class="flex items-center justify-between gap-2">
                    <div class="flex items-center gap-2">
                        <span class="px-2 py-0.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-extrabold">${esc(c.hv)}</span>
                        <span class="text-sm font-bold text-white">${esc(c.hz)}</span>
                    </div>
                    <button data-vi-speak="${esc(c.hv.toLowerCase() + ', ' + c.meaning)}" class="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300" title="Nghe"><i data-lucide="volume-2" class="w-3.5 h-3.5"></i></button>
                </div>
                <div class="text-xs text-emerald-300 font-semibold">${esc(c.meaning)}</div>
                <div class="text-[11px] text-slate-400 leading-snug"><b class="text-slate-300">Từ ghép:</b> ${esc(c.words)}</div>
            </div>`).join('');

        const rowsHtml = pageItems.map(m => `
            <div class="bg-slate-950/75 border border-slate-800 hover:border-slate-600 rounded-2xl p-3 flex items-center justify-between gap-3">
                <div class="min-w-0 space-y-0.5">
                    <div class="flex items-center gap-2 flex-wrap">
                        <button data-vi-speak="${esc(m.hv.toLowerCase())}" class="px-2 py-0.5 rounded bg-amber-500/15 hover:bg-amber-500/30 text-amber-300 text-xs font-extrabold cursor-pointer transition-colors" title="Bấm để nghe âm Hán Việt">${esc(m.hv)}</button>
                        <button data-vi-zh-speak="${esc(m.hz)}" class="text-lg font-bold text-white hover:text-rose-300 cursor-pointer transition-colors" title="Bấm để nghe âm Trung Quốc">${esc(m.hz)}</button>
                        <span class="text-[11px] text-slate-400">${esc(m.py)}</span>
                        <span class="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">HSK ${esc(m.lvl)}</span>
                    </div>
                    <div class="text-xs text-emerald-300 truncate">${esc(m.vi)}</div>
                </div>
                <div class="flex items-center gap-1 shrink-0">
                    <button data-vi-speak="${esc(m.hv.toLowerCase())}" class="px-2 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/30 border border-amber-500/30 text-[10px] text-amber-200 font-bold flex items-center gap-1" title="Nghe phát âm Hán Việt"><i data-lucide="volume-2" class="w-3 h-3"></i>VI</button>
                    <button data-vi-zh-speak="${esc(m.hz)}" class="px-2 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 border border-rose-500/30 text-[10px] text-rose-200 font-bold flex items-center gap-1" title="Nghe phát âm Trung Quốc"><i data-lucide="volume-2" class="w-3 h-3"></i>ZH</button>
                    <button data-vi-srs-word="${esc(m.hv + ' (' + m.hz + ')')}" data-vi-srs-def="${esc(m.vi)}" data-vi-srs-ex="${esc('Pinyin: ' + m.py)}" data-vi-srs-tag="HV" class="px-2 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-[10px] font-bold text-emerald-300">+ SRS</button>
                </div>
            </div>`).join('');

        return `
            <div class="space-y-4">
                <div class="bg-slate-900 border border-amber-500/25 rounded-3xl p-4 sm:p-5 space-y-3">
                    <div>
                        <h3 class="text-base font-bold text-white">Yếu tố Hán – Việt cốt lõi trong Tiếng Việt</h3>
                        <p class="text-xs text-slate-400 mt-0.5">Hiểu gốc nghĩa 1 yếu tố giúp suy luận nhanh nghĩa của hàng chục từ ghép tiếng Việt.</p>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">${coreHtml}</div>
                </div>

                <div class="bg-slate-900 border border-slate-800 rounded-3xl p-4 sm:p-5 space-y-4">
                    <div>
                        <h3 class="text-base font-bold text-white">Mục lục đầy đủ ${allItems.length.toLocaleString('vi-VN')} mục Hán – Việt theo chữ cái</h3>
                        <p class="text-xs text-slate-400">Chọn chữ cái A, B, C, D, Đ… để xem toàn bộ từ thuộc vần đó. Bấm <b>VI</b> nghe âm Hán Việt, <b>ZH</b> nghe âm Trung Quốc.</p>
                    </div>

                    <div class="flex flex-wrap gap-1.5">${letterBarHtml}</div>

                    <div class="relative">
                        <i data-lucide="search" class="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"></i>
                        <input id="vi-hv-search" type="text" value="${esc(state.hvQ)}" placeholder="Tìm theo âm Hán Việt (vd: QUỐC, HỌC, TÂM), chữ Hán, pinyin hoặc nghĩa Việt..." class="w-full bg-slate-950 border border-slate-700 focus:border-amber-500 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white focus:outline-none">
                    </div>

                    <div class="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                        <span>${q ? `Tìm thấy <b class="text-white">${filtered.length.toLocaleString('vi-VN')}</b> kết quả` : `Mục <b class="text-amber-300">${esc(state.hvLetter)}</b>: <b class="text-white">${filtered.length.toLocaleString('vi-VN')}</b> từ`} — đang xem trang <b class="text-white">${state.hvPage}/${totalPages}</b></span>
                        <div class="flex items-center gap-1.5">
                            <button id="vi-hv-prev" ${state.hvPage <= 1 ? 'disabled' : ''} class="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 font-bold">← Trước</button>
                            <button id="vi-hv-next" ${state.hvPage >= totalPages ? 'disabled' : ''} class="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 font-bold">Sau →</button>
                        </div>
                    </div>

                    <div class="grid grid-cols-1 md:grid-cols-2 gap-2">${rowsHtml || '<div class="text-slate-500 text-sm p-4">Không tìm thấy mục Hán – Việt phù hợp.</div>'}</div>

                    ${totalPages > 1 ? `
                        <div class="flex items-center justify-center gap-2 pt-1 text-xs">
                            <button id="vi-hv-prev2" ${state.hvPage <= 1 ? 'disabled' : ''} class="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 font-bold">← Trang trước</button>
                            <span class="text-slate-400">Trang <b class="text-white">${state.hvPage}</b> / ${totalPages}</span>
                            <button id="vi-hv-next2" ${state.hvPage >= totalPages ? 'disabled' : ''} class="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 font-bold">Trang sau →</button>
                        </div>` : ''}
                </div>
            </div>`;
    }

    function renderCadao(list) {
        const cats = ['all', ...Array.from(new Set(list.map(c => c[1])))];
        const q = state.cadaoQ.trim().toLowerCase();
        const qn = norm(q);
        const filtered = list.filter(c => {
            if (state.cadaoCat !== 'all' && c[1] !== state.cadaoCat) return false;
            if (!q) return true;
            return c[0].toLowerCase().includes(q) || norm(c[0]).includes(qn) || (c[2] && c[2].toLowerCase().includes(q));
        });

        const cards = filtered.slice(0, 120).map(c => `
            <div class="bg-slate-950/75 border border-slate-800 rounded-2xl p-4 space-y-2">
                <div class="flex items-center justify-between gap-2">
                    <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">${esc(c[1])}</span>
                    <div class="flex items-center gap-1">
                        <button data-vi-speak="${esc(c[0].replace(/\n/g, '. '))}" class="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300" title="Nghe đọc"><i data-lucide="volume-2" class="w-3.5 h-3.5"></i></button>
                        <button data-vi-srs-word="${esc(c[0].split('\n')[0])}" data-vi-srs-def="${esc(c[2] || c[1])}" data-vi-srs-ex="${esc(c[0].replace(/\n/g, ' / '))}" data-vi-srs-tag="CD" class="px-2 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-bold text-emerald-300">+ SRS</button>
                    </div>
                </div>
                <div class="text-sm sm:text-[15px] font-semibold text-white whitespace-pre-line leading-relaxed">${esc(c[0])}</div>
                ${c[2] ? `<div class="text-xs text-emerald-300"><b>Ý nghĩa:</b> ${esc(c[2])}</div>` : ''}
                ${c[3] ? `<div class="text-[11px] text-slate-400 italic"><b>Ngữ cảnh:</b> ${esc(c[3])}</div>` : ''}
            </div>`).join('');

        return `
            <div class="bg-slate-900 border border-slate-800 rounded-3xl p-4 sm:p-5 space-y-4">
                <div class="flex flex-col sm:flex-row gap-2">
                    <input id="vi-cd-search" type="text" value="${esc(state.cadaoQ)}" placeholder="Tìm câu ca dao, tục ngữ..." class="flex-1 bg-slate-950 border border-slate-700 focus:border-amber-500 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none">
                    <select id="vi-cd-cat" class="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white">
                        ${cats.map(cat => `<option value="${esc(cat)}" ${state.cadaoCat === cat ? 'selected' : ''}>${cat === 'all' ? 'Tất cả chủ đề (' + list.length + ')' : esc(cat)}</option>`).join('')}
                    </select>
                </div>
                <div class="text-[11px] text-slate-400">Hiển thị ${Math.min(filtered.length, 120)} / ${filtered.length} câu ca dao – tục ngữ.</div>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[600px] overflow-y-auto pr-1">${cards || '<div class="text-slate-500 text-sm p-4">Không tìm thấy câu phù hợp.</div>'}</div>
            </div>`;
    }

    function renderPhonetics() {
        return `
            <div class="space-y-4">
                <div class="bg-slate-900 border border-slate-800 rounded-3xl p-5 space-y-3">
                    <h3 class="text-base font-bold text-white">6 Thanh điệu Tiếng Việt (bấm để nghe chuẩn)</h3>
                    <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                        ${TONES.map(t => `
                            <button data-vi-speak="${esc(t.ex)}" class="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 hover:border-emerald-500/60 text-left space-y-1 transition-all">
                                <div class="text-3xl font-extrabold text-emerald-300">${esc(t.ex)}</div>
                                <div class="text-xs font-bold text-white">${esc(t.name)} (${esc(t.mark)})</div>
                                <div class="text-[10px] text-slate-400 leading-snug">${esc(t.desc)}</div>
                            </button>`).join('')}
                    </div>
                </div>
                <div class="bg-slate-900 border border-slate-800 rounded-3xl p-5 space-y-3">
                    <h3 class="text-base font-bold text-white">Cặp âm dễ nhầm &amp; Phân biệt giọng Bắc / Nam</h3>
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                        ${CONFUSING_PAIRS.map(p => `
                            <div class="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-1.5">
                                <div class="flex items-center justify-between">
                                    <span class="text-sm font-extrabold text-amber-300">${esc(p.pair)}</span>
                                    <button data-vi-speak="${esc(p.ex.replace(/—/g, ','))}" class="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200">🔊 Nghe mẫu</button>
                                </div>
                                <div class="text-xs font-semibold text-white">${esc(p.ex)}</div>
                                <div class="text-[11px] text-slate-400">${esc(p.tip)}</div>
                            </div>`).join('')}
                    </div>
                </div>
            </div>`;
    }

    function renderSyntax() {
        return `
            <div class="space-y-4">
                <div class="bg-slate-900 border border-slate-800 rounded-3xl p-5 space-y-3">
                    <h3 class="text-base font-bold text-white">Quy tắc đại từ xưng hô theo vai vế &amp; mức độ trang trọng</h3>
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        ${PRONOUNS.map(p => `
                            <div class="bg-slate-950 border border-slate-800 rounded-2xl p-3.5 space-y-1">
                                <div class="text-xs font-bold text-emerald-300">${esc(p.ctx)}</div>
                                <div class="text-xs text-white font-semibold">${esc(p.pair)}</div>
                                <div class="text-[11px] text-slate-400">${esc(p.note)}</div>
                            </div>`).join('')}
                    </div>
                </div>
                <div class="bg-slate-900 border border-slate-800 rounded-3xl p-5 space-y-3">
                    <h3 class="text-base font-bold text-white">Từ nối &amp; Cấu trúc câu ghép</h3>
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        ${CONNECTORS.map(c => `
                            <div class="bg-slate-950 border border-slate-800 rounded-2xl p-3.5 space-y-1">
                                <div class="text-xs font-bold text-amber-300">${esc(c.word)} — <span class="text-slate-400 font-normal">${esc(c.use)}</span></div>
                                <div class="text-xs text-slate-200 italic">“${esc(c.ex)}”</div>
                            </div>`).join('')}
                    </div>
                </div>
                <div class="bg-slate-900 border border-slate-800 rounded-3xl p-5 space-y-3">
                    <h3 class="text-base font-bold text-white">Phân biệt từ đồng nghĩa &amp; Hán – Việt</h3>
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        ${SYNONYM_NOTES.map(s => `
                            <div class="bg-slate-950 border border-slate-800 rounded-2xl p-3.5 space-y-1">
                                <div class="text-xs font-bold text-sky-300">${esc(s.pair)}</div>
                                <div class="text-[11px] text-slate-300 leading-relaxed">${esc(s.diff)}</div>
                            </div>`).join('')}
                    </div>
                </div>
            </div>`;
    }

    function renderPractice() {
        const pool = PRACTICE_QS.filter(q => q.aud === state.audience);
        const list = pool.length ? pool.concat(PRACTICE_QS.filter(q => q.aud !== state.audience)) : PRACTICE_QS;
        const q = list[state.practiceIdx % list.length];
        const answered = state.practicePicked !== null;
        return `
            <div class="max-w-2xl mx-auto bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-7 space-y-4">
                <div class="flex items-center justify-between text-xs text-slate-400">
                    <span>Câu ${state.practiceIdx % list.length + 1} / ${list.length} • ${q.type === 'error' ? 'Tìm & sửa lỗi' : 'Điền từ đúng sắc thái'}</span>
                    <span class="font-bold text-emerald-400">Điểm: ${state.practiceScore}/${state.practiceTotal}</span>
                </div>
                <div class="text-base font-bold text-white leading-relaxed">${esc(q.prompt)}</div>
                <div class="grid grid-cols-1 gap-2">
                    ${q.options.map((opt, idx) => {
                        let cls = 'bg-slate-950 border-slate-700 hover:border-emerald-500/60 text-slate-100';
                        if (answered) {
                            if (idx === q.ans) cls = 'bg-emerald-600/20 border-emerald-500 text-emerald-200';
                            else if (idx === state.practicePicked) cls = 'bg-rose-600/20 border-rose-500 text-rose-200';
                            else cls = 'bg-slate-950/60 border-slate-800 text-slate-500';
                        }
                        return `<button data-vi-pick="${idx}" ${answered ? 'disabled' : ''} class="p-3.5 rounded-xl border text-left text-sm transition-all ${cls}">${esc(opt)}</button>`;
                    }).join('')}
                </div>
                ${answered ? `
                    <div class="bg-slate-950 border border-slate-800 rounded-2xl p-3.5 text-xs text-slate-300 space-y-1">
                        <div class="font-bold ${state.practicePicked === q.ans ? 'text-emerald-400' : 'text-rose-400'}">${state.practicePicked === q.ans ? 'Chính xác! +5 XP' : 'Chưa đúng rồi!'}</div>
                        <div>${esc(q.explain)}</div>
                    </div>
                    <div class="flex justify-end gap-2">
                        <button id="vi-pr-next" class="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white">Câu tiếp →</button>
                    </div>` : ''}
                <div class="border-t border-slate-800 pt-3 flex items-center justify-between gap-2 text-xs">
                    <span class="text-slate-400">Luyện nói tiếng Việt bằng micro:</span>
                    <button id="vi-mic-btn" class="px-3.5 py-1.5 rounded-xl bg-rose-500/20 border border-rose-500/40 text-rose-200 font-bold">🎙 Đọc thử câu mẫu</button>
                </div>
            </div>`;
    }

    function renderSrs() {
        if (!state.srsItems.length) {
            return `<div class="bg-slate-900 border border-slate-800 rounded-3xl p-8 text-center space-y-2"><p class="text-white font-bold">Hộp SRS Tiếng Việt đang trống</p><p class="text-xs text-slate-400">Bấm <b>+ SRS</b> ở tab Từ điển hoặc Ca dao – Tục ngữ để lưu những từ/câu muốn ôn tập ngắt quãng.</p></div>`;
        }
        if (state.srsIdx >= state.srsItems.length) state.srsIdx = 0;
        if (state.srsIdx < 0) state.srsIdx = state.srsItems.length - 1;
        const it = state.srsItems[state.srsIdx];
        return `
            <div class="max-w-2xl mx-auto space-y-4">
                <div class="flex items-center justify-between text-xs text-slate-400">
                    <span>Thẻ <b class="text-white">${state.srsIdx + 1}</b> / ${state.srsItems.length}</span>
                    <button id="vi-srs-del" class="text-rose-400 hover:underline">Xóa thẻ này</button>
                </div>
                <div class="bg-slate-900 border border-slate-700 rounded-3xl p-8 text-center space-y-4 min-h-[240px] flex flex-col items-center justify-center">
                    <button data-vi-speak="${esc(it.word)}" class="text-2xl sm:text-3xl font-extrabold text-white hover:text-emerald-300">${esc(it.word)}</button>
                    ${state.srsReveal ? `
                        <div class="w-full border-t border-slate-800 pt-4 space-y-2">
                            <div class="text-base font-bold text-emerald-300">${esc(it.meaning || '(chưa có giải nghĩa)')}</div>
                            ${it.example ? `<div class="text-xs text-slate-400 italic">${esc(it.example)}</div>` : ''}
                        </div>` : `
                        <button id="vi-srs-reveal" class="px-5 py-2.5 rounded-xl bg-slate-800 border border-slate-600 text-xs font-bold text-white">Hiện nghĩa &amp; ngữ cảnh</button>`}
                </div>
                <div class="grid grid-cols-4 gap-2">
                    <button id="vi-srs-prev" class="py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-slate-300">← Trước</button>
                    <button id="vi-srs-miss" class="py-2.5 rounded-xl bg-rose-600/20 border border-rose-500/40 text-xs font-bold text-rose-300">Chưa nhớ</button>
                    <button id="vi-srs-know" class="py-2.5 rounded-xl bg-emerald-600/20 border border-emerald-500/40 text-xs font-bold text-emerald-300">Đã nhớ ✓</button>
                    <button id="vi-srs-next" class="py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-slate-300">Tiếp →</button>
                </div>
            </div>`;
    }

    function bindEvents(root) {
        root.querySelectorAll('[data-vi-aud]').forEach(b => b.addEventListener('click', () => {
            state.audience = b.dataset.viAud;
            try { localStorage.setItem(AUD_KEY, state.audience); } catch (e) {}
            state.practiceIdx = 0; state.practicePicked = null; render();
        }));
        root.querySelectorAll('[data-vi-tab]').forEach(b => b.addEventListener('click', () => {
            state.subTab = b.dataset.viTab; render();
        }));
        root.querySelectorAll('[data-vi-speak]').forEach(b => b.remove());
        const vs = root.querySelector('#vi-voice-select');
        if (vs) vs.addEventListener('change', () => {
            if (window.lexiAudio) lexiAudio.setViVoiceMode(vs.value);
            render();
            speakVi('Xin chào, đây là giọng đọc tiếng Việt bạn vừa chọn.', null);
        });
        const vsp = root.querySelector('#vi-speed-select');
        if (vsp) vsp.addEventListener('change', () => {
            if (window.lexiAudio) lexiAudio.setViSpeed(Number(vsp.value));
            speakVi('Xin chào, tốc độ đọc đã được điều chỉnh.', null);
        });
        const vt = root.querySelector('#vi-voice-test');
        if (vt) vt.addEventListener('click', () => speakVi('Xin chào, hôm nay bạn luyện phát âm thế nào?', null));
        root.querySelectorAll('[data-vi-zh-speak]').forEach(b => b.addEventListener('click', () => {
            if (window.lexiAudio && typeof window.lexiAudio.speakZh === 'function') window.lexiAudio.speakZh(b.dataset.viZhSpeak, 0.85);
        }));
        const hvs = root.querySelector('#vi-hv-search');
        if (hvs) {
            let t = null;
            hvs.addEventListener('input', () => {
                state.hvQ = hvs.value; state.hvPage = 1; clearTimeout(t);
                t = setTimeout(() => { const p = hvs.selectionStart || hvs.value.length; render(); const n = document.getElementById('vi-hv-search'); if (n) { n.focus(); try { n.setSelectionRange(p, p); } catch (e) {} } }, 180);
            });
        }
        root.querySelectorAll('[data-vi-hv-letter]').forEach(b => b.addEventListener('click', () => {
            state.hvLetter = b.dataset.viHvLetter; state.hvQ = ''; state.hvPage = 1; render();
        }));
        ['#vi-hv-prev', '#vi-hv-prev2'].forEach(sel => {
            const el = root.querySelector(sel);
            if (el) el.addEventListener('click', () => { if (state.hvPage > 1) { state.hvPage--; render(); } });
        });
        ['#vi-hv-next', '#vi-hv-next2'].forEach(sel => {
            const el = root.querySelector(sel);
            if (el) el.addEventListener('click', () => { state.hvPage++; render(); });
        });
        root.querySelectorAll('[data-vi-srs-word]').forEach(b => b.addEventListener('click', () => {
            addToSrs(b.dataset.viSrsWord, b.dataset.viSrsDef, b.dataset.viSrsEx, b.dataset.viSrsTag);
            render();
        }));
        const ds = root.querySelector('#vi-dict-search');
        if (ds) {
            let t = null;
            ds.addEventListener('input', () => {
                state.dictQ = ds.value; state.dictPage = 1; clearTimeout(t);
                t = setTimeout(() => { const p = ds.selectionStart || ds.value.length; render(); const n = document.getElementById('vi-dict-search'); if (n) { n.focus(); try { n.setSelectionRange(p, p); } catch (e) {} } }, 200);
            });
        }
        const dt = root.querySelector('#vi-dict-tag');
        if (dt) dt.addEventListener('change', () => { state.dictTag = dt.value; state.dictPage = 1; render(); });
        root.querySelectorAll('[data-vi-dict-letter]').forEach(b => b.addEventListener('click', () => {
            state.dictLetter = b.dataset.viDictLetter; state.dictQ = ''; state.dictPage = 1; render();
        }));
        ['#vi-page-prev', '#vi-page-prev2'].forEach(sel => {
            const el = root.querySelector(sel);
            if (el) el.addEventListener('click', () => { if (state.dictPage > 1) { state.dictPage--; render(); } });
        });
        ['#vi-page-next', '#vi-page-next2'].forEach(sel => {
            const el = root.querySelector(sel);
            if (el) el.addEventListener('click', () => { state.dictPage++; render(); });
        });

        const cs = root.querySelector('#vi-cd-search');
        if (cs) {
            let t = null;
            cs.addEventListener('input', () => {
                state.cadaoQ = cs.value; clearTimeout(t);
                t = setTimeout(() => { const p = cs.selectionStart || cs.value.length; render(); const n = document.getElementById('vi-cd-search'); if (n) { n.focus(); try { n.setSelectionRange(p, p); } catch (e) {} } }, 180);
            });
        }
        const cc = root.querySelector('#vi-cd-cat');
        if (cc) cc.addEventListener('change', () => { state.cadaoCat = cc.value; render(); });

        root.querySelectorAll('[data-vi-pick]').forEach(b => b.addEventListener('click', () => {
            if (state.practicePicked !== null) return;
            const pool = PRACTICE_QS.filter(q => q.aud === state.audience);
            const list = pool.length ? pool.concat(PRACTICE_QS.filter(q => q.aud !== state.audience)) : PRACTICE_QS;
            const q = list[state.practiceIdx % list.length];
            state.practicePicked = Number(b.dataset.viPick);
            state.practiceTotal++;
            if (state.practicePicked === q.ans) {
                state.practiceScore++;
                if (typeof window.addXP === 'function') { try { window.addXP(5); } catch (e) {} }
            }
            render();
        }));
        const prn = root.querySelector('#vi-pr-next'); if (prn) prn.addEventListener('click', () => { state.practiceIdx++; state.practicePicked = null; render(); });
        const mic = root.querySelector('#vi-mic-btn');
        if (mic) mic.addEventListener('click', () => {
            const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
            if (!SR) { if (typeof showToast === 'function') showToast('Trình duyệt chưa hỗ trợ thu giọng nói.', 'warning'); return; }
            const rec = new SR(); rec.lang = 'vi-VN';
            rec.onresult = e => {
                const txt = e.results[0]?.[0]?.transcript || '';
                if (typeof showToast === 'function') showToast(`Máy nghe được: "${txt}"`, 'success');
            };
            if (typeof showToast === 'function') showToast('Đang nghe tiếng Việt... hãy đọc một câu bất kỳ.', 'info');
            rec.start();
        });

        const sr = root.querySelector('#vi-srs-reveal'); if (sr) sr.addEventListener('click', () => { state.srsReveal = true; render(); });
        const sp = root.querySelector('#vi-srs-prev'); if (sp) sp.addEventListener('click', () => { state.srsIdx--; state.srsReveal = false; render(); });
        const sn = root.querySelector('#vi-srs-next'); if (sn) sn.addEventListener('click', () => { state.srsIdx++; state.srsReveal = false; render(); });
        const sm = root.querySelector('#vi-srs-miss'); if (sm) sm.addEventListener('click', () => { if (state.srsItems[state.srsIdx]) state.srsItems[state.srsIdx].known = 0; saveJson(SRS_KEY, state.srsItems); state.srsIdx++; state.srsReveal = false; render(); });
        const sk = root.querySelector('#vi-srs-know'); if (sk) sk.addEventListener('click', () => { if (state.srsItems[state.srsIdx]) state.srsItems[state.srsIdx].known = 1; saveJson(SRS_KEY, state.srsItems); state.srsIdx++; state.srsReveal = false; render(); });
        const sd = root.querySelector('#vi-srs-del'); if (sd) sd.addEventListener('click', () => { state.srsItems.splice(state.srsIdx, 1); saveJson(SRS_KEY, state.srsItems); state.srsReveal = false; render(); });
    }

    window.addEventListener('lexigram-tts-status', () => {
        const el = document.getElementById('vi-voice-status');
        if (!el || !window.lexiAudio) return;
        const st = lexiAudio.getTtsServerState();
        el.innerHTML = `${st.ok
            ? `<span class="text-emerald-400 font-semibold">● Hoài My Neural sẵn sàng</span>${st.ffmpeg ? ' (ffmpeg OK)' : ''}`
            : `<span class="text-rose-400 font-semibold">● server.py chưa chạy</span> — mở lại run_app.bat`} • Đang chọn: <b class="text-slate-200">${esc(lexiAudio.getActiveViVoiceLabel())}</b>`;
    });
    window.addEventListener('lexigram-last-voice', (e) => {
        const el = document.getElementById('vi-voice-status');
        if (!el || !window.lexiAudio) return;
        const st = lexiAudio.getTtsServerState();
        el.innerHTML = `${st.ok ? `<span class="text-emerald-400 font-semibold">● Hoài My Neural sẵn sàng</span>` : `<span class="text-rose-400 font-semibold">● server.py chưa chạy</span>`} • Vừa phát: <b class="text-amber-300">${esc(e.detail)}</b>`;
    });

    window.renderVietnamese = render;
})();
