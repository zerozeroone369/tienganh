// Tab "Phim" riêng biệt — Tìm kiếm phim theo thể loại & đối chiếu từ vựng đã học / học hôm nay
(function () {
  const KEY = 'lexigram_cinema_v1';
  const MOVIES = [
    { id:'friends', title:'Friends', year:'Series', lv:1, genres:['Hài tình huống','Đời sống'], themes:'đời sống, hẹn hò, công việc, giao tiếp hằng ngày', seed:['friend','coffee','apartment','job','relationship','date','laugh','sorry','plan','party'] },
    { id:'intern', title:'The Intern', year:2015, lv:1, genres:['Hài','Tình cảm','Công sở'], themes:'công sở, email, lịch sự, lời khuyên', seed:['intern','boss','office','email','advice','experience','fashion','trust','apologize','respect'] },
    { id:'nemo', title:'Finding Nemo', year:2003, lv:1, genres:['Hoạt hình','Gia đình','Phiêu lưu'], themes:'câu ngắn, từ cơ bản, cảm xúc, biển cả', seed:['ocean','father','lost','swim','friend','safe','remember','promise','brave','home'] },
    { id:'toy', title:'Toy Story', year:1995, lv:1, genres:['Hoạt hình','Gia đình','Hài'], themes:'tình bạn, đồ chơi, phiêu lưu', seed:['toy','friend','jealous','fall','fly','team','together','adventure','save','space'] },
    { id:'paddington', title:'Paddington', year:2014, lv:1, genres:['Gia đình','Hài'], themes:'lịch sự, gia đình, thành phố, văn hóa Anh', seed:['family','polite','station','hat','marmalade','city','kind','welcome','guest','bear'] },
    { id:'up', title:'Up', year:2009, lv:1, genres:['Hoạt hình','Gia đình','Phiêu lưu'], themes:'cảm xúc, ước mơ, phiêu lưu', seed:['dream','house','balloon','promise','adventure','old','memory','help','journey','love'] },
    { id:'forrest', title:'Forrest Gump', year:1994, lv:1, genres:['Chính kịch','Tình cảm'], themes:'kể chuyện, cuộc sống, động lực, lịch sử Mỹ', seed:['life','chocolate','run','mother','destiny','simple','love','story','wait','chance'] },
    { id:'notting', title:'Notting Hill', year:1999, lv:2, genres:['Tình cảm','Hài'], themes:'hội thoại tự nhiên, thành ngữ Anh–Anh', seed:['famous','ordinary','bookshop','press','embarrassed','interview','honest','awkward','romance','mistake'] },
    { id:'legally', title:'Legally Blonde', year:2001, lv:2, genres:['Hài','Chính kịch'], themes:'trường luật, thuyết phục, tranh luận', seed:['lawyer','prove','court','evidence','confident','case','argument','client','witness','justice'] },
    { id:'hp1', title:'Harry Potter and the Sorcerer’s Stone', year:2001, lv:2, genres:['Giả tưởng','Phiêu lưu'], themes:'từ miêu tả, trường học, phép thuật', seed:['magic','school','wizard','stone','secret','courage','spell','letter','castle','protect'] },
    { id:'happy', title:'The Pursuit of Happyness', year:2006, lv:2, genres:['Chính kịch','Công sở'], themes:'tiền bạc, phỏng vấn, nghị lực', seed:['interview','opportunity','rent','struggle','protect','dream','achieve','determined','investment','believe'] },
    { id:'lasso', title:'Ted Lasso', year:'Series', lv:2, genres:['Hài','Thể thao'], themes:'động viên, thành ngữ, nhóm làm việc', seed:['coach','team','believe','kindness','curious','forgive','improve','pressure','respect','support'] },
    { id:'modern', title:'Modern Family', year:'Series', lv:2, genres:['Hài tình huống','Gia đình'], themes:'gia đình, nói nhanh, mỉa mai', seed:['family','parent','teenager','argue','support','proud','tradition','annoy','misunderstand','honest'] },
    { id:'devil', title:'The Devil Wears Prada', year:2006, lv:2, genres:['Hài','Công sở','Chính kịch'], themes:'thời trang, áp lực công việc, lựa chọn', seed:['magazine','assistant','deadline','fashion','demand','career','priority','impress','compromise','ambition'] },
    { id:'zootopia', title:'Zootopia', year:2016, lv:2, genres:['Hoạt hình','Trinh thám','Hài'], themes:'điều tra, định kiến, ước mơ', seed:['police','case','clue','mystery','bias','try','city','partner','missing','evidence'] },
    { id:'inception', title:'Inception', year:2010, lv:3, genres:['Khoa học viễn tưởng','Hành động'], themes:'tâm lý, giấc mơ, kế hoạch, ý thức', seed:['dream','mind','reality','memory','idea','subconscious','layer','risk','mission','concept'] },
    { id:'interstellar', title:'Interstellar', year:2014, lv:3, genres:['Khoa học viễn tưởng','Chính kịch'], themes:'vũ trụ, thời gian, khoa học, gia đình', seed:['time','gravity','space','survive','mission','promise','dimension','data','planet','hope'] },
    { id:'darkknight', title:'The Dark Knight', year:2008, lv:3, genres:['Hành động','Trinh thám'], themes:'đạo đức, công lý, trật tự, tranh luận', seed:['justice','chaos','hero','fear','choice','city','crime','trust','rule','sacrifice'] },
    { id:'goodwill', title:'Good Will Hunting', year:1997, lv:3, genres:['Chính kịch'], themes:'tâm lý, tiếng lóng, học thuật', seed:['genius','afraid','trust','fault','potential','therapy','choice','lonely','talent','understand'] },
    { id:'king', title:'The King’s Speech', year:2010, lv:3, genres:['Lịch sử','Chính kịch'], themes:'trang trọng, phát âm, chính trị', seed:['speech','voice','confidence','king','fear','broadcast','practice','nation','duty','courage'] },
    { id:'social', title:'The Social Network', year:2010, lv:3, genres:['Chính kịch','Công sở'], themes:'kinh doanh, luật, khởi nghiệp, nói rất nhanh', seed:['startup','network','contract','code','lawyer','betray','success','user','share','company'] },
    { id:'sherlock', title:'Sherlock', year:'Series', lv:3, genres:['Trinh thám','Hành động'], themes:'suy luận, từ học thuật, Anh–Anh', seed:['deduce','clue','observe','obvious','murder','suspect','evidence','theory','brilliant','logic'] }
  ];

  const LV = { 1:'Dễ • A2–B1', 2:'Vừa • B1–B2', 3:'Khó • B2–C1' };
  const ST = { want:'Muốn xem', watching:'Đang xem', done:'Đã xem' };
  const NEXT = { '':'want', want:'watching', watching:'done', done:'' };
  const ALL_GENRES = [...new Set(MOVIES.flatMap(m => m.genres))].sort((a, b) => a.localeCompare(b, 'vi'));

  let st = { status:{}, analyzed:{} };
  try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const escJs = s => esc(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'");

  const flt = { q:'', genre:'ALL', lv:'0', status:'', match:'ALL' };
  let activeMovieId = null;

  function getTodayLearnedSet() {
    const todayIso = new Date().toISOString().slice(0, 10);
    const ids = new Set();
    if (typeof appState === 'object' && appState.dailyStats && appState.dailyStats.date === todayIso) {
      (appState.dailyStats.newIds || []).forEach(id => ids.add(id));
      (appState.dailyStats.reviewIds || []).forEach(id => ids.add(id));
    }
    return ids;
  }

  function getLearnedSet() {
    const ids = new Set();
    if (typeof appState === 'object' && appState.vocabProgress) {
      Object.entries(appState.vocabProgress).forEach(([id, status]) => {
        if (status === 'MASTERED' || status === 'LEARNING') ids.add(id);
      });
    }
    return ids;
  }

  function buildWordMap() {
    const map = new Map();
    if (!Array.isArray(allVocab)) return map;
    allVocab.forEach(w => {
      const k = String(w.word || '').toLowerCase().trim();
      if (/^[a-z]+$/.test(k) && !map.has(k)) map.set(k, w);
    });
    return map;
  }

  function lookupInMap(map, raw) {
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
    for (const x of c) if (map.has(x)) return map.get(x);
    return null;
  }

  function getMovieVocabMatches(m, wMap, todaySet, learnedSet) {
    const an = st.analyzed[m.id];
    const poolIds = (an && Array.isArray(an.allIds) && an.allIds.length)
      ? an.allIds
      : m.seed.map(s => wMap.get(s.toLowerCase())).filter(Boolean).map(w => w.id);

    const todayWords = [];
    const learnedWords = [];
    const newWords = [];
    const byId = new Map(allVocab.map(w => [w.id, w]));
    const seen = new Set();

    for (const id of poolIds) {
      if (seen.has(id)) continue;
      seen.add(id);
      const w = byId.get(id);
      if (!w) continue;
      if (todaySet.has(id)) todayWords.push(w);
      else if (learnedSet.has(id)) learnedWords.push(w);
      else newWords.push(w);
    }
    return { todayWords, learnedWords, newWords, fromSrt: Boolean(an && an.allIds && an.allIds.length) };
  }

  function analyzeSrtForCinema(text, movieId) {
    const wMap = buildWordMap();
    const todaySet = getTodayLearnedSet();
    const learnedSet = getLearnedSet();
    const lines = String(text || '').replace(/\r/g, '').split(/\n\s*\n/).map(b =>
      b.split('\n').filter(l => !/^\d+$/.test(l.trim()) && !/-->/.test(l)).join(' ')
       .replace(/<[^>]+>|\{[^}]+\}|\[[^\]]*\]|\([^)]*\)/g, '').trim()
    ).filter(Boolean);

    let total = 0, hit = 0;
    const freq = new Map();
    lines.forEach(line => {
      (line.toLowerCase().match(/[a-z']+/g) || []).forEach(tok => {
        total++;
        const e = lookupInMap(wMap, tok);
        if (!e) return;
        hit++;
        const r = freq.get(e.id) || { e, n:0, line };
        r.n++; freq.set(e.id, r);
      });
    });

    const all = [...freq.values()].sort((a, b) => b.n - a.n);
    const todayHits = all.filter(r => todaySet.has(r.e.id));
    const learnedHits = all.filter(r => !todaySet.has(r.e.id) && learnedSet.has(r.e.id));
    const newB1Hits = all.filter(r => !learnedSet.has(r.e.id) && !todaySet.has(r.e.id) && r.e.level !== 'A1-A2').slice(0, 40);

    st.analyzed[movieId] = {
      pct: total ? Math.round(hit / total * 100) : 0,
      allIds: all.map(r => r.e.id),
      updatedAt: new Date().toLocaleDateString('vi-VN')
    };
    save();

    return { movieId, pct: st.analyzed[movieId].pct, distinct: all.length, todayHits, learnedHits, newB1Hits };
  }

  window.cnFilter = function (k, v) { flt[k] = v; renderCinemaList(); };
  window.cnCycle = function (id) {
    const n = NEXT[st.status[id] || ''];
    if (n) st.status[id] = n; else delete st.status[id];
    save();
    renderCinemaList();
  };
  window.cnPickSrt = function (id) {
    activeMovieId = id;
    document.getElementById('cn-srt-input')?.click();
  };
  window.cnWatchInVideoTab = function (title) {
    switchTab('movies');
    setTimeout(() => {
      if (typeof window.mvYtSearchQuick === 'function') {
        window.mvYtSearchQuick(title + ' movie clip english subtitles');
      }
    }, 120);
  };
  window.cnStudyIds = function (ids) {
    const set = new Set(ids);
    const list = allVocab.filter(w => set.has(w.id));
    if (!list.length) return;
    filteredVocab = list;
    currentCardIndex = 0;
    isCardFlipped = false;
    switchTab('vocab');
    if (typeof showToast === 'function') showToast(`Đã nạp ${list.length} từ từ phim vào Flashcard SRS!`, 'success');
  };

  function renderAnalysisBox(res) {
    const m = MOVIES.find(x => x.id === res.movieId);
    const chipList = (arr, color) => arr.length
      ? arr.slice(0, 30).map(r => `
        <div class="bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs space-y-0.5">
          <div class="flex items-center justify-between gap-2">
            <span class="font-bold text-${color}-300">${esc(r.e.word)} <span class="text-slate-500 font-normal">${esc(r.e.ipa || '')}</span></span>
            <span class="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">${r.n} lần</span>
          </div>
          <div class="text-slate-300 truncate">${esc(r.e.meaning)}</div>
          <div class="text-slate-500 italic truncate">“${esc(r.line)}”</div>
        </div>`).join('')
      : '<p class="text-xs text-slate-500">Không có từ nào trong nhóm này.</p>';

    return `
      <div class="bg-slate-900 border border-emerald-500/40 rounded-2xl p-4 sm:p-5 space-y-4">
        <div class="flex items-start justify-between gap-2">
          <div>
            <h3 class="text-base font-bold text-white">Kết quả đối chiếu phụ đề: ${esc(m ? m.title : '')}</h3>
            <p class="text-xs text-slate-400">Bao phủ <b>${res.pct}%</b> số từ trong kho • ${res.distinct} từ khác nhau khớp</p>
          </div>
          <button onclick="document.getElementById('cn-analysis').innerHTML=''" class="text-xs text-slate-400 hover:text-white">Đóng</button>
        </div>
        <div class="grid grid-cols-3 gap-2 text-center text-xs">
          <div class="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-2.5"><div class="text-lg font-extrabold text-emerald-400">${res.todayHits.length}</div>Từ học hôm nay</div>
          <div class="bg-sky-500/10 border border-sky-500/20 rounded-xl p-2.5"><div class="text-lg font-extrabold text-sky-400">${res.learnedHits.length}</div>Từ đã học</div>
          <div class="bg-amber-500/10 border border-amber-500/20 rounded-xl p-2.5"><div class="text-lg font-extrabold text-amber-400">${res.newB1Hits.length}</div>B1+ mới nên học</div>
        </div>
        <div class="flex flex-wrap gap-2 text-xs">
          ${res.todayHits.length ? `<button onclick='cnStudyIds(${JSON.stringify(res.todayHits.map(r => r.e.id))})' class="px-3 py-1.5 rounded-lg bg-emerald-600/25 text-emerald-200 font-semibold">Ôn từ học hôm nay</button>` : ''}
          ${res.learnedHits.length ? `<button onclick='cnStudyIds(${JSON.stringify(res.learnedHits.slice(0, 40).map(r => r.e.id))})' class="px-3 py-1.5 rounded-lg bg-sky-600/25 text-sky-200 font-semibold">Ôn từ đã học</button>` : ''}
          ${res.newB1Hits.length ? `<button onclick='cnStudyIds(${JSON.stringify(res.newB1Hits.map(r => r.e.id))})' class="px-3 py-1.5 rounded-lg bg-amber-600/25 text-amber-200 font-semibold">Học trước ${res.newB1Hits.length} từ mới</button>` : ''}
        </div>
        <div class="space-y-3">
          <div><div class="text-xs font-bold text-emerald-300 mb-1.5">Từ học hôm nay có trong phim</div><div class="grid sm:grid-cols-2 gap-2">${chipList(res.todayHits, 'emerald')}</div></div>
          <div><div class="text-xs font-bold text-sky-300 mb-1.5">Từ đã học có trong phim (tối đa 30)</div><div class="grid sm:grid-cols-2 gap-2">${chipList(res.learnedHits, 'sky')}</div></div>
          <div><div class="text-xs font-bold text-amber-300 mb-1.5">Từ B1+ mới hay gặp nhất</div><div class="grid sm:grid-cols-2 gap-2">${chipList(res.newB1Hits, 'amber')}</div></div>
        </div>
      </div>`;
  }

  function renderCinemaList() {
    const grid = document.getElementById('cn-list');
    if (!grid) return;
    const wMap = buildWordMap();
    const todaySet = getTodayLearnedSet();
    const learnedSet = getLearnedSet();
    const q = flt.q.trim().toLowerCase();

    const rows = MOVIES.map(m => ({ m, match: getMovieVocabMatches(m, wMap, todaySet, learnedSet) }))
      .filter(({ m, match }) => {
        if (flt.genre !== 'ALL' && !m.genres.includes(flt.genre)) return false;
        if (flt.lv !== '0' && String(m.lv) !== flt.lv) return false;
        if (flt.status && (st.status[m.id] || '') !== flt.status) return false;
        if (flt.match === 'TODAY' && match.todayWords.length === 0) return false;
        if (flt.match === 'LEARNED' && (match.todayWords.length + match.learnedWords.length) === 0) return false;
        if (q && !(m.title + ' ' + m.genres.join(' ') + ' ' + m.themes + ' ' + m.seed.join(' ')).toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => (b.match.todayWords.length * 10 + b.match.learnedWords.length) - (a.match.todayWords.length * 10 + a.match.learnedWords.length));

    const summary = document.getElementById('cn-summary');
    if (summary) {
      summary.textContent = `Từ học hôm nay: ${todaySet.size} • Tổng đã học: ${learnedSet.size} • Đang hiện: ${rows.length} phim`;
    }

    grid.innerHTML = rows.length ? rows.map(({ m, match }) => {
      const s = st.status[m.id] || '';
      const hlWords = [...match.todayWords, ...match.learnedWords].slice(0, 5);
      const fallbackWords = hlWords.length ? hlWords : match.newWords.slice(0, 5);
      const allIds = [...match.todayWords, ...match.learnedWords, ...match.newWords].map(w => w.id);
      return `
        <div class="bg-slate-900 border border-slate-800 hover:border-indigo-500/40 rounded-2xl p-4 flex flex-col justify-between gap-3 transition-colors">
          <div class="space-y-2">
            <div class="flex items-start justify-between gap-2">
              <div>
                <h3 class="font-bold text-white">${esc(m.title)} <span class="text-xs text-slate-500 font-normal">${m.year}</span></h3>
                <p class="text-[11px] text-slate-400 mt-0.5">${LV[m.lv]}${match.fromSrt ? ' • Đã phân tích .srt' : ''}</p>
              </div>
              <button onclick="cnCycle('${m.id}')" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold shrink-0 ${s ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-400 hover:text-white'}">${s ? ST[s] : '+ Danh sách'}</button>
            </div>

            <div class="flex flex-wrap gap-1">
              ${m.genres.map(g => `<span class="px-2 py-0.5 rounded-md bg-indigo-500/15 border border-indigo-500/25 text-indigo-200 text-[10px] font-semibold">${esc(g)}</span>`).join('')}
            </div>

            <p class="text-xs text-slate-300">Chủ đề: ${esc(m.themes)}</p>

            <!-- Matched Vocab Badges -->
            <div class="flex flex-wrap gap-1.5 text-[10px] font-bold">
              <span class="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300">Hôm nay: ${match.todayWords.length}</span>
              <span class="px-2 py-0.5 rounded bg-sky-500/15 text-sky-300">Đã học: ${match.learnedWords.length}</span>
              <span class="px-2 py-0.5 rounded bg-slate-800 text-slate-300">Mới: ${match.newWords.length}</span>
            </div>
            ${fallbackWords.length ? `<div class="flex flex-wrap gap-1 pt-0.5">
              ${fallbackWords.map(w => `<span class="px-1.5 py-0.5 rounded text-[10px] ${match.todayWords.includes(w) ? 'bg-emerald-500/20 text-emerald-200' : match.learnedWords.includes(w) ? 'bg-sky-500/20 text-sky-200' : 'bg-slate-950 border border-slate-800 text-slate-400'}">${esc(w.word)}</span>`).join('')}
            </div>` : ''}
          </div>

          <div class="flex flex-wrap gap-1.5 pt-2 border-t border-slate-800/80 text-xs font-semibold">
            <button onclick="cnWatchInVideoTab('${escJs(m.title)}')" class="px-3 py-1.5 rounded-lg bg-rose-600/25 hover:bg-rose-600/40 border border-rose-500/40 text-rose-200">▶ Xem clip</button>
            <a target="_blank" rel="noopener" href="https://www.justwatch.com/vn/search?q=${encodeURIComponent(m.title)}" class="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white">Nơi xem</a>
            <button onclick="cnPickSrt('${m.id}')" class="px-3 py-1.5 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-300">Phân tích .srt</button>
            ${allIds.length ? `<button onclick='cnStudyIds(${JSON.stringify(allIds.slice(0, 40))})' class="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300">Học từ</button>` : ''}
          </div>
        </div>`;
    }).join('') : '<div class="sm:col-span-2 text-center py-8 text-xs text-slate-400">Không có phim nào khớp bộ lọc.</div>';
  }

  window.renderCinema = function () {
    const root = document.getElementById('cinema-root');
    if (!root) return;
    if (!root.dataset.ready) {
      root.dataset.ready = 1;
      root.innerHTML = `
        <div class="max-w-6xl mx-auto space-y-5">
          <div class="bg-slate-900 border border-slate-800 rounded-3xl p-4 sm:p-5 space-y-3">
            <div class="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 class="text-base sm:text-lg font-bold text-white">🎬 Tìm Phim theo Thể loại & Từ vựng đã học</h2>
                <p class="text-xs text-slate-400 mt-0.5">Tự động ưu tiên phim chứa <b>từ vựng bạn học hôm nay</b> hoặc <b>đã học</b>. Nạp file <code>.srt</code> của phim bất kỳ để đối chiếu chính xác 100%.</p>
              </div>
              <span id="cn-summary" class="text-[11px] font-semibold text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 px-3 py-1.5 rounded-xl"></span>
            </div>
            <div class="flex flex-wrap gap-2 text-xs">
              <input oninput="cnFilter('q', this.value)" placeholder="Tìm tên phim, chủ đề, từ vựng..." class="flex-1 min-w-[160px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-emerald-500">
              <select onchange="cnFilter('genre', this.value)" class="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-slate-200">
                <option value="ALL">Tất cả thể loại</option>
                ${ALL_GENRES.map(g => `<option value="${esc(g)}">${esc(g)}</option>`).join('')}
              </select>
              <select onchange="cnFilter('lv', this.value)" class="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-slate-200">
                <option value="0">Mọi độ khó</option>
                <option value="1">Dễ (A2–B1)</option>
                <option value="2">Vừa (B1–B2)</option>
                <option value="3">Khó (B2–C1)</option>
              </select>
              <select onchange="cnFilter('match', this.value)" class="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-slate-200">
                <option value="ALL">Tất cả từ vựng</option>
                <option value="TODAY">Có từ học hôm nay</option>
                <option value="LEARNED">Có từ đã học</option>
              </select>
              <select onchange="cnFilter('status', this.value)" class="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-slate-200">
                <option value="">Mọi trạng thái</option>
                <option value="want">Muốn xem</option>
                <option value="watching">Đang xem</option>
                <option value="done">Đã xem</option>
              </select>
            </div>
            <input id="cn-srt-input" type="file" accept=".srt,.vtt,.txt" class="hidden">
          </div>
          <div id="cn-analysis"></div>
          <div id="cn-list" class="grid sm:grid-cols-2 lg:grid-cols-3 gap-4"></div>
        </div>`;

      document.getElementById('cn-srt-input').addEventListener('change', e => {
        const file = e.target.files[0]; e.target.value = '';
        if (!file || !activeMovieId) return;
        const rd = new FileReader();
        rd.onload = () => {
          const out = document.getElementById('cn-analysis');
          out.innerHTML = renderAnalysisBox(analyzeSrtForCinema(String(rd.result), activeMovieId));
          out.scrollIntoView({ behavior: 'smooth' });
          renderCinemaList();
        };
        rd.readAsText(file);
      });
    }
    renderCinemaList();
  };
})();
