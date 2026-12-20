// Tab "Luyện nói & Hát theo nhạc" (Speaking / Shadowing + Sing-Along Karaoke)
(function () {
  const SONGS = [
    {
      title: 'Count on Me', artist: 'Bruno Mars', lv: 'Dễ • A2',
      query: 'Bruno Mars Count on Me lyrics',
      lines: [
        'If you ever find yourself stuck in the middle of the sea',
        'I will sail the world to find you',
        'You can count on me like one two three',
        'I will be there and I know when I need it I can count on you'
      ]
    },
    {
      title: '7 Years', artist: 'Lukas Graham', lv: 'Vừa • B1',
      query: 'Lukas Graham 7 Years lyrics',
      lines: [
        'Once I was seven years old my mama told me',
        'Go make yourself some friends or you will be lonely',
        'It was a big big world but we thought we were bigger',
        'Soon we will be thirty years old'
      ]
    },
    {
      title: 'Lemon Tree', artist: 'Fools Garden', lv: 'Dễ • A2',
      query: 'Fools Garden Lemon Tree lyrics',
      lines: [
        'I am sitting here in the boring room',
        'It is just another rainy Sunday afternoon',
        'I am wasting my time I got nothing to do',
        'I am hanging around I am waiting for you'
      ]
    },
    {
      title: 'Perfect', artist: 'Ed Sheeran', lv: 'Vừa • B1',
      query: 'Ed Sheeran Perfect lyrics',
      lines: [
        'I found a love for me darling just dive right in',
        'And follow my lead I found a girl beautiful and sweet',
        'Baby I am dancing in the dark with you between my arms',
        'Listening to our favorite song when you said you looked a mess'
      ]
    },
    {
      title: 'Someone Like You', artist: 'Adele', lv: 'Vừa • B1–B2',
      query: 'Adele Someone Like You lyrics',
      lines: [
        'I heard that you are settled down that you found a girl',
        'Never mind I will find someone like you',
        'I wish nothing but the best for you too',
        'Do not forget me I beg I remember you said'
      ]
    },
    {
      title: 'Yesterday', artist: 'The Beatles', lv: 'Dễ • A2–B1',
      query: 'The Beatles Yesterday lyrics',
      lines: [
        'Yesterday all my troubles seemed so far away',
        'Now it looks as though they are here to stay',
        'Suddenly I am not half the man I used to be',
        'There is a shadow hanging over me'
      ]
    }
  ];

  let mode = 'speak'; // 'speak' | 'sing'
  let targetWord = null;
  let targetText = 'Daily practice helps you speak English clearly and confidently.';
  let activeSongIdx = 0;
  let activeLineIdx = 0;
  let spRec = null;
  let isListening = false;
  let spStats = { score: 0, count: 0 };

  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9'\s]/g, ' ').replace(/\s+/g, ' ').trim();

  function compareSpeech(target, spoken) {
    const tWords = norm(target).split(' ').filter(Boolean);
    const sSet = new Set(norm(spoken).split(' ').filter(Boolean));
    let matched = 0;
    const html = tWords.map(w => {
      const ok = sSet.has(w);
      if (ok) matched++;
      return `<span class="px-1.5 py-0.5 rounded-md ${ok ? 'bg-emerald-500/25 text-emerald-200 font-bold' : 'bg-rose-500/20 text-rose-300'}">${esc(w)}</span>`;
    }).join(' ');
    const pct = tWords.length ? Math.round(matched / tWords.length * 100) : 0;
    return { pct, matched, total: tWords.length, html };
  }

  function stopMic() {
    isListening = false;
    if (spRec) {
      try { spRec.onend = null; spRec.stop(); } catch (e) {}
      spRec = null;
    }
    const btn = document.getElementById('sp-mic-btn');
    if (btn) {
      btn.textContent = mode === 'sing' ? '🎙 Bắt đầu hát' : '🎙 Bắt đầu nói';
      btn.className = 'px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-bold transition-colors';
    }
  }

  window.spSwitchMode = function (m) {
    stopMic();
    mode = m;
    document.getElementById('sp-panel-speak')?.classList.toggle('hidden', m !== 'speak');
    document.getElementById('sp-panel-sing')?.classList.toggle('hidden', m !== 'sing');
    ['speak', 'sing'].forEach(k => {
      const b = document.getElementById('sp-tab-' + k);
      if (b) b.className = k === m
        ? 'px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-rose-600/25 border border-rose-500/50 text-rose-200'
        : 'px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-slate-800 border border-slate-700 text-slate-400 hover:text-white';
    });
    if (m === 'sing') renderSong();
  };

  window.spPickRandomWord = function (source) {
    if (!Array.isArray(allVocab) || !allVocab.length) return;
    let pool = allVocab;
    if (source === 'TODAY' && typeof appState === 'object' && appState.dailyStats) {
      const ids = new Set([...(appState.dailyStats.newIds || []), ...(appState.dailyStats.reviewIds || [])]);
      const tPool = allVocab.filter(w => ids.has(w.id));
      if (tPool.length) pool = tPool;
    } else if (source !== 'ALL') {
      const lPool = allVocab.filter(w => w.level === source);
      if (lPool.length) pool = lPool;
    }
    const w = pool[Math.floor(Math.random() * pool.length)];
    targetWord = w;
    targetText = (w.exampleEn && w.exampleEn.length > 8 && !w.exampleEn.startsWith('Try to use')) ? w.exampleEn : w.word;
    const tgtEl = document.getElementById('sp-target-text');
    const subEl = document.getElementById('sp-target-sub');
    const outEl = document.getElementById('sp-result');
    if (tgtEl) tgtEl.textContent = targetText;
    if (subEl) subEl.textContent = `${w.word} ${w.ipa || ''} (${w.level}) — ${w.meaning}`;
    if (outEl) outEl.innerHTML = '';
  };

  window.spSetCustomText = function (e) {
    if (e) e.preventDefault();
    const inp = document.getElementById('sp-custom-input');
    const val = (inp ? inp.value : '').trim();
    if (!val) return;
    targetWord = null;
    targetText = val;
    document.getElementById('sp-target-text').textContent = val;
    document.getElementById('sp-target-sub').textContent = 'Câu tự nhập';
    document.getElementById('sp-result').innerHTML = '';
  };

  window.spListenSample = function (rate = 0.95) {
    const txt = mode === 'sing' ? SONGS[activeSongIdx].lines[activeLineIdx] : targetText;
    if (typeof speakText === 'function' && txt) speakText(txt, rate);
  };

  window.spToggleMic = function () {
    if (isListening) { stopMic(); return; }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      if (typeof showToast === 'function') showToast('Trình duyệt chưa hỗ trợ nhận diện giọng nói (dùng Chrome/Cốc Cốc).', 'warning');
      return;
    }
    const expected = mode === 'sing' ? SONGS[activeSongIdx].lines[activeLineIdx] : targetText;
    const outEl = document.getElementById(mode === 'sing' ? 'sg-result' : 'sp-result');
    const btn = document.getElementById(mode === 'sing' ? 'sg-mic-btn' : 'sp-mic-btn');

    const rec = new SR();
    rec.lang = (typeof getEnAccent === 'function' ? getEnAccent() : 'en-US');
    rec.interimResults = true;
    rec.continuous = mode === 'sing';
    spRec = rec;
    isListening = true;
    if (btn) {
      btn.textContent = '⏹ Dừng nghe';
      btn.className = 'px-5 py-2.5 rounded-xl bg-amber-500 text-slate-950 text-sm font-bold animate-pulse';
    }

    rec.onresult = (ev) => {
      let full = '';
      for (let i = 0; i < ev.results.length; i++) {
        full += (full ? ' ' : '') + (ev.results[i][0]?.transcript || '');
      }
      const res = compareSpeech(expected, full);
      if (outEl) {
        outEl.innerHTML = `
          <div class="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-2 text-xs">
            <div class="flex items-center justify-between">
              <span class="text-slate-400">Bạn đã ${mode === 'sing' ? 'hát' : 'nói'}: <b class="text-white">“${esc(full)}”</b></span>
              <span class="px-2.5 py-1 rounded-full font-extrabold ${res.pct >= 75 ? 'bg-emerald-500/20 text-emerald-300' : res.pct >= 45 ? 'bg-amber-500/20 text-amber-300' : 'bg-rose-500/20 text-rose-300'}">${res.pct}% khớp</span>
            </div>
            <div class="flex flex-wrap gap-1.5 leading-relaxed pt-1">${res.html}</div>
          </div>`;
      }
      if (ev.results[ev.results.length - 1]?.isFinal) {
        if (res.pct >= 60 && typeof addXP === 'function') {
          const xp = res.pct >= 85 ? 12 : 6;
          addXP(xp);
          spStats.score += res.pct; spStats.count += 1;
          const stEl = document.getElementById('sp-stats');
          if (stEl) stEl.textContent = `Trung bình: ${Math.round(spStats.score / spStats.count)}% (${spStats.count} câu)`;
          if (typeof showToast === 'function') showToast(`Tuyệt vời! Độ khớp ${res.pct}% (+${xp} XP)`, 'success');
        }
        if (mode !== 'sing') stopMic();
      }
    };

    rec.onerror = (ev) => {
      stopMic();
      if (ev.error === 'not-allowed' && typeof showToast === 'function') {
        showToast('Hãy cấp quyền Micro trên trình duyệt để luyện nói/hát.', 'warning');
      }
    };
    rec.onend = () => { if (mode !== 'sing') stopMic(); };
    try { rec.start(); } catch (e) { stopMic(); }
  };

  window.sgSelectSong = function (idx) {
    stopMic();
    activeSongIdx = idx;
    activeLineIdx = 0;
    renderSong();
  };

  window.sgSelectLine = function (idx) {
    stopMic();
    activeLineIdx = idx;
    renderSong();
  };

  window.sgOpenSongInVideo = function (query) {
    switchTab('movies');
    setTimeout(() => {
      if (typeof window.mvYtSearchQuick === 'function') window.mvYtSearchQuick(query);
    }, 120);
  };

  function renderSong() {
    const song = SONGS[activeSongIdx];
    const listEl = document.getElementById('sg-song-list');
    const stageEl = document.getElementById('sg-stage');
    if (listEl) {
      listEl.innerHTML = SONGS.map((s, i) => `
        <button onclick="sgSelectSong(${i})" class="w-full text-left p-3 rounded-xl border transition-colors ${i === activeSongIdx ? 'bg-rose-600/20 border-rose-500/40 text-white' : 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800'}">
          <div class="text-xs font-bold">${esc(s.title)}</div>
          <div class="text-[11px] text-slate-400">${esc(s.artist)} • ${esc(s.lv)}</div>
        </button>`).join('');
    }
    if (stageEl && song) {
      stageEl.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div>
            <h3 class="text-lg font-extrabold text-white">${esc(song.title)}</h3>
            <p class="text-xs text-slate-400">${esc(song.artist)} • ${esc(song.lv)}</p>
          </div>
          <button onclick="sgOpenSongInVideo('${esc(song.query).replace(/'/g, "\\'")}')" class="px-3.5 py-2 rounded-xl bg-rose-600/25 hover:bg-rose-600/40 border border-rose-500/40 text-rose-200 text-xs font-bold">▶ Mở MV/Karaoke trong tab Video</button>
        </div>
        <div class="space-y-1.5">
          ${song.lines.map((ln, i) => `
            <button onclick="sgSelectLine(${i})" class="w-full text-left px-3.5 py-2.5 rounded-xl text-sm transition-all ${i === activeLineIdx ? 'bg-emerald-500/20 border-l-4 border-emerald-400 text-white font-bold' : 'bg-slate-950 text-slate-400 hover:text-slate-200'}">
              ${esc(ln)}
            </button>`).join('')}
        </div>
        <div class="flex flex-wrap items-center gap-2 pt-2">
          <button onclick="spListenSample(0.85)" class="px-4 py-2.5 rounded-xl bg-indigo-600/25 hover:bg-indigo-600/40 border border-indigo-500/40 text-indigo-200 text-sm font-semibold">🔊 Nghe mẫu câu hát</button>
          <button id="sg-mic-btn" onclick="spToggleMic()" class="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-bold">🎙 Bắt đầu hát</button>
        </div>
        <div id="sg-result"></div>`;
    }
  }

  window.renderSpeaking = function () {
    const root = document.getElementById('speaking-root');
    if (!root) return;
    if (!root.dataset.ready) {
      root.dataset.ready = 1;
      root.innerHTML = `
        <div class="max-w-5xl mx-auto space-y-5">
          <div class="bg-slate-900 border border-slate-800 rounded-3xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 class="text-base sm:text-lg font-bold text-white">🎙 Luyện nói (Shadowing) & Hát theo nhạc</h2>
              <p class="text-xs text-slate-400 mt-0.5">Chấm điểm phát âm từng từ theo thời gian thực qua Web Speech API (khuyên dùng Chrome / Cốc Cốc).</p>
            </div>
            <div class="flex items-center gap-2">
              <button id="sp-tab-speak" onclick="spSwitchMode('speak')" class="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-rose-600/25 border border-rose-500/50 text-rose-200">Luyện nói</button>
              <button id="sp-tab-sing" onclick="spSwitchMode('sing')" class="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-slate-800 border border-slate-700 text-slate-400">Hát theo nhạc</button>
            </div>
          </div>

          <!-- Speaking Panel -->
          <div id="sp-panel-speak" class="bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div class="flex flex-wrap gap-1.5">
                <button onclick="spPickRandomWord('TODAY')" class="px-3 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 font-semibold">Từ học hôm nay</button>
                <button onclick="spPickRandomWord('A1-A2')" class="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-200">A1–A2</button>
                <button onclick="spPickRandomWord('B1-B2')" class="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-200">B1–B2</button>
                <button onclick="spPickRandomWord('C1-C2')" class="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-200">C1–C2</button>
                <button onclick="spPickRandomWord('EXT')" class="px-3 py-1.5 rounded-lg bg-sky-500/20 text-sky-300">Mở rộng</button>
              </div>
              <span id="sp-stats" class="text-slate-400 font-semibold"></span>
            </div>

            <div class="bg-slate-950 border border-slate-800 rounded-2xl p-5 text-center space-y-2">
              <div id="sp-target-text" class="text-xl sm:text-2xl font-extrabold text-white leading-relaxed">${esc(targetText)}</div>
              <div id="sp-target-sub" class="text-xs text-emerald-400">Bấm "Nghe mẫu", sau đó bấm "Bắt đầu nói" để chấm điểm</div>
            </div>

            <div class="flex flex-wrap items-center justify-center gap-2.5">
              <button onclick="spListenSample(1)" class="px-4 py-2.5 rounded-xl bg-indigo-600/25 hover:bg-indigo-600/40 border border-indigo-500/40 text-indigo-200 text-sm font-semibold">🔊 Nghe mẫu (1x)</button>
              <button onclick="spListenSample(0.7)" class="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-semibold">🐢 Chậm (0.7x)</button>
              <button id="sp-mic-btn" onclick="spToggleMic()" class="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-bold">🎙 Bắt đầu nói</button>
            </div>

            <div id="sp-result"></div>

            <form onsubmit="spSetCustomText(event)" class="flex gap-2 pt-3 border-t border-slate-800">
              <input id="sp-custom-input" type="text" placeholder="Hoặc tự nhập câu tiếng Anh bất kỳ để luyện nói..." class="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-emerald-500">
              <button type="submit" class="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold">Dùng câu này</button>
            </form>
          </div>

          <!-- Sing-Along Panel -->
          <div id="sp-panel-sing" class="hidden grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div class="lg:col-span-4 bg-slate-900 border border-slate-800 rounded-3xl p-4 space-y-2">
              <h3 class="text-xs font-bold text-slate-300 uppercase tracking-wider px-1">Chọn bài hát tiếng Anh dễ hát</h3>
              <div id="sg-song-list" class="space-y-1.5"></div>
            </div>
            <div id="sg-stage" class="lg:col-span-8 bg-slate-900 border border-slate-800 rounded-3xl p-5 space-y-4"></div>
          </div>
        </div>`;
      renderSong();
    }
  };
})();
