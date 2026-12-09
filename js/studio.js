'use strict';
/* Studio: turns a fact into a shareable 9:16 video (canvas + MediaRecorder, with optional music) or a story / square image. */
(window.AKP = window.AKP || []).push(AK => {
  const { $, esc, S, save, cat } = AK;
  const SERIF = 'Fraunces, Georgia, serif', SANS = 'Inter, -apple-system, system-ui, sans-serif';
  const PAPER = '#f4efe6', INK = '#0b0d12';
  const host = AK.PUBLIC_URL.replace(/^https?:\/\//, '').replace(/\/$/, '');

  // ------------------------------------------------------------ assets
  async function loadFonts() {
    try { await Promise.all(['700 60px Fraunces', '500 40px Fraunces', '600 40px Inter', '700 40px Inter'].map(f => document.fonts.load(f))); } catch {}
  }
  function loadImage(a) {
    return AK.imageFor(a).then(src => new Promise(res => {
      if (!src) return res(null);
      const im = new Image(); im.crossOrigin = 'anonymous';
      im.onload = () => res(im); im.onerror = () => res(null);
      im.src = src;
    }));
  }

  // ------------------------------------------------------------ text layout
  const isNum = w => /\d/.test(w) && !/^\d{1,2}(st|nd|rd|th)$/i.test(w);
  function layout(ctx, text, font, maxW, lh) {
    ctx.font = font;
    const sp = ctx.measureText(' ').width;
    const lines = [[]]; let x = 0;
    for (const w of String(text).split(/\s+/).filter(Boolean)) {
      const ww = ctx.measureText(w).width;
      if (x > 0 && x + ww > maxW) { lines.push([]); x = 0; }
      lines[lines.length - 1].push({ w, x, ww }); x += ww + sp;
    }
    const words = []; lines.forEach((l, i) => l.forEach(o => words.push({ ...o, y: i * lh })));
    return { words, h: lines.length * lh, n: lines.length };
  }
  function fit(ctx, text, mk, maxW, maxH, start, min) {
    for (let s = start; s >= min; s -= 2) { const L = layout(ctx, text, mk(s), maxW, s * 1.22); if (L.h <= maxH) return { L, s }; }
    return { L: layout(ctx, text, mk(min), maxW, min * 1.22), s: min };
  }
  function drawWords(ctx, L, font, x0, y0, color, accent, reveal = 1, rise = 0) {
    ctx.font = font; ctx.textBaseline = 'top';
    L.words.forEach((o, i) => {
      const k = Math.max(0, Math.min(1, reveal * L.words.length - i));
      if (k <= 0) return;
      ctx.globalAlpha = k; ctx.fillStyle = isNum(o.w) ? accent : color;
      ctx.fillText(o.w, x0 + o.x, y0 + o.y + (1 - k) * rise);
    });
    ctx.globalAlpha = 1;
  }
  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  const ease = k => 1 - Math.pow(1 - Math.max(0, Math.min(1, k)), 3);

  function background(ctx, W, H, img, color, emoji, zoom = 1.08, fx = 0.5, fy = 0.4) {
    ctx.fillStyle = '#10131b'; ctx.fillRect(0, 0, W, H);
    if (img) {
      const s = Math.max(W / img.width, H / img.height) * zoom;
      const w = img.width * s, h = img.height * s;
      ctx.drawImage(img, (W - w) * fx, (H - h) * fy, w, h);
    } else {
      const g = ctx.createRadialGradient(W * 0.2, H * 0.1, 0, W * 0.2, H * 0.1, H * 0.8);
      g.addColorStop(0, color + 'cc'); g.addColorStop(1, 'transparent');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 0.2; ctx.font = `${W * 0.6}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(emoji, W / 2, H * 0.45); ctx.textAlign = 'left'; ctx.globalAlpha = 1;
    }
    const sh = ctx.createLinearGradient(0, 0, 0, H);
    sh.addColorStop(0, 'rgba(11,13,18,.7)'); sh.addColorStop(0.22, 'rgba(11,13,18,.2)'); sh.addColorStop(0.55, 'rgba(11,13,18,.35)'); sh.addColorStop(1, 'rgba(11,13,18,.96)');
    ctx.fillStyle = sh; ctx.fillRect(0, 0, W, H);
  }
  function brand(ctx, W, x, y, size) {
    ctx.textBaseline = 'top'; ctx.font = `700 ${size}px ${SERIF}`;
    ctx.fillStyle = PAPER; ctx.fillText('Anek', x, y);
    ctx.fillStyle = '#e9b44c'; ctx.fillText('dot', x + ctx.measureText('Anek').width, y);
  }
  function kicker(ctx, x, y, size, color, text) {
    ctx.font = `700 ${size}px ${SANS}`; ctx.textBaseline = 'middle';
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x + size * 0.35, y, size * 0.32, 0, 7); ctx.fill();
    ctx.letterSpacing = '2px'; ctx.fillText(text.toUpperCase(), x + size * 1.1, y); ctx.letterSpacing = '0px';
  }

  // ------------------------------------------------------------ video
  function plan(a) {
    const scenes = [a.title, ...a.text].map((t, i) => ({ t, d: Math.max(2.6, t.split(/\s+/).length / 2.5 + (i ? 1.4 : 1.6)) }));
    scenes.push({ outro: true, t: a.more || '', d: a.more ? Math.max(3.4, a.more.split(/\s+/).length / 2.6 + 1.6) : 2.8 });
    let o = 0; scenes.forEach(s => { s.o = o; o += s.d; });
    return { scenes, T: o };
  }
  function makeVideoFrame(ctx, W, H, a, img) {
    const c = cat(a.cat), color = c.color, emoji = (a.emoji && a.emoji.length ? a.emoji : [c.icon]);
    const P = plan(a), pad = W * 0.075, maxW = W - pad * 2;
    const hookFit = fit(ctx, a.title, s => `700 ${s}px ${SERIF}`, maxW, H * 0.34, Math.round(W * 0.094), Math.round(W * 0.06));
    const dockL = layout(ctx, a.title, `600 ${Math.round(W * 0.045)}px ${SERIF}`, maxW, W * 0.045 * 1.22);
    const caps = a.text.map(t => fit(ctx, t, s => `600 ${s}px ${SANS}`, maxW - W * 0.09, H * 0.34, Math.round(W * 0.06), Math.round(W * 0.04)));
    const moreFit = a.more ? fit(ctx, a.more, s => `500 ${s}px ${SERIF}`, maxW - W * 0.09, H * 0.3, Math.round(W * 0.056), Math.round(W * 0.038)) : null;
    const FOCI = [[0.5, 0.4], [0.3, 0.35], [0.7, 0.55], [0.4, 0.65], [0.6, 0.3]];
    return t => {
      const si = Math.max(0, P.scenes.findIndex(s => t >= s.o && t < s.o + s.d)); const sc = P.scenes[si === -1 ? P.scenes.length - 1 : si];
      const lt = t - sc.o;
      // background with a slow camera move between scene foci
      const f0 = FOCI[Math.max(0, si - 1) % FOCI.length], f1 = FOCI[si % FOCI.length], k = ease(lt / 1.6);
      background(ctx, W, H, img, color, emoji[0], 1.1 + 0.15 * (t / P.T), f0[0] + (f1[0] - f0[0]) * k, f0[1] + (f1[1] - f0[1]) * k);
      // header
      brand(ctx, W, pad, H * 0.05, Math.round(W * 0.05));
      kicker(ctx, pad, H * 0.115, Math.round(W * 0.03), color, c.name);
      if (sc.outro) {
        const k2 = ease(lt / 0.6);
        ctx.globalAlpha = k2;
        if (moreFit) {
          const ch = moreFit.L.h + W * 0.2, cy = H * 0.42 - ch / 2;
          ctx.fillStyle = 'rgba(11,13,18,.7)'; rr(ctx, pad, cy, maxW, ch, W * 0.04); ctx.fill();
          ctx.fillStyle = color; ctx.font = `700 ${Math.round(W * 0.032)}px ${SANS}`; ctx.textBaseline = 'top'; ctx.fillText('💡 DID YOU KNOW?', pad + W * 0.045, cy + W * 0.05);
          drawWords(ctx, moreFit.L, `500 ${moreFit.s}px ${SERIF}`, pad + W * 0.045, cy + W * 0.12, PAPER, color, ease(lt / 1.8), 10);
        }
        ctx.textAlign = 'center';
        ctx.font = `700 ${Math.round(W * 0.085)}px ${SERIF}`; ctx.textBaseline = 'middle';
        const by = moreFit ? H * 0.72 : H * 0.45;
        ctx.fillStyle = PAPER; const wA = ctx.measureText('Anek').width, wD = ctx.measureText('dot').width;
        ctx.textAlign = 'left'; ctx.fillText('Anek', W / 2 - (wA + wD) / 2, by); ctx.fillStyle = '#e9b44c'; ctx.fillText('dot', W / 2 - (wA + wD) / 2 + wA, by);
        ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(244,239,230,.8)'; ctx.font = `600 ${Math.round(W * 0.034)}px ${SANS}`;
        ctx.fillText('Follow for a new fact every day', W / 2, by + W * 0.09);
        ctx.fillStyle = 'rgba(244,239,230,.5)'; ctx.font = `500 ${Math.round(W * 0.028)}px ${SANS}`; ctx.fillText(host, W / 2, by + W * 0.15);
        ctx.textAlign = 'left'; ctx.globalAlpha = 1;
      } else if (si === 0) {
        const L = hookFit.L, y = H * 0.44 - L.h / 2;
        drawWords(ctx, L, `700 ${hookFit.s}px ${SERIF}`, pad, y, PAPER, color, Math.min(1, lt / (L.words.length * 0.11 + 0.2)), H * 0.02);
      } else {
        const dk = ease(lt / 0.5);
        ctx.globalAlpha = 0.92 * dk; drawWords(ctx, dockL, `600 ${Math.round(W * 0.045)}px ${SERIF}`, pad, H * 0.16, PAPER, color); ctx.globalAlpha = 1;
        const cf = caps[si - 1], ch = cf.L.h + W * 0.1, cy = H * 0.47 - ch / 2 + (1 - ease(lt / 0.55)) * H * 0.02;
        const out = sc.d - lt < 0.35 ? (sc.d - lt) / 0.35 : 1;
        ctx.globalAlpha = Math.min(ease(lt / 0.4), out);
        ctx.fillStyle = 'rgba(11,13,18,.66)'; rr(ctx, pad, cy, maxW, ch, W * 0.035); ctx.fill();
        ctx.fillStyle = color; ctx.fillRect(pad, cy + W * 0.03, W * 0.008, ch - W * 0.06);
        drawWords(ctx, cf.L, `600 ${cf.s}px ${SANS}`, pad + W * 0.05, cy + W * 0.05, PAPER, color, Math.min(1, lt / Math.max(0.8, sc.d * 0.55)), 8);
        ctx.globalAlpha = 1;
      }
      // emoji sticker
      if (!sc.outro) {
        const e = emoji[si % emoji.length], b = Math.sin(t * 2.2) * W * 0.012, pop = Math.min(1, ease(lt / 0.5) * 1.15);
        ctx.save(); ctx.translate(pad + W * 0.07, H * 0.8 + b); ctx.rotate(-0.1 + Math.sin(t * 1.4) * 0.06); ctx.scale(pop, pop);
        ctx.font = `${Math.round(W * 0.12)}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(e, 0, 0); ctx.restore(); ctx.textAlign = 'left';
      }
      // progress segments
      const segs = P.scenes.length, gap = W * 0.01, sw = (W - pad * 2 - gap * (segs - 1)) / segs;
      P.scenes.forEach((s, i) => {
        const x = pad + i * (sw + gap), y = H - H * 0.035;
        ctx.fillStyle = 'rgba(244,239,230,.22)'; rr(ctx, x, y, sw, W * 0.006, W * 0.003); ctx.fill();
        const fk = Math.max(0, Math.min(1, (t - s.o) / s.d));
        if (fk > 0) { ctx.fillStyle = color; rr(ctx, x, y, sw * fk, W * 0.006, W * 0.003); ctx.fill(); }
      });
    };
  }

  // soft synth pad + a pluck on each scene change
  function music(ac, dest, P) {
    const master = ac.createGain(); master.gain.value = 0.0001; master.connect(dest);
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1100; lp.connect(master);
    const t0 = ac.currentTime + 0.05, T = P.T;
    master.gain.exponentialRampToValueAtTime(0.22, t0 + 1.2);
    master.gain.setValueAtTime(0.22, t0 + T - 1.6); master.gain.exponentialRampToValueAtTime(0.0001, t0 + T);
    const chords = [[220, 261.63, 329.63], [174.61, 220, 261.63], [261.63, 329.63, 392], [196, 246.94, 293.66]];
    for (let i = 0, t = 0; t < T; i++, t += 4) {
      chords[i % 4].forEach((f, j) => {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = j ? 'sine' : 'triangle'; o.frequency.value = f; o.detune.value = (j - 1) * 6;
        g.gain.setValueAtTime(0.0001, t0 + t); g.gain.exponentialRampToValueAtTime(0.12, t0 + t + 1.2); g.gain.exponentialRampToValueAtTime(0.0001, t0 + t + 4.4);
        o.connect(g).connect(lp); o.start(t0 + t); o.stop(t0 + t + 4.5);
      });
      const b = ac.createOscillator(), bg = ac.createGain(); b.type = 'sine'; b.frequency.value = chords[i % 4][0] / 2;
      bg.gain.setValueAtTime(0.0001, t0 + t); bg.gain.exponentialRampToValueAtTime(0.18, t0 + t + 0.3); bg.gain.exponentialRampToValueAtTime(0.0001, t0 + t + 3.9);
      b.connect(bg).connect(master); b.start(t0 + t); b.stop(t0 + t + 4);
    }
    P.scenes.forEach(s => {
      const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = 880 * (s.outro ? 1.5 : 1);
      g.gain.setValueAtTime(0.0001, t0 + s.o); g.gain.exponentialRampToValueAtTime(0.09, t0 + s.o + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + s.o + 0.6);
      o.connect(g).connect(master); o.start(t0 + s.o); o.stop(t0 + s.o + 0.7);
    });
  }

  const pickMime = () => ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
    .find(m => window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m));

  async function video(a) {
    const canvas = document.createElement('canvas');
    if (!window.MediaRecorder || !canvas.captureStream || !pickMime()) { AK.toast('Video export isn’t supported here: try the story image'); image(a, 'story'); return; }
    const W = 720, H = 1280; canvas.width = W; canvas.height = H;
    AK.activePlayer()?.pause(true);
    const w = AK.openSheet('🎬 Your video', `<div class="studio"><div class="st-stage"></div><div class="st-prog"><i></i></div><p class="st-msg">Preparing…</p><div class="st-act"></div></div>`, '', cat(a.cat).color);
    $('.st-stage', w).append(canvas);
    const feed = AK.activeFeed(); feed?.suspend();
    let cancelled = false; const close0 = w.close; w.close = () => { cancelled = true; close0(); feed?.resume(); };
    await loadFonts();
    const img = await loadImage(a);
    const ctx = canvas.getContext('2d');
    let frame = makeVideoFrame(ctx, W, H, a, img);
    try { frame(0); canvas.toDataURL('image/jpeg', 0.1); } catch { frame = makeVideoFrame(ctx, W, H, a, null); } // tainted image: fall back to graphic background
    const P = plan(a);
    const tracks = [...canvas.captureStream(30).getVideoTracks()];
    let ac = null;
    if (S.settings.music) {
      try { ac = new (window.AudioContext || window.webkitAudioContext)(); const dest = ac.createMediaStreamDestination(); music(ac, dest, P); tracks.push(...dest.stream.getAudioTracks()); } catch { ac = null; }
    }
    const mime = pickMime();
    const rec = new MediaRecorder(new MediaStream(tracks), { mimeType: mime, videoBitsPerSecond: 4_500_000 });
    const chunks = []; rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    const stopped = new Promise(r => { rec.onstop = r; });
    rec.start(250);
    const start = performance.now();
    await new Promise(res => {
      const step = () => {
        if (cancelled) return res();
        const t = (performance.now() - start) / 1000;
        frame(Math.min(t, P.T - 0.001));
        const k = Math.min(1, t / P.T);
        $('.st-prog i', w).style.width = (k * 100) + '%';
        $('.st-msg', w).textContent = `Recording… ${Math.round(k * 100)}%`;
        if (t >= P.T + 0.15) return res();
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
    rec.stop(); await stopped; try { ac?.close(); } catch {}
    if (cancelled) return;
    const ext = mime.includes('mp4') ? 'mp4' : 'webm';
    const blob = new Blob(chunks, { type: mime.split(';')[0] });
    const url = URL.createObjectURL(blob);
    S.stats.videos++; save(); AK.emit('progress'); AK.EXT.game?.addXP(15, 'video');
    $('.st-stage', w).innerHTML = `<video src="${url}" playsinline autoplay loop controls muted></video>`;
    $('.st-prog', w).style.visibility = 'hidden';
    $('.st-msg', w).textContent = `${Math.round(P.T)} s · ${(blob.size / 1e6).toFixed(1)} MB · ${ext.toUpperCase()}${ext === 'webm' ? ' (convert to MP4 for Instagram)' : ''}`;
    const name = `anekdot-${a.id}.${ext}`;
    $('.st-act', w).innerHTML = `<button class="btn accent wide" data-sh>${AK.ICON.share} Share video</button><button class="btn ghost wide" data-dl>${AK.ICON.download} Save</button>`;
    $('[data-sh]', w).onclick = () => AK.EXT.native.shareFile(blob, name, a.title);
    $('[data-dl]', w).onclick = () => { AK.downloadBlob(blob, name); AK.toast('Saved'); };
  }

  // ------------------------------------------------------------ images
  async function image(a, kind = 'story') {
    const W = 1080, H = kind === 'square' ? 1080 : 1920;
    const c = cat(a.cat), color = c.color, emoji = (a.emoji && a.emoji.length ? a.emoji : [c.icon]);
    await loadFonts();
    const img = await loadImage(a);
    const draw = useImg => {
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      const ctx = cv.getContext('2d'); const pad = 80, maxW = W - pad * 2;
      background(ctx, W, H, useImg ? img : null, color, emoji[0], 1.05, 0.5, kind === 'square' ? 0.4 : 0.2);
      if (kind === 'story') { const g = ctx.createLinearGradient(0, H * 0.3, 0, H * 0.6); g.addColorStop(0, 'rgba(11,13,18,0)'); g.addColorStop(1, 'rgba(11,13,18,.92)'); ctx.fillStyle = g; ctx.fillRect(0, H * 0.3, W, H * 0.7); }
      brand(ctx, W, pad, kind === 'square' ? 64 : 96, 52);
      ctx.font = `${kind === 'square' ? 64 : 84}px serif`; ctx.textBaseline = 'top'; ctx.textAlign = 'right'; ctx.fillText(emoji.slice(0, 3).join(''), W - pad, kind === 'square' ? 56 : 86); ctx.textAlign = 'left';
      if (kind === 'square') {
        const tf = fit(ctx, a.title, s => `700 ${s}px ${SERIF}`, maxW, 330, 86, 52);
        const bf = fit(ctx, a.text[0], s => `500 ${s}px ${SANS}`, maxW, 230, 40, 28);
        const y0 = H - 110 - bf.L.h - 40 - tf.L.h;
        kicker(ctx, pad, y0 - 50, 30, color, c.name);
        drawWords(ctx, tf.L, `700 ${tf.s}px ${SERIF}`, pad, y0, PAPER, color);
        drawWords(ctx, bf.L, `500 ${bf.s}px ${SANS}`, pad, y0 + tf.L.h + 36, 'rgba(244,239,230,.88)', color);
      } else {
        const body = a.text.join(' ');
        const tf = fit(ctx, a.title, s => `700 ${s}px ${SERIF}`, maxW, 420, 92, 56);
        const bf = fit(ctx, body, s => `500 ${s}px ${SANS}`, maxW - 80, 560, 44, 30);
        const mf = a.more ? fit(ctx, a.more, s => `500 ${s}px ${SERIF}`, maxW - 80, 300, 38, 28) : null;
        let y = H - 140 - (mf ? mf.L.h + 150 : 0) - (bf.L.h + 100) - 50 - tf.L.h;
        kicker(ctx, pad, y - 55, 32, color, c.name);
        drawWords(ctx, tf.L, `700 ${tf.s}px ${SERIF}`, pad, y, PAPER, color); y += tf.L.h + 50;
        ctx.fillStyle = 'rgba(11,13,18,.62)'; rr(ctx, pad, y, maxW, bf.L.h + 100, 36); ctx.fill();
        ctx.fillStyle = color; ctx.fillRect(pad, y + 30, 8, bf.L.h + 40);
        drawWords(ctx, bf.L, `500 ${bf.s}px ${SANS}`, pad + 50, y + 50, PAPER, color); y += bf.L.h + 130;
        if (mf) {
          ctx.fillStyle = color; ctx.font = `700 28px ${SANS}`; ctx.textBaseline = 'top'; ctx.fillText('💡 DID YOU KNOW?', pad, y);
          drawWords(ctx, mf.L, `500 ${mf.s}px ${SERIF}`, pad, y + 50, 'rgba(244,239,230,.9)', color);
        }
      }
      ctx.fillStyle = 'rgba(244,239,230,.55)'; ctx.font = `600 28px ${SANS}`; ctx.textBaseline = 'bottom'; ctx.textAlign = 'center';
      ctx.fillText(`${host} · photo: Wikimedia Commons`, W / 2, H - 50); ctx.textAlign = 'left';
      return cv;
    };
    let cv = draw(!!img), blob;
    try { blob = await new Promise((res, rej) => { try { cv.toBlob(b => b ? res(b) : rej(), 'image/png'); } catch (e) { rej(e); } }); }
    catch { cv = draw(false); blob = await new Promise(res => cv.toBlob(res, 'image/png')); }
    const url = URL.createObjectURL(blob);
    const w = AK.openSheet(kind === 'square' ? '◻️ Square post' : '🖼️ Story image', `<div class="studio"><div class="st-stage ${kind}"><img src="${url}" alt="${esc(a.title)}"></div>
      <div class="st-act"><button class="btn accent wide" data-sh>${AK.ICON.share} Share image</button><button class="btn ghost wide" data-dl>${AK.ICON.download} Save</button></div></div>`, '', color);
    const name = `anekdot-${a.id}-${kind}.png`;
    $('[data-sh]', w).onclick = () => AK.EXT.native.shareFile(blob, name, a.title);
    $('[data-dl]', w).onclick = () => { AK.downloadBlob(blob, name); AK.toast('Saved'); };
  }

  AK.EXT.studio = { video, image };
});
