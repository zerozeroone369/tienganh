// Bảng 44 âm IPA tiếng Anh tương tác — Song song chuẩn Anh–Anh (UK) & Anh–Mỹ (US) + Mini-Quiz
(function () {
  const IPA_DATA = [
    // 12 Monophthongs (Nguyên âm đơn)
    { sym:'/iː/', cat:'mono', tip:'"i" dài, kéo căng khóe miệng như đang cười', ex:'see', exIpa:'/siː/', exIpaUs:'/siː/', vi:'nhìn thấy' },
    { sym:'/ɪ/', cat:'mono', tip:'"i" ngắn, thả lỏng miệng, phát âm nhanh', ex:'sit', exIpa:'/sɪt/', exIpaUs:'/sɪt/', vi:'ngồi' },
    { sym:'/ʊ/', cat:'mono', tip:'"u" ngắn, môi hơi tròn, thả lỏng', ex:'good', exIpa:'/ɡʊd/', exIpaUs:'/ɡʊd/', vi:'tốt' },
    { sym:'/uː/', cat:'mono', tip:'"u" dài, chu môi tròn rõ ràng', ex:'food', exIpa:'/fuːd/', exIpaUs:'/fuːd/', vi:'thức ăn' },
    { sym:'/e/', cat:'mono', tip:'"e" ngắn, mở miệng vừa phải', ex:'bed', exIpa:'/bed/', exIpaUs:'/bɛd/', vi:'cái giường' },
    { sym:'/ə/', cat:'mono', tip:'âm ơ lướt nhẹ (schwa), rất phổ biến', ex:'about', exIpa:'/əˈbaʊt/', exIpaUs:'/əˈbaʊt/', vi:'về' },
    { sym:'/ɜː/', cat:'mono', tip:'"ơ" dài, lưỡi đặt giữa (Mỹ có uốn lưỡi /r/)', ex:'bird', exIpa:'/bɜːd/', exIpaUs:'/bɝːd/', vi:'con chim' },
    { sym:'/ɔː/', cat:'mono', tip:'"o" dài, tròn môi (Mỹ có /r/ cuối trong "door")', ex:'door', exIpa:'/dɔː/', exIpaUs:'/dɔːr/', vi:'cánh cửa' },
    { sym:'/æ/', cat:'mono', tip:'lai giữa "a" và "e", mở rộng hàm', ex:'cat', exIpa:'/kæt/', exIpaUs:'/kæt/', vi:'con mèo' },
    { sym:'/ʌ/', cat:'mono', tip:'"ă" ngắn, bật dứt khoát từ cổ họng', ex:'cup', exIpa:'/kʌp/', exIpaUs:'/kʌp/', vi:'cái cốc' },
    { sym:'/ɑː/', cat:'mono', tip:'"a" dài, mở miệng to (Mỹ có /r/ cuối trong "car")', ex:'car', exIpa:'/kɑː/', exIpaUs:'/kɑːr/', vi:'xe hơi' },
    { sym:'/ɒ/', cat:'mono', tip:'Anh–Anh tròn môi /ɒ/, Anh–Mỹ mở hàm gần /ɑː/', ex:'hot', exIpa:'/hɒt/', exIpaUs:'/hɑːt/', vi:'nóng' },

    // 8 Diphthongs (Nguyên âm đôi)
    { sym:'/ɪə/', cat:'diph', tip:'trượt từ /ɪ/ sang /ə/ (Mỹ đọc /ɪr/)', ex:'here', exIpa:'/hɪə/', exIpaUs:'/hɪr/', vi:'ở đây' },
    { sym:'/eɪ/', cat:'diph', tip:'trượt từ /e/ sang /ɪ/ (gần giống "ây")', ex:'day', exIpa:'/deɪ/', exIpaUs:'/deɪ/', vi:'ngày' },
    { sym:'/ʊə/', cat:'diph', tip:'hiện nay đa số từ điển UK/US đọc /tɔː(r)/ hoặc /tʊr/', ex:'tour', exIpa:'/tʊə/ ~ /tɔː/', exIpaUs:'/tʊr/', vi:'chuyến đi' },
    { sym:'/ɔɪ/', cat:'diph', tip:'trượt từ /ɔ/ sang /ɪ/ ("oi")', ex:'boy', exIpa:'/bɔɪ/', exIpaUs:'/bɔɪ/', vi:'cậu bé' },
    { sym:'/əʊ/', cat:'diph', tip:'Anh–Anh trượt /əʊ/, Anh–Mỹ trượt tròn môi /oʊ/', ex:'go', exIpa:'/ɡəʊ/', exIpaUs:'/ɡoʊ/', vi:'đi' },
    { sym:'/eə/', cat:'diph', tip:'trượt từ /e/ sang /ə/ (Mỹ đọc /er/)', ex:'hair', exIpa:'/heə/', exIpaUs:'/her/', vi:'tóc' },
    { sym:'/aɪ/', cat:'diph', tip:'trượt từ /a/ sang /ɪ/ ("ai")', ex:'my', exIpa:'/maɪ/', exIpaUs:'/maɪ/', vi:'của tôi' },
    { sym:'/aʊ/', cat:'diph', tip:'trượt từ /a/ sang /ʊ/ ("au")', ex:'now', exIpa:'/naʊ/', exIpaUs:'/naʊ/', vi:'bây giờ' },

    // 24 Consonants (Phụ âm)
    { sym:'/p/', cat:'cons', voice:'Vô thanh', tip:'mím hai môi, bật hơi mạnh không rung cổ', ex:'pen', exIpa:'/pen/', exIpaUs:'/pɛn/', vi:'bút mực' },
    { sym:'/b/', cat:'cons', voice:'Hữu thanh', tip:'mím hai môi, bật âm có rung cổ họng', ex:'book', exIpa:'/bʊk/', exIpaUs:'/bʊk/', vi:'quyển sách' },
    { sym:'/t/', cat:'cons', voice:'Vô thanh', tip:'đầu lưỡi chạm nướu trên, bật hơi gọn', ex:'time', exIpa:'/taɪm/', exIpaUs:'/taɪm/', vi:'thời gian' },
    { sym:'/d/', cat:'cons', voice:'Hữu thanh', tip:'giống /t/ nhưng rung dây thanh quản', ex:'dog', exIpa:'/dɒɡ/', exIpaUs:'/dɑːɡ/', vi:'con chó' },
    { sym:'/tʃ/', cat:'cons', voice:'Vô thanh', tip:'gần giống "ch" tiếng Việt, bật hơi', ex:'chair', exIpa:'/tʃeə/', exIpaUs:'/tʃer/', vi:'cái ghế' },
    { sym:'/dʒ/', cat:'cons', voice:'Hữu thanh', tip:'giống /tʃ/ nhưng rung cổ ("dʒ")', ex:'job', exIpa:'/dʒɒb/', exIpaUs:'/dʒɑːb/', vi:'công việc' },
    { sym:'/k/', cat:'cons', voice:'Vô thanh', tip:'cuống lưỡi bật hơi, không rung cổ', ex:'key', exIpa:'/kiː/', exIpaUs:'/kiː/', vi:'chìa khóa' },
    { sym:'/ɡ/', cat:'cons', voice:'Hữu thanh', tip:'cuống lưỡi giống /k/, có rung cổ', ex:'game', exIpa:'/ɡeɪm/', exIpaUs:'/ɡeɪm/', vi:'trò chơi' },
    { sym:'/f/', cat:'cons', voice:'Vô thanh', tip:'răng trên chạm môi dưới, thổi hơi', ex:'fish', exIpa:'/fɪʃ/', exIpaUs:'/fɪʃ/', vi:'con cá' },
    { sym:'/v/', cat:'cons', voice:'Hữu thanh', tip:'răng trên chạm môi dưới, rung cổ', ex:'very', exIpa:'/ˈver.i/', exIpaUs:'/ˈvɛr.i/', vi:'rất' },
    { sym:'/θ/', cat:'cons', voice:'Vô thanh', tip:'đặt đầu lưỡi giữa hai hàm răng, thổi hơi', ex:'think', exIpa:'/θɪŋk/', exIpaUs:'/θɪŋk/', vi:'suy nghĩ' },
    { sym:'/ð/', cat:'cons', voice:'Hữu thanh', tip:'lưỡi giữa hai răng giống /θ/, rung cổ', ex:'this', exIpa:'/ðɪs/', exIpaUs:'/ðɪs/', vi:'này' },
    { sym:'/s/', cat:'cons', voice:'Vô thanh', tip:'khép nhẹ răng, xì hơi qua khe răng', ex:'sun', exIpa:'/sʌn/', exIpaUs:'/sʌn/', vi:'mặt trời' },
    { sym:'/z/', cat:'cons', voice:'Hữu thanh', tip:'giống /s/ nhưng rung cổ như tiếng ong', ex:'zoo', exIpa:'/zuː/', exIpaUs:'/zuː/', vi:'sở thú' },
    { sym:'/ʃ/', cat:'cons', voice:'Vô thanh', tip:'tròn môi, thổi hơi "shh"', ex:'she', exIpa:'/ʃiː/', exIpaUs:'/ʃiː/', vi:'cô ấy' },
    { sym:'/ʒ/', cat:'cons', voice:'Hữu thanh', tip:'giống /ʃ/ nhưng rung dây thanh quản', ex:'vision', exIpa:'/ˈvɪʒ.ən/', exIpaUs:'/ˈvɪʒ.ən/', vi:'tầm nhìn' },
    { sym:'/m/', cat:'cons', voice:'Hữu thanh', tip:'ngậm môi, âm thoát qua mũi', ex:'map', exIpa:'/mæp/', exIpaUs:'/mæp/', vi:'bản đồ' },
    { sym:'/n/', cat:'cons', voice:'Hữu thanh', tip:'đầu lưỡi chạm nướu trên, âm qua mũi', ex:'name', exIpa:'/neɪm/', exIpaUs:'/neɪm/', vi:'tên' },
    { sym:'/ŋ/', cat:'cons', voice:'Hữu thanh', tip:'cuống lưỡi nâng lên như âm "ng"', ex:'sing', exIpa:'/sɪŋ/', exIpaUs:'/sɪŋ/', vi:'hát' },
    { sym:'/h/', cat:'cons', voice:'Vô thanh', tip:'thở nhẹ hơi từ họng (như hà hơi)', ex:'hat', exIpa:'/hæt/', exIpaUs:'/hæt/', vi:'cái mũ' },
    { sym:'/l/', cat:'cons', voice:'Hữu thanh', tip:'đầu lưỡi chạm nướu trên, hơi thoát 2 bên', ex:'love', exIpa:'/lʌv/', exIpaUs:'/lʌv/', vi:'tình yêu' },
    { sym:'/r/', cat:'cons', voice:'Hữu thanh', tip:'cong nhẹ đầu lưỡi về sau, không chạm vòm', ex:'red', exIpa:'/red/', exIpaUs:'/rɛd/', vi:'màu đỏ' },
    { sym:'/w/', cat:'cons', voice:'Hữu thanh', tip:'chu môi tròn như /u/ rồi mở nhanh', ex:'water', exIpa:'/ˈwɔː.tər/', exIpaUs:'/ˈwɑː.t̬ɚ/', vi:'nước (Mỹ đọc flap-t)' },
    { sym:'/j/', cat:'cons', voice:'Hữu thanh', tip:'giống âm "i/y" trượt nhanh sang nguyên âm', ex:'yes', exIpa:'/jes/', exIpaUs:'/jɛs/', vi:'đúng/có' }
  ];

  let activeCat = 'all';
  let quizTarget = null;
  let quizScore = 0;
  let quizAnswered = false;

  function getAccent() {
    return (window.lexiAudio && window.lexiAudio.getEnAccent()) || 'en-US';
  }

  function speakIpaEx(word, rate = 1, accentOverride = null) {
    if (window.lexiAudio) window.lexiAudio.speakEn(word, rate, accentOverride);
    else if (typeof speakText === 'function') speakText(word, rate);
  }

  const IPA_TTS_HINTS = {
    '/iː/':'ee', '/ɪ/':'ih', '/ʊ/':'oo', '/uː/':'ooh', '/e/':'eh',
    '/ə/':'uh', '/ɜː/':'err', '/ɔː/':'aw', '/æ/':'ah', '/ʌ/':'uh',
    '/ɑː/':'ah', '/ɒ/':'o', '/eɪ/':'ay', '/aɪ/':'eye', '/ɔɪ/':'oy',
    '/aʊ/':'ow', '/əʊ/':'oh', '/ʊə/':'oo uh', '/ɪə/':'eer',
    '/eə/':'air', '/p/':'puh', '/b/':'buh', '/t/':'tuh', '/d/':'duh',
    '/k/':'kuh', '/ɡ/':'guh', '/f/':'fuh', '/v/':'vuh', '/s/':'sss',
    '/z/':'zzz', '/m/':'mmm', '/n/':'nnn', '/l/':'lll', '/r/':'rrr',
    '/h/':'huh', '/w/':'wuh', '/j/':'yuh', '/tʃ/':'chuh', '/dʒ/':'juh',
    '/θ/':'thuh', '/ð/':'the', '/ʃ/':'shh', '/ʒ/':'zh', '/ŋ/':'ng'
  };

  function speakIpaSymbol(sym, rate = 1) {
    const hint = IPA_TTS_HINTS[sym] || String(sym).replace(/[\/ː]/g, '').trim();
    speakIpaEx(hint, rate, getAccent());
  }

  window.ipaFilter = function (cat) {
    activeCat = cat;
    ['all', 'mono', 'diph', 'cons'].forEach(c => {
      const b = document.getElementById('ipa-f-' + c);
      if (b) b.className = c === cat
        ? 'px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-600/30 border border-indigo-500/50 text-indigo-200'
        : 'px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-800 border border-slate-700 text-slate-400 hover:text-white';
    });
    renderGrid();
  };

  window.ipaPlay = function (word, rate, accentOverride) {
    speakIpaEx(word, rate, accentOverride || null);
  };

  window.ipaPlaySymbol = function (sym, rate) {
    speakIpaSymbol(sym, rate || 1);
  };

  window.ipaPracticeSpeak = function (word) {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      if (typeof showToast === 'function') showToast('Trình duyệt chưa hỗ trợ thu giọng nói.', 'warning');
      return;
    }
    const accent = getAccent();
    const rec = new SR();
    rec.lang = accent;
    rec.onresult = (e) => {
      const got = (e.results[0]?.[0]?.transcript || '').trim().toLowerCase();
      const ok = got.includes(word.toLowerCase());
      if (typeof showToast === 'function') {
        showToast(ok ? `Chuẩn (${accent === 'en-GB' ? 'UK' : 'US'})! Bạn đọc "${got}" khớp với "${word}" (+5 XP)` : `Bạn đọc "${got}" — thử lại "${word}" nhé!`, ok ? 'success' : 'warning');
      }
      if (ok && typeof addXP === 'function') addXP(5);
    };
    if (typeof showToast === 'function') showToast(`Đang nghe (${accent === 'en-GB' ? 'Anh–Anh' : 'Anh–Mỹ'})... hãy đọc "${word}"`, 'info');
    rec.start();
  };

  window.ipaNewQuiz = function () {
    quizAnswered = false;
    const pool = activeCat === 'all' ? IPA_DATA : IPA_DATA.filter(x => x.cat === activeCat);
    quizTarget = pool[Math.floor(Math.random() * pool.length)];
    const distractors = [];
    while (distractors.length < 3) {
      const pick = pool[Math.floor(Math.random() * pool.length)];
      if (pick.sym !== quizTarget.sym && !distractors.some(d => d.sym === pick.sym)) distractors.push(pick);
    }
    const opts = [quizTarget, ...distractors].sort(() => Math.random() - 0.5);
    const accent = getAccent();
    const box = document.getElementById('ipa-quiz-box');
    if (!box) return;
    box.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="text-sm font-bold text-white">Luyện nghe đoán âm IPA (${accent === 'en-GB' ? 'UK' : 'US'}) <span class="text-xs text-emerald-400 ml-2">Điểm: ${quizScore}</span></div>
        <div class="flex gap-2">
          <button onclick="ipaPlay('${quizTarget.ex}', 0.85, 'en-GB')" class="px-2.5 py-1.5 rounded-lg bg-sky-500/20 border border-sky-500/40 text-sky-200 text-xs font-semibold">🇬🇧 UK</button>
          <button onclick="ipaPlay('${quizTarget.ex}', 0.85, 'en-US')" class="px-2.5 py-1.5 rounded-lg bg-indigo-500/20 border border-indigo-500/40 text-indigo-200 text-xs font-semibold">🇺🇸 US</button>
          <button onclick="ipaNewQuiz()" class="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-200 text-xs font-semibold">Câu mới →</button>
        </div>
      </div>
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
        ${opts.map(o => `<button onclick="ipaAnswerQuiz('${o.sym}', this)" class="ipa-q-btn py-3 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-700 text-lg font-extrabold text-white">${o.sym}</button>`).join('')}
      </div>
      <div id="ipa-quiz-fb" class="text-xs text-slate-400">Nghe âm và chọn ký hiệu IPA đúng.</div>
    `;
    speakIpaEx(quizTarget.ex, 0.85);
  };

  window.ipaAnswerQuiz = function (sym, btn) {
    if (quizAnswered || !quizTarget) return;
    quizAnswered = true;
    const ok = sym === quizTarget.sym;
    if (ok) { quizScore += 10; if (typeof addXP === 'function') addXP(5); }
    document.querySelectorAll('.ipa-q-btn').forEach(b => {
      b.disabled = true;
      if (b.textContent === quizTarget.sym) b.className = 'ipa-q-btn py-3 rounded-xl bg-emerald-500/20 border border-emerald-500 text-lg font-extrabold text-emerald-300';
      else if (b === btn && !ok) b.className = 'ipa-q-btn py-3 rounded-xl bg-rose-500/20 border border-rose-500 text-lg font-extrabold text-rose-300';
    });
    const fb = document.getElementById('ipa-quiz-fb');
    if (fb) fb.innerHTML = `<span class="${ok ? 'text-emerald-300 font-bold' : 'text-rose-300 font-bold'}">${ok ? 'Chính xác! +5 XP' : 'Chưa đúng!'}</span> Từ mẫu: <b>${quizTarget.ex}</b> (UK ${quizTarget.exIpa} • US ${quizTarget.exIpaUs}) — ${quizTarget.vi}.`;
  };

  function renderGrid() {
    const grid = document.getElementById('ipa-grid');
    if (!grid) return;
    const accent = getAccent();
    const items = activeCat === 'all' ? IPA_DATA : IPA_DATA.filter(x => x.cat === activeCat);
    const catColor = { mono:'emerald', diph:'amber', cons:'indigo' };
    const catLabel = { mono:'Nguyên âm đơn', diph:'Nguyên âm đôi', cons:'Phụ âm' };
    grid.innerHTML = items.map(it => {
      const col = catColor[it.cat];
      const differs = it.exIpa !== it.exIpaUs;
      return `
        <div class="bg-slate-900 border border-slate-800 hover:border-${col}-500/50 rounded-2xl p-3.5 space-y-2 transition-colors">
          <div class="flex items-start justify-between gap-2">
            <div>
              <div class="text-2xl font-extrabold text-${col}-300 leading-none">${it.sym}</div>
              <div class="text-[10px] text-slate-400 mt-1">${catLabel[it.cat]}${it.voice ? ' • ' + it.voice : ''}</div>
            </div>
            <div class="flex gap-1">
              <button onclick="ipaPlaySymbol('${it.sym}', 0.95)" class="px-2 py-1 rounded-lg bg-${col}-500/15 hover:bg-${col}-500/30 text-${col}-200 text-xs font-semibold" title="Nghe âm mục tiêu ${it.sym}">🔊</button>
              <button onclick="ipaPlaySymbol('${it.sym}', 0.55)" class="px-1.5 py-1 rounded-lg bg-slate-800 text-slate-300 text-[10px] font-bold" title="Nghe chậm âm mục tiêu ${it.sym}">0.6x</button>
              <button onclick="ipaPracticeSpeak('${it.ex}')" class="px-2 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 text-rose-200 text-xs" title="Đọc thử bằng mic">🎙</button>
            </div>
          </div>
          <div class="bg-slate-950 rounded-xl px-2.5 py-2 text-xs space-y-1">
            <div class="flex items-center justify-between gap-1">
              <span class="font-bold text-white">${it.ex}</span>
              <span class="text-slate-400 text-[11px] truncate">${it.vi}</span>
            </div>
            <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
              <button onclick="ipaPlay('${it.ex}', 0.9, 'en-GB')" class="px-1.5 py-0.5 rounded border transition-colors ${accent === 'en-GB' ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-200 font-bold' : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'}" title="Nghe giọng Anh–Anh (UK)">
                UK ${it.exIpa}
              </button>
              ${differs ? `
                <button onclick="ipaPlay('${it.ex}', 0.9, 'en-US')" class="px-1.5 py-0.5 rounded border transition-colors ${accent === 'en-US' ? 'bg-indigo-500/20 border-indigo-500/50 text-indigo-200 font-bold' : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'}" title="Nghe giọng Anh–Mỹ (US)">
                  US ${it.exIpaUs}
                </button>` : ''}
            </div>
          </div>
          <p class="text-[11px] text-slate-400 leading-snug">${it.tip}</p>
          <div class="flex items-center gap-1.5 pt-0.5 text-[10px] text-slate-500">
            <span>So sánh:</span>
            <button onclick="openCompareWord('${it.ex}', 'cambridge')" class="text-slate-400 hover:text-emerald-300 underline">Cambridge</button>
            <span>•</span>
            <button onclick="openCompareWord('${it.ex}', 'oxford')" class="text-slate-400 hover:text-sky-300 underline">Oxford</button>
            <span>•</span>
            <button onclick="openCompareWord('${it.ex}', 'forvo')" class="text-slate-400 hover:text-amber-300 underline">Forvo</button>
          </div>
        </div>`;
    }).join('');
  }

  window.addEventListener('lexigram-accent-change', () => {
    const root = document.getElementById('ipa-root');
    if (root && root.dataset.ready) renderGrid();
  });

  window.renderIPA = function () {
    const root = document.getElementById('ipa-root');
    if (!root) return;
    if (!root.dataset.ready) {
      root.dataset.ready = 1;
      root.innerHTML = `
        <div class="max-w-6xl mx-auto space-y-5">
          <div class="bg-slate-900 border border-slate-800 rounded-3xl p-4 sm:p-5 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 class="text-base sm:text-lg font-bold text-white">Bảng 44 âm IPA Tiếng Anh (Chuẩn song song UK &amp; US)</h2>
                <p class="text-xs text-slate-400 mt-0.5">Bấm nhãn <b>UK / US</b> để nghe đúng giọng tương ứng (MP3 chuẩn Youdao/Google TTS), bấm <b>0.6x</b> để nghe chậm, hoặc mở <b>Cambridge / Oxford / Forvo</b> để đối chiếu người bản xứ.</p>
              </div>
              <div class="flex flex-wrap items-center gap-1.5">
                <div class="flex items-center bg-slate-950 border border-slate-700 rounded-xl p-0.5 mr-1">
                  <button data-accent-btn="en-GB" onclick="setEnAccent('en-GB')" class="px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${getAccent() === 'en-GB' ? 'bg-emerald-500/25 text-emerald-200 border-emerald-500/50' : 'text-slate-400 border-transparent'}">🇬🇧 UK</button>
                  <button data-accent-btn="en-US" onclick="setEnAccent('en-US')" class="px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${getAccent() === 'en-US' ? 'bg-emerald-500/25 text-emerald-200 border-emerald-500/50' : 'text-slate-400 border-transparent'}">🇺🇸 US</button>
                </div>
                <button id="ipa-f-all" onclick="ipaFilter('all')" class="px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-600/30 border border-indigo-500/50 text-indigo-200">Tất cả (44)</button>
                <button id="ipa-f-mono" onclick="ipaFilter('mono')" class="px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-800 border border-slate-700 text-slate-400">Nguyên âm đơn (12)</button>
                <button id="ipa-f-diph" onclick="ipaFilter('diph')" class="px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-800 border border-slate-700 text-slate-400">Nguyên âm đôi (8)</button>
                <button id="ipa-f-cons" onclick="ipaFilter('cons')" class="px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-800 border border-slate-700 text-slate-400">Phụ âm (24)</button>
              </div>
            </div>
          </div>

          <div id="ipa-quiz-box" class="bg-slate-900 border border-indigo-500/30 rounded-2xl p-4 space-y-2">
            <div class="flex items-center justify-between">
              <span class="text-sm font-bold text-white">Luyện nghe đoán âm IPA (UK &amp; US)</span>
              <button onclick="ipaNewQuiz()" class="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold">Bắt đầu thử thách</button>
            </div>
          </div>

          <div id="ipa-grid" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"></div>
        </div>`;
      renderGrid();
    }
  };
})();
