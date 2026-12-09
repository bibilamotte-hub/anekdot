'use strict';
/* Play hub: Daily 5, Quiz (+ pop quizzes in the feed), "Knew it?" deck, Time Machine, Listen mode, Around the world. */
(window.AKP = window.AKP || []).push(AK => {
  const { $, $$, esc, S, save, ICON, CATS, REGIONS, cat } = AK;
  const facts = () => AK.allItems().filter(a => !a.mine && !a.kind);
  const shuffle = (arr, r = Math.random) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const seeded = str => { let h = 1779033703 ^ str.length; for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; } return () => { h = Math.imul(h ^ h >>> 16, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; };
  const xp = (n, why) => AK.EXT.game?.addXP(n, why);
  const bgImg = (el, a) => AK.imageFor(a).then(u => { if (u && el) el.style.backgroundImage = `url("${u.replace(/"/g, '%22')}")`; else el?.classList.add('noimg'); });

  // run cleanup when the full-screen page closes (by any route)
  let pageCleanup = null;
  new MutationObserver(() => { if (!$('#page').classList.contains('open') && pageCleanup) { const f = pageCleanup; pageCleanup = null; f(); } })
    .observe($('#page'), { attributes: true, attributeFilter: ['class'] });
  const page = (html, cleanup) => { if (pageCleanup) { const f = pageCleanup; pageCleanup = null; f(); } const p = AK.openPage(html); pageCleanup = cleanup || null; return p; };
  const head = title => `<div class="page-head"><button class="icon-btn" data-close-page aria-label="Back">${ICON.back}</button><b>${title}</b></div>`;

  // ================================================================ QUESTIONS
  const NUM = /(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)/g;
  function distractors(tok, before = '', after = '') {
    const commas = tok.includes(','), dec = tok.includes('.');
    const v = parseFloat(tok.replace(/,/g, ''));
    const pct = /^\s*%/.test(after);
    const year = !commas && !dec && !pct && ((v >= 1000 && v <= 2100) || (v >= 300 && v < 1000 && /\b(in|around|by|since|until|before|after|circa|year)\s*$/i.test(before) && !/^\s*(BC|km|m|kg|years|°)/i.test(after)));
    const out = new Set();
    const fmt = n => dec ? n.toFixed((tok.split('.')[1] || '').length) : (commas || n >= 10000 ? Math.round(n).toLocaleString('en-US') : String(Math.round(n)));
    if (year) {
      for (const o of shuffle([-150, -90, -60, -40, -25, -12, 12, 25, 40, 60, 90])) { const y = v + o; if (y <= new Date().getFullYear()) out.add(String(y)); if (out.size >= 3) break; }
    } else if (v <= 4 && !dec) {
      for (const n of shuffle([v + 1, v + 2, v + 3, v * 3, v + 5].filter(n => n > 0 && n !== v))) { out.add(fmt(n)); if (out.size >= 3) break; }
    } else {
      for (const m of shuffle(dec ? [0.6, 0.8, 1.25, 1.5, 2] : [0.5, 2, 3, 0.25, 4, 10, 1.5, 0.1])) {
        let n = v * m;
        if (pct && n > 100) continue;
        if (!dec) { const mag = Math.pow(10, Math.max(0, Math.floor(Math.log10(Math.max(1, n))) - 1)); n = Math.round(n / mag) * mag; }
        const s = fmt(n);
        if (parseFloat(s.replace(/,/g, '')) > 0 && s !== tok && s !== fmt(v)) out.add(s);
        if (out.size >= 3) break;
      }
    }
    return [...out].slice(0, 3);
  }
  function numberQ(a) {
    const sents = [a.title, ...a.text];
    for (const s of sents) {
      const ms = [...s.matchAll(NUM)].filter(m => {
        const after = s.slice(m.index + m[0].length, m.index + m[0].length + 12);
        return !/^(st|nd|rd|th)/i.test(after) && !/^\s+(January|February|March|April|May|June|July|August|September|October|November|December)/.test(after) && +m[0].replace(/,/g, '') !== 0;
      });
      if (!ms.length) continue;
      const m = ms[0], wrong = distractors(m[0], s.slice(Math.max(0, m.index - 12), m.index), s.slice(m.index + m[0].length, m.index + m[0].length + 8));
      if (wrong.length < 2) continue;
      return {
        type: 'number', a, prompt: 'Fill in the blank',
        text: s.slice(0, m.index) + '<b class="blank">___</b>' + s.slice(m.index + m[0].length),
        options: shuffle([m[0], ...wrong]), answer: m[0], explain: s,
      };
    }
    return null;
  }
  function pictureQ(a, pool) {
    if (!a.wiki) return null;
    const others = shuffle(pool.filter(x => x.id !== a.id && x.cat !== a.cat)).slice(0, 3);
    if (others.length < 3) return null;
    return { type: 'picture', a, prompt: 'Which fact goes with this picture?', options: shuffle([a.title, ...others.map(o => o.title)]), answer: a.title, explain: a.text[0] };
  }
  function orderQ(a, pool) {
    if (a.year == null) return null;
    const b = shuffle(pool.filter(x => x.year != null && Math.abs(x.year - a.year) >= 15 && x.id !== a.id))[0];
    if (!b) return null;
    const first = a.year < b.year ? a : b;
    return { type: 'order', a, prompt: 'Which came first?', options: shuffle([a.title, b.title]), answer: first.title,
      explain: `${first.title}: ${AK.fmtYear(first.year)}. ${first === a ? b.title : a.title}: ${AK.fmtYear(first === a ? b.year : a.year)}.` };
  }
  function yearQ(a) {
    if (a.year == null || a.year < 1000) return null;
    const ys = distractors(String(a.year)); if (ys.length < 3) return null;
    return { type: 'year', a, prompt: 'In which year?', text: esc(a.title), options: shuffle([String(a.year), ...ys]), answer: String(a.year), explain: a.text[0] };
  }
  function makeQuestion(a, pool, prefer) {
    const gens = prefer ? [prefer] : shuffle(['number', 'number', 'picture', 'order', 'year']);
    for (const g of [...gens, 'number', 'picture']) {
      const q = g === 'number' ? numberQ(a) : g === 'picture' ? pictureQ(a, pool) : g === 'order' ? orderQ(a, pool) : yearQ(a);
      if (q) return q;
    }
    return null;
  }
  function buildQuiz(pool, n = 10) {
    const all = facts();
    // reinforce what you've seen, but mix in some new ones
    const seen = shuffle(pool.filter(a => AK.S.seen[a.id])), fresh = shuffle(pool.filter(a => !AK.S.seen[a.id]));
    const order = []; while (seen.length || fresh.length) { if (seen.length) order.push(seen.pop()); if (seen.length) order.push(seen.pop()); if (fresh.length) order.push(fresh.pop()); }
    const qs = [];
    for (const a of order) { const q = makeQuestion(a, all); if (q) qs.push(q); if (qs.length >= n) break; }
    return qs;
  }

  const optionsHTML = q => `<div class="q-opts ${q.options.every(o => o.length < 14) ? 'grid2' : ''}">${q.options.map((o, i) =>
    `<button class="q-opt" data-o="${i}"><span class="q-l">${'ABCD'[i]}</span><span>${esc(o)}</span></button>`).join('')}</div>`;
  const questionHTML = q => `
    ${q.type === 'picture' ? `<div class="q-pic" data-pic></div>` : ''}
    <div class="q-kicker" style="--c:${q.type === 'picture' || q.type === 'order' ? 'var(--gold)' : cat(q.a.cat).color}"><span class="dot"></span>${q.type === 'picture' || q.type === 'order' ? '' : esc(cat(q.a.cat).name) + ' · '}${esc(q.prompt)}</div>
    ${q.text ? `<p class="q-text">${q.text}</p>` : ''}
    ${optionsHTML(q)}`;
  // marks the buttons, returns whether the pick was right
  function reveal(root, q, picked) {
    const right = picked != null && q.options[picked] === q.answer;
    $$('.q-opt', root).forEach((b, i) => {
      b.disabled = true;
      if (q.options[i] === q.answer) b.classList.add('right');
      else if (i === picked) b.classList.add('wrong');
    });
    const bl = $('.blank', root); if (bl) { bl.textContent = q.answer; bl.classList.add(right ? 'ok' : 'ko'); }
    AK.haptic(right ? 'success' : 'error');
    S.quiz.answered++; if (right) S.quiz.correct++; save();
    return right;
  }

  // ================================================================ QUIZ SESSION
  function openQuiz(pool = facts(), label = 'Quick quiz') {
    const qs = buildQuiz(pool, 10);
    if (qs.length < 3) { AK.toast('Not enough facts for a quiz yet'); return; }
    let i = 0, score = 0, right = 0, combo = 0, timer = null, t0 = 0;
    const wrong = [];
    const LIMIT = 20;
    const p = page(`<div class="quiz">
        <div class="q-top"><button class="icon-btn" data-close-page aria-label="Close">${ICON.close}</button><span class="q-count"></span><span class="q-score">0</span></div>
        <div class="q-timer"><i></i></div>
        <div class="q-body"></div></div>`, () => clearInterval(timer));
    const body = $('.q-body', p);
    const show = () => {
      const q = qs[i];
      $('.q-count', p).textContent = `${i + 1} / ${qs.length}`;
      body.innerHTML = `<div class="q-card">${questionHTML(q)}</div><div class="q-after"></div>`;
      body.classList.remove('in'); void body.offsetWidth; body.classList.add('in');
      const pic = $('[data-pic]', body); if (pic) bgImg(pic, q.a);
      $$('.q-opt', body).forEach(b => b.onclick = () => answer(+b.dataset.o));
      t0 = performance.now();
      const bar = $('.q-timer i', p);
      clearInterval(timer);
      timer = setInterval(() => {
        const k = (performance.now() - t0) / 1000 / LIMIT;
        bar.style.transform = `scaleX(${Math.max(0, 1 - k)})`;
        bar.classList.toggle('low', k > 0.75);
        if (k >= 1) answer(null);
      }, 50);
    };
    const answer = picked => {
      clearInterval(timer);
      const q = qs[i];
      if ($('.q-opt[disabled]', body)) return;
      const ok = reveal(body, q, picked);
      const secs = (performance.now() - t0) / 1000;
      if (ok) { right++; combo++; const pts = 100 + Math.round(Math.max(0, LIMIT - secs) / LIMIT * 50) + (combo > 1 ? (combo - 1) * 20 : 0); score += pts; floatPts(pts, combo); }
      else { combo = 0; wrong.push(q.a); }
      $('.q-score', p).textContent = score;
      $('.q-after', body).innerHTML = `<div class="q-explain ${ok ? 'ok' : 'ko'}"><b>${ok ? (combo > 2 ? `🔥 ${combo} in a row!` : '✅ Correct!') : picked == null ? '⏰ Time’s up' : '❌ Not quite'}</b><p>${esc(q.explain)}</p>
        <div class="row"><button class="pill" data-read>${ICON.book} The fact</button><button class="pill solid" data-next>${i < qs.length - 1 ? 'Next' : 'Results'} →</button></div></div>`;
      $('[data-read]', body).onclick = () => AK.openReader(q.a);
      $('[data-next]', body).onclick = () => { i++; i < qs.length ? show() : results(); };
    };
    const floatPts = (pts, c) => { const f = document.createElement('div'); f.className = 'pts-float'; f.textContent = `+${pts}${c > 1 ? ` ×${c}` : ''}`; p.append(f); setTimeout(() => f.remove(), 1100); };
    const results = () => {
      clearInterval(timer);
      const perfect = right === qs.length;
      S.quiz.played++; if (perfect) S.quiz.perfect++;
      const best = score > S.quiz.best; if (best) S.quiz.best = score;
      save();
      const gained = right * 5 + (perfect ? 30 : 0);
      xp(gained, 'quiz'); AK.emit('progress');
      const pct = Math.round(right / qs.length * 100);
      const msg = perfect ? 'Flawless! 🧠' : pct >= 70 ? 'Impressive!' : pct >= 40 ? 'Not bad at all' : 'Every fact you miss is one you’ll remember';
      $('.q-timer', p).style.visibility = 'hidden';
      body.innerHTML = `<div class="q-res">
        <div class="q-ring" style="--p:${pct}"><b>${right}/${qs.length}</b></div>
        <h2>${msg}</h2>
        <p class="muted">${score} points${best ? ' · <b class="gold">New best!</b>' : ` · best ${S.quiz.best}`} · +${gained} XP</p>
        ${wrong.length ? `<h3 class="sec">Review</h3><div class="hrow">${wrong.map(AK.tile).join('')}</div>` : ''}
        <div class="col"><button class="btn accent wide" data-again>Play again</button><button class="btn ghost wide" data-share>Share my score</button></div></div>`;
      if (perfect || pct >= 70) AK.confetti($('.q-ring', body));
      if (wrong.length) AK.wireTiles(body, wrong);
      $('[data-again]', body).onclick = () => openQuiz(pool, label);
      $('[data-share]', body).onclick = () => {
        const t = `I scored ${right}/${qs.length} on the Anekdot ${label.toLowerCase()} 🧠 Can you beat ${score} points?\n${AK.PUBLIC_URL}`;
        AK.S.stats.shared++; save(); AK.emit('shared');
        if (AK.EXT.native?.isNative || navigator.share) AK.EXT.native.shareText({ title: 'Anekdot quiz', text: t }); else navigator.clipboard?.writeText(t).then(() => AK.toast('Score copied'));
      };
    };
    show();
  }
  function chooseChannelQuiz() {
    const w = AK.openSheet('Channel quiz', `<div class="ob-cats compact">${Object.entries(CATS).map(([k, c]) =>
      `<button class="ob-cat" data-k="${k}" style="--c:${c.color}"><span>${c.icon}</span><b>${esc(c.name)}</b></button>`).join('')}</div>`);
    $$('[data-k]', w).forEach(b => b.onclick = () => { w.close(); openQuiz(facts().filter(a => a.cat === b.dataset.k), `${CATS[b.dataset.k].name} quiz`); });
  }

  // ================================================================ POP QUIZ inside the feed
  let sinceQuiz = 0;
  AK.EXT.interleave = list => {
    if (!AK.S.onboarded) return list;
    const out = [];
    for (const a of list) {
      out.push(a); sinceQuiz++;
      if (sinceQuiz >= 7) {
        const recent = AK.S.hist.slice(1, 14).map(id => AK.BYID.get(id)).filter(x => x && !x.mine);
        for (const r of shuffle(recent)) {
          const q = makeQuestion(r, facts(), Math.random() < 0.7 ? 'number' : null);
          if (q) { out.push({ kind: 'quiz', id: 'quiz-' + r.id + '-' + Date.now(), cat: r.cat, q }); sinceQuiz = 0; break; }
        }
      }
    }
    return out;
  };
  AK.EXT.slides.quiz = item => {
    const q = item.q, c = cat(q.a.cat);
    const el = document.createElement('article');
    el.className = 'slide quiz-slide'; el.dataset.id = item.id; el.dataset.cat = item.cat; el.item = item;
    el.style.setProperty('--c', c.color);
    el.innerHTML = `<div class="media"><div class="fallback"></div><div class="qs-bg"></div></div><div class="shade"></div>
      <div class="qs-in"><div class="qs-k">${ICON.bolt} Pop quiz <small>· you saw this one</small></div><div class="q-card">${questionHTML(q)}</div><div class="q-after"></div></div>`;
    bgImg($('.qs-bg', el), q.a);
    const pic = $('[data-pic]', el); if (pic) bgImg(pic, q.a);
    $$('.q-opt', el).forEach(b => b.onclick = e => {
      e.stopPropagation();
      const ok = reveal(el, q, +b.dataset.o);
      if (ok) { xp(5, 'pop quiz'); AK.confetti($('.q-card', el)); }
      $('.q-after', el).innerHTML = `<div class="q-explain ${ok ? 'ok' : 'ko'}"><b>${ok ? '✅ Sharp memory!' : '❌ It was: ' + esc(q.answer)}</b><div class="row"><button class="pill" data-read>${ICON.book} The fact</button><button class="pill solid" data-next>Next ↓</button></div></div>`;
      $('[data-read]', el).onclick = ev => { ev.stopPropagation(); AK.openReader(q.a); };
      $('[data-next]', el).onclick = ev => { ev.stopPropagation(); el.feed?.next(); };
      AK.emit('progress');
    });
    el.player = { playing: false, start() { this.playing = true; }, stop() { this.playing = false; }, pause() { this.playing = false; }, play() { this.playing = true; }, toggle() {}, voiceOn() {}, voiceOff() {} };
    return el;
  };

  // ================================================================ DAILY 5
  function daily() {
    const t = AK.dayStr(0);
    if (S.daily.date !== t || !Array.isArray(S.daily.ids) || S.daily.ids.some(id => !AK.BYID.get(id))) {
      const r = seeded(t + (S.handle || ''));
      const pool = facts();
      const ranked = shuffle(pool, r).sort((x, y) => (!!S.learned[x.id] - !!S.learned[y.id]) || (!!S.seen[x.id] - !!S.seen[y.id]));
      const ids = [], cats = new Set();
      for (const a of ranked) { if (!cats.has(a.cat)) { ids.push(a.id); cats.add(a.cat); } if (ids.length === 5) break; }
      S.daily = { date: t, ids, done: false }; save();
    }
    return S.daily.ids.map(id => AK.BYID.get(id)).filter(Boolean);
  }
  AK.on('learned', a => {
    if (S.daily.date !== AK.dayStr(0) || S.daily.done || !S.daily.ids?.includes(a.id)) return;
    if (S.daily.ids.every(id => S.learned[id] && AK.dayStr(0) === new Date(S.learned[id]).toLocaleDateString('sv')) || S.daily.ids.every(id => S.learned[id])) {
      S.daily.done = true; S.stats.dailyDone++; save();
      xp(50, 'daily');
      AK.EXT.game?.queuePopup({ icon: '☀️', kicker: 'Daily 5 complete', title: '+50 XP', text: 'Come back tomorrow for 5 new facts.' });
      AK.emit('progress');
    }
  });
  function openDaily() {
    const list = daily();
    const first = list.find(a => !S.learned[a.id]) || list[0];
    AK.openViewer(list, first.id);
  }

  // ================================================================ KNEW IT? deck
  function openDeck() {
    let pool = shuffle(facts().filter(a => S.knew[a.id] == null));
    if (pool.length < 5) pool = shuffle(facts());
    let knew = 0, total = 0;
    const p = page(`${head('Knew it?')}<div class="deck-wrap">
        <p class="deck-help">Swipe <b class="ko">← new to me</b> or <b class="ok">knew it →</b>. Tap to flip.</p>
        <div class="deck"></div>
        <div class="deck-btns"><button class="db ko" data-no aria-label="New to me">✕</button><button class="db" data-flip aria-label="Flip">↻</button><button class="db ok" data-yes aria-label="Knew it">✓</button></div>
        <p class="deck-stat"></p></div>`);
    const deck = $('.deck', p);
    const card = a => {
      const c = cat(a.cat), el = document.createElement('div');
      el.className = 'dcard'; el.style.setProperty('--c', c.color); el.item = a;
      el.innerHTML = `<div class="dc-in"><div class="dc-front"><div class="dc-img"><span>${esc((a.emoji || [c.icon])[0])}</span></div><div class="dc-txt"><div class="kicker"><span class="dot"></span>${esc(c.name)}</div><h3>${esc(a.title)}</h3><small>Tap to reveal</small></div></div>
        <div class="dc-back"><div class="kicker"><span class="dot"></span>${esc(c.name)}</div><h3>${esc(a.title)}</h3>${a.text.map(t => `<p>${AK.wordsHTML(t, 0)}</p>`).join('')}${a.more ? `<p class="m">💡 ${esc(a.more)}</p>` : ''}</div></div>
        <b class="stamp ok">KNEW IT</b><b class="stamp ko">NEW TO ME</b>`;
      bgImg($('.dc-img', el), a);
      return el;
    };
    const fill = () => { while (deck.children.length < 3 && pool.length) deck.prepend(card(pool.pop())); if (!deck.children.length) deck.innerHTML = '<div class="empty"><div class="empty-emoji">🃏</div><p>You went through the whole deck!</p></div>'; };
    const top = () => deck.lastElementChild?.classList.contains('dcard') ? deck.lastElementChild : null;
    const stat = () => { $('.deck-stat', p).innerHTML = total ? `You knew <b>${knew}</b> of ${total} · <b>${Math.round(knew / total * 100)}%</b>` : ''; };
    const fling = (yes) => {
      const el = top(); if (!el) return;
      const a = el.item;
      S.knew[a.id] = yes ? 1 : 0; total++; if (yes) knew++;
      AK.markSeen(a); if (el.classList.contains('flip')) AK.markLearned(a); else AK.affinity(a.cat, yes ? 1 : 2);
      save(); xp(2, 'deck'); AK.haptic('light'); AK.emit('progress');
      el.style.transition = 'transform .45s cubic-bezier(.2,.8,.2,1), opacity .45s';
      el.style.transform = `translate(${yes ? 140 : -140}%, -6%) rotate(${yes ? 22 : -22}deg)`; el.style.opacity = '0';
      setTimeout(() => { el.remove(); fill(); stat(); }, 380);
    };
    // drag
    let x0 = null, y0 = 0, dx = 0, moved = false;
    deck.addEventListener('pointerdown', e => { const el = top(); if (!el || !el.contains(e.target)) return; x0 = e.clientX; y0 = e.clientY; dx = 0; moved = false; el.style.transition = 'none'; el.setPointerCapture?.(e.pointerId); });
    deck.addEventListener('pointermove', e => {
      if (x0 === null) return; const el = top(); if (!el) return;
      dx = e.clientX - x0; const dy = e.clientY - y0; if (Math.abs(dx) > 6) moved = true;
      el.style.transform = `translate(${dx}px, ${dy * 0.3}px) rotate(${dx / 18}deg)`;
      el.style.setProperty('--ok', Math.max(0, Math.min(1, dx / 110))); el.style.setProperty('--ko', Math.max(0, Math.min(1, -dx / 110)));
    });
    const up = () => {
      if (x0 === null) return; x0 = null; const el = top(); if (!el) return;
      if (Math.abs(dx) > 100) fling(dx > 0);
      else { el.style.transition = 'transform .35s cubic-bezier(.3,1.5,.5,1)'; el.style.transform = ''; el.style.setProperty('--ok', 0); el.style.setProperty('--ko', 0); if (!moved) el.classList.toggle('flip'); }
    };
    deck.addEventListener('pointerup', up); deck.addEventListener('pointercancel', up);
    $('[data-yes]', p).onclick = () => fling(true);
    $('[data-no]', p).onclick = () => fling(false);
    $('[data-flip]', p).onclick = () => top()?.classList.toggle('flip');
    fill(); stat();
  }

  // ================================================================ TIME MACHINE
  const ERAS = [['Ancient', -9999, 499], ['Middle Ages', 500, 1499], ['1500–1799', 1500, 1799], ['1800s', 1800, 1899], ['1900–1949', 1900, 1949], ['1950–1999', 1950, 1999], ['2000s', 2000, 9999]];
  function openTimeMachine() {
    const list = facts().filter(a => a.year != null).sort((x, y) => x.year - y.year);
    let lastEra = '';
    const rows = list.map((a, i) => {
      const era = ERAS.find(([, lo, hi]) => a.year >= lo && a.year <= hi);
      const c = cat(a.cat);
      const sep = era[0] !== lastEra ? `<div class="tm-era" id="era-${ERAS.indexOf(era)}"><span>${esc(era[0])}</span></div>` : '';
      lastEra = era[0];
      return `${sep}<button class="tm-row" data-open="${esc(a.id)}" data-year="${a.year}" style="--c:${c.color};--i:${Math.min(i, 12)}">
        <span class="tm-dot"></span><span class="tm-y">${esc(AK.fmtYear(a.year))}</span>
        <span class="tm-card"><span class="tm-th" data-th="${esc(a.id)}">${esc((a.emoji || [c.icon])[0])}</span><span class="tm-t"><small>${c.icon} ${esc(c.name)}</small>${esc(a.title)}</span></span></button>`;
    }).join('');
    const p = page(`${head('Time Machine')}
      <div class="tm-hud"><div class="tm-year">${esc(AK.fmtYear(list[0]?.year))}</div><div class="tm-eras">${ERAS.map((e, i) => `<button data-era="${i}">${esc(e[0])}</button>`).join('')}</div></div>
      <div class="tm">${rows}<div class="tm-end">🚀 The present day. More stops are added every few days.</div></div>`);
    $$('[data-th]', p).forEach(d => { const a = AK.BYID.get(d.dataset.th); AK.imageFor(a).then(u => { if (u) { d.style.backgroundImage = `url("${u.replace(/"/g, '%22')}")`; d.textContent = ''; } }); });
    $$('[data-open]', p).forEach(b => b.onclick = () => AK.openViewer(list, b.dataset.open));
    const hud = $('.tm-hud', p);
    const hudBottom = () => hud.getBoundingClientRect().bottom;
    $$('[data-era]', p).forEach(b => b.onclick = () => { const t = $('#era-' + b.dataset.era, p); if (t) p.scrollTo({ top: p.scrollTop + t.getBoundingClientRect().top - hudBottom() - 4, behavior: 'smooth' }); else AK.toast('No stops in this era yet'); });
    // the big year "dial" follows your scroll
    const yEl = $('.tm-year', p), rowsEls = $$('.tm-row', p);
    let shown = null, raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const line = hudBottom() + 80;
        let cur = rowsEls[0]; for (const r of rowsEls) { if (r.getBoundingClientRect().top <= line) cur = r; else break; }
        if (!cur || cur === shown) return; shown = cur;
        yEl.textContent = AK.fmtYear(+cur.dataset.year); yEl.classList.remove('tick'); void yEl.offsetWidth; yEl.classList.add('tick');
        const ei = ERAS.findIndex(([, lo, hi]) => +cur.dataset.year >= lo && +cur.dataset.year <= hi);
        $$('[data-era]', p).forEach((b, i) => b.classList.toggle('on', i === ei));
      });
    };
    p.addEventListener('scroll', onScroll, { passive: true }); onScroll();
    pageCleanup = () => p.removeEventListener('scroll', onScroll);
  }

  // ================================================================ AROUND THE WORLD
  function openRegion(r) {
    const list = facts().filter(a => a.region === r);
    const [name, icon] = REGIONS[r];
    const p = page(`${head(`${icon} ${esc(name)}`)}<div class="pad" style="padding-top:12px"><p class="muted">${AK.plural(list.length, 'fact')}</p>${AK.gridHTML(list)}</div>`);
    AK.wireTiles(p, list);
  }
  const regionsHTML = () => {
    const all = facts();
    return `<div class="regions">${Object.entries(REGIONS).map(([k, [n, e]], i) => `<button class="reg" data-reg="${k}" style="--i:${i}"><span>${e}</span><b>${esc(n)}</b><small>${all.filter(a => a.region === k).length}</small></button>`).join('')}</div>`;
  };
  // ================================================================ SERIES (curated playlists from data/anecdotes.json)
  const seriesList = () => (AK.META.series || []).map(s => ({ ...s, items: s.ids.map(id => AK.BYID.get(id)).filter(Boolean) })).filter(s => s.items.length >= 3);
  const seriesDone = s => s.items.filter(a => S.learned[a.id]).length;
  function openSeries(id) {
    const s = seriesList().find(x => x.id === id); if (!s) return;
    const start = s.items.find(a => !S.learned[a.id]) || s.items[0];
    AK.openViewer(s.items, start.id);
    AK.toast(`${s.emoji} ${s.title} · ${seriesDone(s)}/${s.items.length}`);
  }
  const seriesHTML = () => `<div class="hrow series">${seriesList().map((s, i) => {
    const d = seriesDone(s), n = s.items.length;
    return `<button class="ser" data-ser="${esc(s.id)}" style="--c:${esc(s.color || '#E9B44C')};--i:${i}"><span class="ser-bg" data-serbg="${esc(s.items[0].id)}"></span>
      <span class="ser-e">${esc(s.emoji)}</span><span class="ser-t"><b>${esc(s.title)}</b><small>${d === n ? '✓ Completed' : `${n} facts${d ? ` · ${d} done` : ''}`}</small>
      <span class="ser-bar"><i style="width:${Math.round(d / n * 100)}%"></i></span></span></button>`;
  }).join('')}</div>`;
  const wireSeries = root => {
    $$('[data-serbg]', root).forEach(el => bgImg(el, AK.BYID.get(el.dataset.serbg)));
    $$('[data-ser]', root).forEach(b => b.onclick = () => { AK.unlockAudio(); openSeries(b.dataset.ser); });
  };
  AK.on('learned', a => {
    S.seriesDone = S.seriesDone || {};
    for (const s of seriesList()) {
      if (S.seriesDone[s.id] || !s.ids.includes(a.id) || seriesDone(s) < s.items.length) continue;
      S.seriesDone[s.id] = Date.now(); save(); xp(40, 'series');
      AK.EXT.game?.queuePopup({ icon: s.emoji, kicker: 'Series complete', title: s.title, text: `All ${s.items.length} facts · +40 XP` });
    }
  });

  AK.on('explore', body => {
    if (seriesList().length) {
      const top = document.createElement('div');
      top.innerHTML = `<h3 class="sec">Series</h3>${seriesHTML()}`;
      const sugg = $('.suggest', body);
      sugg ? sugg.after(top) : body.prepend(top);
      wireSeries(top);
    }
    const box = document.createElement('div');
    box.innerHTML = `<h3 class="sec">Around the world</h3>${regionsHTML()}
      <button class="tm-banner" data-tm><span>🕰️</span><div><b>Time Machine</b><small>Travel 4,500 years of history, one fact at a time</small></div>${ICON.next}</button>`;
    const anchor = $('#ex-new', body)?.previousElementSibling;
    anchor ? body.insertBefore(box, anchor) : body.append(box);
    $$('[data-reg]', box).forEach(b => b.onclick = () => openRegion(b.dataset.reg));
    $('[data-tm]', box).onclick = openTimeMachine;
  });

  // ================================================================ LISTEN (hands-free, podcast-style)
  function openListen() {
    if (!('speechSynthesis' in window)) { AK.toast('Narration isn’t available on this device'); return; }
    AK.unlockAudio();
    AK.activePlayer()?.pause(true);
    let filter = 'all', queue = [], qi = 0, si = 0, playing = false, tok = 0;
    const build = () => {
      const pool = facts().filter(a => filter === 'all' || a.cat === filter);
      queue = [...pool.filter(a => !S.learned[a.id]), ...shuffle(pool.filter(a => S.learned[a.id]))];
      queue = [...shuffle(queue.slice(0, 40)), ...queue.slice(40)];
      qi = 0; si = 0;
    };
    const p = page(`${head('Listen')}<div class="listen">
        <div class="ls-art"><div class="ls-img"></div><div class="ls-eq">${'<i></i>'.repeat(5)}</div></div>
        <div class="ls-meta"><div class="kicker"><span class="dot"></span><span class="ls-cat"></span></div><h2 class="ls-title"></h2><p class="ls-line"></p></div>
        <div class="ls-bar"><i></i></div>
        <div class="ls-ctl"><button class="icon-btn" data-prev aria-label="Previous">${ICON.prev}</button><button class="ls-play" data-pp aria-label="Play or pause">${ICON.play}</button><button class="icon-btn" data-next aria-label="Next">${ICON.skip}</button></div>
        <div class="ls-opts"><button class="chip-btn" data-rate>×${(S.settings.rate || 1).toFixed(2).replace(/0$/, '')}</button><button class="chip-btn" data-sleep>🌙 Sleep timer</button><button class="chip-btn" data-open>📖 Read</button></div>
        <div class="chips ls-filter"><button class="chip-btn on" data-f="all">All</button>${Object.entries(CATS).map(([k, c]) => `<button class="chip-btn" data-f="${k}" style="--c:${c.color}">${c.icon} ${esc(c.name)}</button>`).join('')}</div>
        <p class="ls-note">Keep the screen on while listening.</p></div>`, () => { playing = false; tok++; AK.Narrator.stop(); clearTimeout(sleepT); if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'none'; });
    const cur = () => queue[qi];
    const lines = a => [a.title, ...a.text, ...(a.more ? ['Did you know? ' + a.more] : [])];
    const paint = () => {
      const a = cur(); if (!a) return;
      const c = cat(a.cat);
      p.style.setProperty('--c', c.color);
      $('.ls-cat', p).textContent = c.name; $('.ls-title', p).textContent = a.title;
      const L = lines(a); $('.ls-line', p).textContent = si === 0 ? `${qi + 1} of ${queue.length}` : L[si] || '';
      $('.ls-bar i', p).style.width = `${(si / L.length) * 100}%`;
      $('[data-pp]', p).innerHTML = playing ? ICON.pause : ICON.play;
      p.classList.toggle('playing', playing);
      const img = $('.ls-img', p); img.style.backgroundImage = ''; img.textContent = (a.emoji || [c.icon])[0];
      AK.imageFor(a).then(u => { if (u && cur() === a) { img.style.backgroundImage = `url("${u.replace(/"/g, '%22')}")`; img.textContent = ''; } });
      if ('mediaSession' in navigator) {
        try {
          navigator.mediaSession.metadata = new MediaMetadata({ title: a.title, artist: `Anekdot · ${c.ch}`, album: c.name, artwork: [{ src: AK.PUBLIC_URL + 'icons/icon-512.png', sizes: '512x512', type: 'image/png' }] });
          navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
        } catch {}
      }
    };
    const speakLine = () => {
      const a = cur(); if (!a || !playing) return;
      const L = lines(a); paint();
      if (si >= L.length) {
        AK.markSeen(a); AK.markLearned(a); S.stats.listened++; save(); AK.emit('progress');
        chime(); qi = (qi + 1) % queue.length; si = 0;
        const my = ++tok; setTimeout(() => { if (my === tok && playing) speakLine(); }, 900);
        return;
      }
      const my = ++tok;
      AK.Narrator.speak(L[si], () => { if (my !== tok || !playing) return; si++; setTimeout(() => { if (my === tok) speakLine(); }, 350); });
    };
    const play = () => { playing = true; speakLine(); };
    const pause = () => { playing = false; tok++; AK.Narrator.stop(); paint(); };
    const skip = d => { tok++; AK.Narrator.stop(); qi = (qi + d + queue.length) % queue.length; si = 0; playing ? speakLine() : paint(); };
    $('[data-pp]', p).onclick = () => playing ? pause() : play();
    $('[data-next]', p).onclick = () => skip(1);
    $('[data-prev]', p).onclick = () => skip(si > 1 ? 0 : -1);
    $('[data-open]', p).onclick = () => { pause(); AK.openReader(cur()); };
    $('[data-rate]', p).onclick = e => {
      const rates = [0.9, 1, 1.15, 1.3, 1.5]; const k = rates.indexOf(S.settings.rate); S.settings.rate = rates[(k + 1) % rates.length]; save();
      e.target.textContent = '×' + S.settings.rate; if (playing) { tok++; AK.Narrator.stop(); speakLine(); }
    };
    let sleepT;
    $('[data-sleep]', p).onclick = e => {
      const opts = [0, 10, 20, 30]; const curM = +(e.target.dataset.m || 0); const nm = opts[(opts.indexOf(curM) + 1) % opts.length];
      e.target.dataset.m = nm; clearTimeout(sleepT);
      e.target.textContent = nm ? `🌙 ${nm} min` : '🌙 Sleep timer';
      if (nm) sleepT = setTimeout(() => { pause(); AK.toast('Sleep timer: paused'); }, nm * 60000);
    };
    $$('[data-f]', p).forEach(b => b.onclick = () => { filter = b.dataset.f; $$('[data-f]', p).forEach(x => x.classList.toggle('on', x === b)); const was = playing; pause(); build(); paint(); if (was) play(); });
    if ('mediaSession' in navigator) {
      try {
        navigator.mediaSession.setActionHandler('play', play); navigator.mediaSession.setActionHandler('pause', pause);
        navigator.mediaSession.setActionHandler('nexttrack', () => skip(1)); navigator.mediaSession.setActionHandler('previoustrack', () => skip(-1));
      } catch {}
    }
    build(); paint(); play();
  }
  let actx;
  function chime() {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const t = actx.currentTime;
      [880, 1320].forEach((f, i) => { const o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = f; o.type = 'sine'; g.gain.setValueAtTime(0, t + i * 0.12); g.gain.linearRampToValueAtTime(0.08, t + i * 0.12 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.12 + 0.5); o.connect(g).connect(actx.destination); o.start(t + i * 0.12); o.stop(t + i * 0.12 + 0.55); });
    } catch {}
  }

  // ================================================================ PLAY HUB
  AK.EXT.views.play = v => {
    const list = daily();
    const done = list.filter(a => S.learned[a.id]).length;
    const g = AK.EXT.game, lvl = g ? g.levelOf(S.xp) : 1;
    const hero = list.find(a => !S.learned[a.id]) || list[0];
    const acc = S.quiz.answered ? Math.round(S.quiz.correct / S.quiz.answered * 100) : 0;
    v.innerHTML = `<div class="pad play">
      <div class="play-top"><h1 class="title">Play</h1><span class="lvl-chip">⭐ Lv ${lvl} · ${S.xp} XP</span></div>
      <button class="daily" data-daily style="--c:${cat(hero.cat).color}">
        <div class="d-bg"></div><div class="d-shade"></div>
        <div class="d-in"><small>${done >= 5 ? '✅ Done for today' : '☀️ Your Daily 5'}</small><h2>${esc(hero.title)}</h2>
          <div class="d-dots">${list.map(a => `<i class="${S.learned[a.id] ? 'on' : ''}" style="--c:${cat(a.cat).color}">${S.learned[a.id] ? '✓' : esc((a.emoji || [cat(a.cat).icon])[0])}</i>`).join('')}</div>
          <span class="d-cta">${done >= 5 ? 'Watch again' : done ? `Continue · ${done}/5` : 'Start · 5 facts · 3 min'} →</span></div></button>
      <div class="modes">
        <button class="mode m1" data-m="quiz"><span>⚡</span><b>Quick quiz</b><small>10 questions · beat ${S.quiz.best || 'your best'}</small></button>
        <button class="mode m2" data-m="deck"><span>🃏</span><b>Knew it?</b><small>Swipe what you knew</small></button>
        <button class="mode m3" data-m="tm"><span>🕰️</span><b>Time Machine</b><small>4,500 years in one scroll</small></button>
        <button class="mode m4" data-m="listen"><span>🎧</span><b>Listen</b><small>Hands-free, like a podcast</small></button>
        <button class="mode m5" data-m="chq"><span>🎯</span><b>Channel quiz</b><small>Test one topic</small></button>
        <button class="mode m6" data-m="world"><span>🌍</span><b>Around the world</b><small>Facts by region</small></button>
      </div>
      ${seriesList().length ? `<h3 class="sec">Series</h3>${seriesHTML()}` : ''}
      <div class="qstats"><div><b>${S.quiz.played}</b><span>quizzes</span></div><div><b>${S.quiz.answered ? acc + "%" : "–"}</b><span>accuracy</span></div><div><b>${S.quiz.best}</b><span>best score</span></div><div><b>${Object.keys(S.knew).length}</b><span>cards</span></div></div>
    </div>`;
    bgImg($('.d-bg', v), hero);
    wireSeries(v);
    $('[data-daily]', v).onclick = () => { AK.unlockAudio(); openDaily(); };
    $$('[data-m]', v).forEach(b => b.onclick = () => {
      AK.unlockAudio(); AK.haptic('light');
      ({ quiz: () => openQuiz(), deck: openDeck, tm: openTimeMachine, listen: openListen, chq: chooseChannelQuiz,
        world: () => { const w = AK.openSheet('Around the world', regionsHTML()); $$('[data-reg]', w).forEach(x => x.onclick = () => { w.close(); openRegion(x.dataset.reg); }); } })[b.dataset.m]();
    });
  };
  AK.on('progress', () => { if (AK.currentView === 'play' && !AK.viewerOpen && !$('#page').classList.contains('open')) AK.EXT.views.play($('#view-play')); });

  AK.EXT.play = { openSeries, openQuiz, openDeck, openTimeMachine, openListen, openDaily, makeQuestion, numberQ };
});
