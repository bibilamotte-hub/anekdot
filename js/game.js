'use strict';
/* Progression: XP & levels, badges, daily goal ring, activity heatmap, onboarding. */
(window.AKP = window.AKP || []).push(AK => {
  const { $, $$, esc, S, save, CATS } = AK;
  const dayOf = ts => new Date(ts).toLocaleDateString('sv');

  // ------------------------------------------------------------ levels
  const LEVEL_XP = l => 25 * l * (l - 1);           // total XP needed to reach level l (L2 = 50, L5 = 500, L10 = 2250)
  const levelOf = xp => { let l = 1; while (xp >= LEVEL_XP(l + 1)) l++; return l; };
  const TITLES = [[30, 'Oracle'], [20, 'Polymath'], [16, 'Historian'], [12, 'Sage'], [8, 'Scholar'], [5, 'Explorer'], [3, 'Apprentice'], [1, 'Curious mind']];
  const titleOf = l => TITLES.find(([n]) => l >= n)[1];

  function addXP(n, why) {
    if (!n) return;
    const before = levelOf(S.xp);
    S.xp += n; save();
    floatXP(n);
    const after = levelOf(S.xp);
    if (after > before) queuePopup({ icon: '⭐', kicker: 'Level up!', title: `Level ${after} · ${titleOf(after)}`, text: 'Keep going: the next title is waiting.', big: true });
    refreshRing();
  }
  function floatXP(n) {
    const f = document.createElement('div');
    f.className = 'xp-float'; f.textContent = `+${n} XP`;
    $('#app').append(f); setTimeout(() => f.remove(), 1300);
  }

  // ------------------------------------------------------------ badges
  const learnedIn = c => AK.allItems().filter(a => a.cat === c && S.learned[a.id]).length;
  const nLearned = () => Object.keys(S.learned).length;
  const streakNow = () => (S.streak.last === AK.dayStr(0) || S.streak.last === AK.dayStr(-1)) ? S.streak.count : 0;
  const CH_BADGE = { history: ['⏳', 'Time traveller'], geopolitics: ['🧭', 'Cartographer'], science: ['🔬', 'Lab rat'], space: ['🔭', 'Stargazer'],
    nature: ['🦉', 'Naturalist'], body: ['🩺', 'Doctor'], inventions: ['💡', 'Tinkerer'], culture: ['🎨', 'Connoisseur'] };
  const BADGES = [
    { id: 'first', icon: '🌱', name: 'First fact', desc: 'Finish your first fact', test: () => nLearned() >= 1 },
    { id: 'l10', icon: '📚', name: 'Bookworm', desc: 'Learn 10 facts', test: () => nLearned() >= 10 },
    { id: 'l50', icon: '🧠', name: 'Big brain', desc: 'Learn 50 facts', test: () => nLearned() >= 50 },
    { id: 'l100', icon: '🏆', name: 'Centurion', desc: 'Learn 100 facts', test: () => nLearned() >= 100 },
    { id: 's3', icon: '🔥', name: 'On fire', desc: 'A 3-day streak', test: () => streakNow() >= 3 },
    { id: 's7', icon: '⚡', name: 'Week warrior', desc: 'A 7-day streak', test: () => streakNow() >= 7 },
    { id: 's30', icon: '🌋', name: 'Unstoppable', desc: 'A 30-day streak', test: () => streakNow() >= 30 },
    { id: 'd1', icon: '☀️', name: 'Daily dose', desc: 'Complete a Daily 5', test: () => S.stats.dailyDone >= 1 },
    { id: 'd7', icon: '📅', name: 'Habit formed', desc: 'Complete 7 Daily 5s', test: () => S.stats.dailyDone >= 7 },
    { id: 'q1', icon: '🎯', name: 'Quiz rookie', desc: 'Finish a quiz', test: () => S.quiz.played >= 1 },
    { id: 'qp', icon: '💯', name: 'Flawless', desc: 'A perfect quiz score', test: () => S.quiz.perfect >= 1 },
    { id: 'q100', icon: '🧩', name: 'Quiz master', desc: '100 right answers', test: () => S.quiz.correct >= 100 },
    ...Object.entries(CH_BADGE).map(([k, [icon, name]]) => ({ id: 'c-' + k, icon, name, desc: `Learn 10 ${CATS[k].name} facts`, test: () => learnedIn(k) >= 10 })),
    { id: 'globe', icon: '🌍', name: 'Globetrotter', desc: 'Learn facts from 6 different regions', test: () => new Set(AK.allItems().filter(a => S.learned[a.id] && a.region).map(a => a.region)).size >= 6 },
    { id: 'ages', icon: '⌛', name: 'Across the ages', desc: 'Learn facts from 8 different centuries', test: () => new Set(AK.allItems().filter(a => S.learned[a.id] && a.year != null).map(a => Math.floor(a.year / 100))).size >= 8 },
    { id: 'owl', icon: '🌙', name: 'Night owl', desc: 'Learn a fact after midnight', test: () => false },
    { id: 'share', icon: '📣', name: 'Spreader', desc: 'Share a fact', test: () => S.stats.shared >= 1 },
    { id: 'video', icon: '🎬', name: 'Director', desc: 'Export a fact as a video', test: () => S.stats.videos >= 1 },
    { id: 'listen', icon: '🎧', name: 'Podcaster', desc: 'Listen to 10 facts in Listen mode', test: () => S.stats.listened >= 10 },
    { id: 'deck', icon: '🃏', name: 'Card shark', desc: 'Swipe 50 cards in Knew it?', test: () => Object.keys(S.knew).length >= 50 },
  ];
  function checkBadges() {
    for (const b of BADGES) {
      if (S.badges[b.id]) continue;
      if (b.test()) {
        S.badges[b.id] = Date.now(); save();
        queuePopup({ icon: b.icon, kicker: 'Badge unlocked', title: b.name, text: b.desc + ' · +25 XP' });
        S.xp += 25; save();
      }
    }
  }

  // ------------------------------------------------------------ reward popups (queued)
  const queue = []; let showing = false;
  function queuePopup(p) { queue.push(p); if (!showing) nextPopup(); }
  function nextPopup() {
    const p = queue.shift(); if (!p) { showing = false; return; }
    showing = true;
    const w = document.createElement('div');
    w.className = 'reward' + (p.big ? ' big' : '');
    w.innerHTML = `<div class="rw-card"><div class="rw-rays"></div><div class="rw-icon">${p.icon}</div><small>${esc(p.kicker)}</small><h3>${esc(p.title)}</h3><p>${esc(p.text || '')}</p><button class="btn accent">Nice!</button></div>`;
    $('#app').append(w);
    setTimeout(() => w.classList.add('on'), 30);
    AK.haptic('success');
    AK.confetti($('.rw-card', w));
    const close = () => { w.classList.remove('on'); setTimeout(() => { w.remove(); nextPopup(); }, 300); };
    w.onclick = close;
    setTimeout(() => { if (w.isConnected) close(); }, 4200);
  }

  // ------------------------------------------------------------ daily goal ring (top-left of Home)
  const todayCount = () => { const t = AK.dayStr(0); return Object.values(S.learned).filter(ts => dayOf(ts) === t).length; };
  let goalCelebrated = '';
  function refreshRing() {
    const b = $('#goal-ring'); if (!b) return;
    const n = todayCount(), g = S.goal || 5, k = Math.min(1, n / g), done = n >= g;
    const r = 15, C = 2 * Math.PI * r;
    b.classList.toggle('done', done);
    b.innerHTML = `<svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="${r}" class="trk"/><circle cx="18" cy="18" r="${r}" class="val" style="stroke-dasharray:${C};stroke-dashoffset:${C * (1 - k)}"/></svg><span>${done ? '✓' : n}</span>`;
    b.setAttribute('aria-label', `Daily goal: ${n} of ${g} facts today`);
    if (done && goalCelebrated !== AK.dayStr(0) && S.goalDay !== AK.dayStr(0)) {
      goalCelebrated = S.goalDay = AK.dayStr(0); save();
      queuePopup({ icon: '🎯', kicker: 'Daily goal reached', title: `${g} facts today!`, text: `Your streak is now ${streakNow()} day${streakNow() === 1 ? '' : 's'} 🔥` });
    }
  }
  function openGoalSheet() {
    const n = todayCount(), g = S.goal || 5;
    const w = AK.openSheet('Today', `<div class="today">
      <div class="t-big"><b>${n}</b><span>/ ${g} facts</span></div>
      <div class="t-bar"><i style="width:${Math.min(100, n / g * 100)}%"></i></div>
      <div class="t-row"><div><b>${streakNow()}🔥</b><span>day streak</span></div><div><b>${levelOf(S.xp)}</b><span>${esc(titleOf(levelOf(S.xp)))}</span></div><div><b>${S.xp}</b><span>XP</span></div></div>
      ${heatmapHTML(10)}
      <button class="btn accent wide" data-play>✨ Open your Daily 5</button></div>`);
    $('[data-play]', w).onclick = () => { w.close(); AK.go('play'); };
  }

  // ------------------------------------------------------------ heatmap (GitHub-style activity)
  function heatmapHTML(weeks = 16) {
    const counts = {};
    Object.values(S.learned).forEach(ts => { const d = dayOf(ts); counts[d] = (counts[d] || 0) + 1; });
    const today = new Date(); const dow = (today.getDay() + 6) % 7; // Monday = 0
    const start = new Date(today); start.setDate(today.getDate() - dow - (weeks - 1) * 7);
    let cells = '';
    for (let w = 0; w < weeks; w++) for (let d = 0; d < 7; d++) {
      const x = new Date(start); x.setDate(start.getDate() + w * 7 + d);
      const key = x.toLocaleDateString('sv'), n = counts[key] || 0, fut = x > today;
      const lvl = fut ? -1 : n === 0 ? 0 : n < 3 ? 1 : n < 6 ? 2 : n < 10 ? 3 : 4;
      cells += `<i class="h${lvl}" style="grid-column:${w + 1};grid-row:${d + 1}" title="${key}: ${n}"></i>`;
    }
    const total = Object.values(counts).reduce((s, n) => s + n, 0);
    return `<div class="heat"><div class="heat-grid" style="grid-template-columns:repeat(${weeks},1fr)">${cells}</div><small>${total} facts learned · last ${weeks} weeks</small></div>`;
  }

  // ------------------------------------------------------------ profile sections
  AK.on('profile', v => {
    const l = levelOf(S.xp), cur = LEVEL_XP(l), nxt = LEVEL_XP(l + 1);
    const box = $('#pf-game', v);
    box.innerHTML = `<div class="lvl">
        <div class="lvl-badge"><b>${l}</b><small>LEVEL</small></div>
        <div class="lvl-info"><b>${esc(titleOf(l))}</b><span>${S.xp} XP · ${nxt - S.xp} to level ${l + 1}</span>
          <div class="lvl-bar"><i style="width:${Math.round((S.xp - cur) / (nxt - cur) * 100)}%"></i></div></div>
      </div>
      <div class="goalcard" role="button"><span>🎯 Today: <b>${todayCount()}/${S.goal}</b> facts</span><span class="muted">Tap for details</span></div>
      ${heatmapHTML(16)}`;
    $('.goalcard', box).onclick = openGoalSheet;
    const earned = BADGES.filter(b => S.badges[b.id]).length;
    const bx = $('#pf-badges', v);
    bx.innerHTML = `<h3 class="sec">Badges · ${earned}/${BADGES.length}</h3><div class="badges">${BADGES.map((b, i) =>
      `<button class="bdg ${S.badges[b.id] ? 'on' : ''}" data-b="${b.id}" style="--i:${i}"><span>${b.icon}</span><small>${esc(b.name)}</small></button>`).join('')}</div>`;
    $$('[data-b]', bx).forEach(el => el.onclick = () => {
      const b = BADGES.find(x => x.id === el.dataset.b);
      AK.toast(S.badges[b.id] ? `${b.name} · earned ${AK.fmtDate(new Date(S.badges[b.id]).toLocaleDateString('sv'))}` : `🔒 ${b.desc}`);
    });
  });

  // ------------------------------------------------------------ events
  AK.on('learned', () => {
    const h = new Date().getHours();
    addXP(10, 'fact');
    if (h < 5 && !S.badges.owl) { S.badges.owl = Date.now(); save(); queuePopup({ icon: '🌙', kicker: 'Badge unlocked', title: 'Night owl', text: 'Learn a fact after midnight · +25 XP' }); S.xp += 25; }
    checkBadges();
  });
  AK.on('shared', () => { addXP(5, 'share'); checkBadges(); });
  AK.on('progress', checkBadges);
  AK.on('goal', refreshRing);
  // ------------------------------------------------------------ first-use gesture tips
  function coach() {
    if (S.coached || AK.currentView !== 'feed' || AK.viewerOpen) return;
    S.coached = true; save();
    const w = document.createElement('div');
    w.id = 'coach';
    w.innerHTML = `<div class="co-hand">👆</div>
      <ul><li><b>Swipe up</b><span>next fact</span></li><li><b>Tap</b><span>pause / play</span></li><li><b>Double-tap</b><span>like ❤️</span></li><li><b>🔊 top right</b><span>narration</span></li></ul>
      <button class="btn accent">Got it</button>`;
    $('#app').append(w);
    setTimeout(() => w.classList.add('on'), 30);
    const close = () => { w.classList.remove('on'); setTimeout(() => w.remove(), 300); AK.unlockAudio(); };
    w.onclick = close; setTimeout(() => { if (w.isConnected) close(); }, 9000);
  }
  AK.on('ready', () => { if (S.onboarded && !S.coached) setTimeout(coach, 2200); });

  AK.on('ready', () => { refreshRing(); $('#goal-ring').onclick = () => { AK.unlockAudio(); openGoalSheet(); }; setTimeout(checkBadges, 1500); });

  AK.EXT.game = { addXP, levelOf, titleOf, checkBadges, todayCount, heatmapHTML, queuePopup, BADGES };

  // ------------------------------------------------------------ onboarding (first launch)
  AK.EXT.onboard = done => {
    const picks = new Set(Object.keys(S.follows));
    let goal = S.goal || 5;
    const w = document.createElement('div');
    w.id = 'onboard';
    const steps = [
      () => `<div class="ob-step ob-hello">
          <div class="ob-orbit">${['🏛️', '🪐', '🐙', '🧪', '🌍', '⚙️', '🎭', '🫀'].map((e, i) => `<span style="--i:${i}">${e}</span>`).join('')}<div class="logo">Anek<span>dot</span></div></div>
          <h2>Get smarter in<br>5 minutes a day</h2>
          <p>Swipe through short, surprising, true stories about history, the world, science, space and more.</p>
          <ul class="ob-feats"><li>🎬 Narrated mini-videos</li><li>🎯 Quizzes, streaks &amp; badges</li><li>🕰️ A Time Machine through 4,500 years</li><li>✅ Every fact has a source</li></ul>
          <button class="btn accent wide" data-next>Get started</button></div>`,
      () => `<div class="ob-step"><small class="ob-k">1 / 2</small><h2>What are you curious about?</h2><p>Pick at least 3. You can change this any time.</p>
          <div class="ob-cats">${Object.entries(CATS).map(([k, c], i) => `<button class="ob-cat ${picks.has(k) ? 'on' : ''}" data-k="${k}" style="--c:${c.color};--i:${i}"><span>${c.icon}</span><b>${esc(c.name)}</b></button>`).join('')}</div>
          <button class="btn accent wide" data-next ${picks.size < 3 ? 'disabled' : ''}>Continue</button></div>`,
      () => `<div class="ob-step"><small class="ob-k">2 / 2</small><h2>Set a daily goal</h2><p>Small and steady beats big and rare.</p>
          <div class="ob-goals">${[[3, 'Casual', '☕'], [5, 'Regular', '📖'], [10, 'Serious', '🧠'], [15, 'Insatiable', '🚀']].map(([n, l, e]) =>
            `<button class="ob-goal ${goal === n ? 'on' : ''}" data-g="${n}"><span>${e}</span><b>${l}</b><small>${n} facts / day · ~${Math.round(n * 0.6)} min</small></button>`).join('')}</div>
          ${AK.EXT.native?.canNotify ? `<label class="ob-rem"><span class="switch"><input type="checkbox" id="ob-rem" checked><i></i></span> Remind me every day at 9:00</label>` : ''}
          <button class="btn accent wide" data-next>Start swiping</button></div>`,
    ];
    let i = 0;
    const render = () => {
      w.innerHTML = steps[i]();
      $$('[data-k]', w).forEach(b => b.onclick = () => { const k = b.dataset.k; picks.has(k) ? picks.delete(k) : picks.add(k); b.classList.toggle('on'); AK.haptic('light'); $('[data-next]', w).disabled = picks.size < 3; });
      $$('[data-g]', w).forEach(b => b.onclick = () => { goal = +b.dataset.g; $$('[data-g]', w).forEach(x => x.classList.toggle('on', x === b)); AK.haptic('light'); });
      $('[data-next]', w).onclick = next;
    };
    const next = async () => {
      AK.unlockAudio();
      if (i < steps.length - 1) { i++; render(); return; }
      Object.keys(CATS).forEach(k => { if (picks.has(k)) { S.follows[k] = Date.now(); S.aff[k] = Math.max(S.aff[k] || 0, 8); } });
      S.goal = goal; S.onboarded = true; save();
      const rem = $('#ob-rem', w);
      if (rem && rem.checked) { S.settings.reminder = '09:00'; save(); AK.EXT.native.setReminder('09:00'); }
      w.classList.add('out'); setTimeout(() => w.remove(), 500);
      refreshRing();
      done();
      setTimeout(coach, 800);
    };
    render();
    $('#app').append(w);
  };
});
