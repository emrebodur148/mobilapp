(() => {
  'use strict';

  const $ = (s) => document.querySelector(s);
  const KEY = 'ox3000.v1';
  const CHUNK = 250;      // "Kelime grubu" başına kelime sayısı
  const LEARNED_AT = 3;   // Üst üste bu kadar doğru bilinirse "öğrenildi" sayılır

  let WORDS = [];         // [[en, tr], ...]
  let state = load();
  let current = null;     // şu an sorulan kelime [en, tr]
  let last = null;
  let answered = false;
  let timer = null;
  const session = { c: 0, w: 0, streak: 0 };

  // ---------- Kayıt ----------
  function load() {
    const def = { stats: {}, mode: 'en-tr', set: 'all', speakAuto: false };
    try {
      return Object.assign(def, JSON.parse(localStorage.getItem(KEY) || '{}'));
    } catch (e) {
      return def;
    }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* dolu/özel mod */ }
  }
  function stat(en) {
    return state.stats[en] || (state.stats[en] = { c: 0, w: 0, s: 0 });
  }
  const isLearned = (en) => (state.stats[en] ? state.stats[en].s >= LEARNED_AT : false);

  // ---------- Kelime havuzu ----------
  function pool() {
    if (state.set === 'wrong') {
      const p = WORDS.filter(([en]) => state.stats[en] && state.stats[en].w > 0 && !isLearned(en));
      if (p.length) return p;
      return WORDS;
    }
    if (state.set.startsWith('c')) {
      const i = parseInt(state.set.slice(1), 10);
      return WORDS.slice(i * CHUNK, (i + 1) * CHUNK);
    }
    return WORDS;
  }

  function pickNext() {
    const p = pool();
    const weights = p.map(([en]) => {
      const s = state.stats[en];
      if (!s) return 3;                       // hiç sorulmamış
      if (s.s >= LEARNED_AT) return 0.4;      // öğrenilmiş: nadiren
      return 3 + Math.min(s.w, 5) * 2;        // yanlış yapılan: sık
    });
    let total = 0;
    weights.forEach((w, i) => { if (p[i] !== last) total += w; });
    let r = Math.random() * total;
    for (let i = 0; i < p.length; i++) {
      if (p[i] === last) continue;
      r -= weights[i];
      if (r <= 0) return p[i];
    }
    return p[0];
  }

  function distractors(correct, idx) {
    const p = pool().length >= 12 ? pool() : WORDS;
    const out = new Set([correct[idx]]);
    const res = [];
    let guard = 0;
    while (res.length < 3 && guard++ < 200) {
      const w = p[(Math.random() * p.length) | 0];
      if (!out.has(w[idx])) { out.add(w[idx]); res.push(w[idx]); }
    }
    return res;
  }

  const shuffle = (a) => {
    for (let i = a.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  // ---------- Ses ----------
  function speak(text) {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    u.rate = 0.9;
    window.speechSynthesis.speak(u);
  }

  // ---------- Soru ekranı ----------
  function show(el, on) { el.hidden = !on; }

  function nextQuestion() {
    clearTimeout(timer);
    answered = false;
    current = pickNext();
    const [en, tr] = current;
    const mode = state.mode;

    const promptText = mode === 'en-tr' || mode === 'kart' ? en : tr;
    const promptEl = $('#prompt');
    promptEl.textContent = promptText;
    promptEl.classList.toggle('long', promptText.length > 22);
    $('#hint').textContent =
      mode === 'en-tr' ? 'Türkçesi nedir?' :
      mode === 'kart' ? 'Anlamını biliyor musun?' :
      mode === 'tr-en' ? 'İngilizcesi nedir?' : 'İngilizcesini yaz';
    const rv = $('#reveal');
    rv.hidden = true;
    rv.textContent = '';

    // ses butonu sadece İngilizce kelime görünürken veya cevap verilince anlamlı
    show($('#speak'), mode === 'en-tr' || mode === 'kart');

    const opts = $('#options');
    opts.innerHTML = '';
    show(opts, false);
    show($('#typeForm'), false);
    show($('#flashBtns'), false);
    show($('#nextBtn'), false);

    if (mode === 'en-tr' || mode === 'tr-en') {
      const idx = mode === 'en-tr' ? 1 : 0;
      const choices = shuffle([current[idx], ...distractors(current, idx)]);
      choices.forEach((text) => {
        const b = document.createElement('button');
        b.className = 'opt';
        b.textContent = text;
        b.addEventListener('click', () => answerChoice(b, text, current[idx]));
        opts.appendChild(b);
      });
      show(opts, true);
    } else if (mode === 'yaz') {
      const inp = $('#typeInput');
      inp.value = '';
      inp.className = '';
      inp.disabled = false;
      show($('#typeForm'), true);
      $('#typeForm button').hidden = false;
      setTimeout(() => inp.focus(), 50);
    } else {
      show($('#flashBtns'), true);
      $('#card').onclick = flip;
      rv.textContent = '';
    }

    if (state.speakAuto && (mode === 'en-tr' || mode === 'kart')) speak(en);
    renderProgress();
  }

  function record(ok) {
    const s = stat(current[0]);
    if (ok) { s.c++; s.s++; session.c++; session.streak++; }
    else { s.w++; s.s = 0; session.w++; session.streak = 0; }
    last = current;
    save();
    renderSession();
    renderProgress();
  }

  function finish(ok) {
    answered = true;
    const rv = $('#reveal');
    if (state.mode !== 'en-tr') {
      // İngilizce kelime cevap olarak ortaya çıktı: seslendir
      if (state.speakAuto) speak(current[0]);
    }
    if (ok) {
      timer = setTimeout(nextQuestion, 900);
    } else {
      show($('#nextBtn'), true);
    }
    return rv;
  }

  function answerChoice(btn, chosen, correct) {
    if (answered) return;
    const ok = chosen === correct;
    document.querySelectorAll('.opt').forEach((b) => {
      b.disabled = true;
      if (b.textContent === correct) b.classList.add('correct');
    });
    if (!ok) btn.classList.add('wrong');
    record(ok);
    finish(ok);
  }

  const norm = (s) => s.toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ').trim();

  $('#typeForm').addEventListener('submit', (e) => {
    e.preventDefault();
    if (answered) return;
    const inp = $('#typeInput');
    const ok = norm(inp.value) === norm(current[0]);
    inp.disabled = true;
    inp.classList.add(ok ? 'correct' : 'wrong');
    if (!ok) {
      const rv = $('#reveal');
      rv.textContent = current[0];
      rv.hidden = false;
    }
    $('#typeForm button').hidden = true;
    record(ok);
    finish(ok);
  });

  function flip() {
    if (state.mode !== 'kart' || answered) return;
    const rv = $('#reveal');
    rv.textContent = current[1];
    rv.hidden = false;
  }

  $('#flashYes').addEventListener('click', () => { if (!answered) { flip(); record(true); finish(true); } });
  $('#flashNo').addEventListener('click', () => { if (!answered) { flip(); record(false); finish(false); } });
  $('#nextBtn').addEventListener('click', nextQuestion);
  $('#speak').addEventListener('click', (e) => { e.stopPropagation(); if (current) speak(current[0]); });

  // ---------- Üst bilgi ----------
  function renderSession() {
    $('#sCorrect').textContent = session.c;
    $('#sWrong').textContent = session.w;
    $('#sStreak').textContent = session.streak;
  }

  function renderProgress() {
    const total = WORDS.length;
    const learned = WORDS.filter(([en]) => isLearned(en)).length;
    $('#progressText').textContent = `Öğrenilen: ${learned} / ${total}`;
    $('#barFill').style.width = (total ? (learned / total) * 100 : 0) + '%';
  }

  // ---------- Ayarlar ----------
  function buildSetOptions() {
    const sel = $('#setSel');
    sel.innerHTML = '';
    const add = (v, t) => { const o = document.createElement('option'); o.value = v; o.textContent = t; sel.appendChild(o); };
    add('all', `Hepsi (${WORDS.length} kelime)`);
    add('wrong', 'Sadece yanlışlarım');
    const n = Math.ceil(WORDS.length / CHUNK);
    for (let i = 0; i < n; i++) {
      const a = i * CHUNK;
      const b = Math.min((i + 1) * CHUNK, WORDS.length) - 1;
      add('c' + i, `${a + 1}–${b + 1}  (${WORDS[a][0]} … ${WORDS[b][0]})`);
    }
    sel.value = state.set;
    if (sel.value !== state.set) { state.set = 'all'; sel.value = 'all'; }
  }

  function renderStats() {
    const total = WORDS.length;
    const entries = Object.values(state.stats);
    const seen = entries.length;
    const learned = WORDS.filter(([en]) => isLearned(en)).length;
    const c = entries.reduce((a, s) => a + s.c, 0);
    const w = entries.reduce((a, s) => a + s.w, 0);
    const wrongOpen = WORDS.filter(([en]) => state.stats[en] && state.stats[en].w > 0 && !isLearned(en)).length;
    const rate = c + w ? Math.round((c / (c + w)) * 100) : 0;
    $('#stats').innerHTML =
      `<div>Öğrenilen: <b>${learned}</b> / ${total}</div>` +
      `<div>Sorulan kelime: <b>${seen}</b></div>` +
      `<div>Toplam doğru / yanlış: <b>${c}</b> / <b>${w}</b> (%${rate})</div>` +
      `<div>Tekrar bekleyen yanlışlar: <b>${wrongOpen}</b></div>` +
      `<div style="color:var(--muted);font-size:13px">Bir kelime üst üste ${LEARNED_AT} kez doğru bilinirse "öğrenildi" sayılır.</div>`;
  }

  function openSheet() {
    $('#modeSel').value = state.mode;
    $('#setSel').value = state.set;
    $('#speakAuto').checked = !!state.speakAuto;
    renderStats();
    $('#sheet').hidden = false;
    $('#sheetBg').hidden = false;
  }
  function closeSheet() {
    $('#sheet').hidden = true;
    $('#sheetBg').hidden = true;
  }

  $('#openSettings').addEventListener('click', openSheet);
  $('#closeSettings').addEventListener('click', closeSheet);
  $('#sheetBg').addEventListener('click', closeSheet);
  $('#modeSel').addEventListener('change', (e) => { state.mode = e.target.value; save(); nextQuestion(); });
  $('#setSel').addEventListener('change', (e) => { state.set = e.target.value; save(); last = null; nextQuestion(); });
  $('#speakAuto').addEventListener('change', (e) => { state.speakAuto = e.target.checked; save(); });
  $('#resetBtn').addEventListener('click', () => {
    if (!confirm('Tüm ilerleme silinecek. Emin misin?')) return;
    state.stats = {};
    session.c = session.w = session.streak = 0;
    save();
    renderSession();
    renderStats();
    nextQuestion();
  });

  // ---------- Başlat ----------
  async function init() {
    try {
      const res = await fetch('data/words.json');
      WORDS = await res.json();
    } catch (e) {
      $('#prompt').textContent = 'Kelime listesi yüklenemedi.';
      return;
    }
    buildSetOptions();
    renderSession();
    nextQuestion();
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
  }
  init();
})();
