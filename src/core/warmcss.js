// @ts-check
// Page-side warm-up (docs/PERFORMANCE.md, rule 1, for the HUD): the browser rasterises page content on the GPU and makes a
// GPU pipeline the first time it meets a new kind of drawing (an animated box-shadow, a filter, a rotated arrow). Measured:
// the first `.wslot.flare` animation of a mission stalled a frame for 400-600 ms, with no script running in it. Here, behind
// the loading screen, a copy of the HUD plays its effects once, nearly transparent and above everything, so every such
// pipeline exists before play. Nothing of it can be seen (opacity 0.004 over the loading screen: at most one step of 8-bit colour; then removed).
//
// New HUD effects: add the class that starts them to EFFECTS below (selector inside the HUD copy -> classes to add).
const EFFECTS = [
  ['.wslot', 'flare'], ['.vitals', 'hit'], ['#h-boss', 'hit target'], ['#h-mini', 'hit'], ['.vrow .n', 'pop'], ['#h-goal', 'pop'], ['#h-scrap', 'pulse'],
  ['#h-hp', 'low'], ['#h-en', 'low'], ['#h-ht', 'hot over'], ['#h-tut', ''],
  ['#h-vent', 'ready'], ['#h-use', 'ready live'], ['.lowvig', 'on'], ['.newmark', ''], ['.pstat', ''], ['.mklab', ''],
  ['#h-boss .bk', 'f-phase'], ['.bk-stag', 'down'], ['.bk-call', 'on'], ['.bk-rage', 'on'], ['.bk-ward', ''], ['#bk-hit', 'on'], // the boss bar's second storey (ui/bossbar.js)
  ['.sqm', ''], // the squad marker's chips (ui/squadmark.js)
];
const FLOATS = ['dmg', 'crit', 'heal', 'scrap', 'warn', 'cozy', 'horror', 'dmg soft', 'crit soft', 'dmg plate', 'grim', 'side', 'dmg merged'];
/** @returns {Promise<void>} */
const frame = () => new Promise((res) => { let done = false; const go = () => { if (!done) { done = true; res(); } }; requestAnimationFrame(go); setTimeout(go, 50); });

// The slot flare once more: one slot of each kind, on its own and drawn frame by frame at its own speed (ui/style.css
// `.wslot.flare`, 0.5 s). warmCss plays it squeezed into 36 ms inside the whole HUD copy, and that does not cover it: the first
// back unit to come ready mid-fight still stalled a frame 55-80 ms with the page idle, the GPU process building a raster
// pipeline (Chrome trace: RasterDecoderImpl::DoEndRasterCHROMIUM waiting on a Dawn worker task). Measured 2026-12-07 on mission
// 8, both layers: a lone copy drawn through its whole animation takes that cost and the real flares after it stay at an ordinary
// frame; squeezed, or with only a few frames of it drawn (alongside the scene warm-up, whose batches hold the page up to
// 280 ms), it does not. So this runs after the scene warm-up (main.js, still behind the loading screen) and counts drawn frames.
// A back slot (its thumbnail inside the flare) and the pilot special (no thumbnail) are the two kinds that flare in play.
const flared = new Set();
/** @param {any} ui @returns {Promise<number>} ms taken (0 when already done for this layer) */
export async function warmFlare(ui) {
  if (!ui || !ui.root || !ui.hudEl) return 0;
  const key = document.body.getAttribute('data-theme') || '';
  if (flared.has(key)) return 0;
  flared.add(key);
  const picks = [ui.hudEl.querySelector('#h-back0') || ui.hudEl.querySelector('#h-back1'), ui.hudEl.querySelector('#h-spec')].filter(Boolean);
  if (!picks.length) return 0;
  const t0 = performance.now(), box = document.createElement('div');
  box.id = 'warmcss-flare'; box.setAttribute('aria-hidden', 'true');
  box.style.cssText = 'position:absolute;inset:0;opacity:0.004;pointer-events:none;z-index:2147483647;overflow:hidden';
  const one = document.createElement('div'); one.id = 'hud'; // the HUD's own rules match by id, as in warmCss's copy
  const arms = document.createElement('div'); arms.className = 'arms'; one.appendChild(arms); box.appendChild(one);
  // dressed as play shows a slot coming ready (ui.js, the HUD update): its meter full and its label set. At load the meter is empty and
  // the label blank, and the market layer's slot (a striped meter fill, a wider label) then warmed nothing: 116x62 against the
  // 155x81 it is in play, and the first real flare still stalled 70 ms
  const copies = picks.map((n) => {
    const c = /** @type {HTMLElement} */ (n.cloneNode(true)); c.removeAttribute('id'); c.classList.remove('ready', 'flare', 'hidden');
    const i = /** @type {HTMLElement | null} */ (c.querySelector('.meter i')); if (i) i.style.width = '100%';
    const bn = c.querySelector('.key .bn'); if (bn && !bn.textContent) bn.textContent = key === 'horror' ? 'RDY' : 'ready';
    arms.appendChild(c); return c;
  });
  const B = document.body.classList, held = ['flyover', 'bosscard'].filter((c) => B.contains(c)); // body.flyover hides #hud (see warmCss)
  for (const c of held) B.remove(c);
  try {
    ui.root.appendChild(box);
    // the thumbnail must be drawn inside the flare, so the copies' pictures are decoded first (a fresh copy of an <img> is not, at once)
    await Promise.all([...box.querySelectorAll('img')].map((im) => (im.decode ? im.decode().catch(() => undefined) : undefined)));
    await frame(); await frame();
    for (const c of copies) c.classList.add('ready', 'flare');
    // the whole 0.5 s, drawn: at least 30 frames and 560 ms, capped at 2 s. frame() also moves on after 50 ms without one, so a
    // tab in the background (no animation frames) does not hold the loading screen; the page is free here, so frames do come
    const s = performance.now(); let n = 0;
    while ((n < 30 || performance.now() - s < 560) && performance.now() - s < 2000) { await frame(); n++; }
  } finally { box.remove(); for (const c of held) B.add(c); }
  return Math.round(performance.now() - t0);
}

// The browser keeps those pipelines for the rest of the session, so this runs once per layer (the two HUD looks differ),
// not before every mission: later loads skip its 0.7 s.
const done = new Set();
export async function warmCss(ui, ms = 700) {
  if (!ui || !ui.root || !ui.hudEl) return 0;
  const key = document.body.getAttribute('data-theme') || '';
  if (done.has(key)) return 0;
  done.add(key);
  const t0 = performance.now(), box = document.createElement('div');
  box.id = 'warmcss-box';
  box.setAttribute('aria-hidden', 'true');
  box.style.cssText = 'position:absolute;inset:0;opacity:0.004;pointer-events:none;z-index:2147483647;overflow:hidden';
  const fastStyle = document.createElement('style');
  fastStyle.textContent = '#warmcss-box, #warmcss-box *, #warmcss-box *::before, #warmcss-box *::after { animation-delay: 0s !important; animation-duration: 0.036s !important; transition-delay: 0s !important; transition-duration: 0.036s !important; }';
  box.appendChild(fastStyle);
  // the opening (game/cine.js) has already put `flyover` on the body, which hides #hud outright (opacity 0): the copy would
  // then draw nothing and warm nothing. Lifted for the warm-up only; the loading screen still covers the real HUD.
  const B = document.body.classList, held = ['flyover', 'bosscard'].filter((c) => B.contains(c));
  for (const c of held) B.remove(c);
  try {
    // the HUD as shown (ids kept so the HUD's own rules match; this copy comes after the real one, so lookups by id find the real one)
    const hud = ui.hudEl.cloneNode(true); hud.classList.remove('hidden');
    for (const [sel, cls] of EFFECTS) for (const n of hud.querySelectorAll(sel)) { n.classList.remove('hidden'); for (const c of cls.split(' ')) if (c) n.classList.add(c); }
    { const hb = hud.querySelector('#h-boss'); if (hb) {
      const q = (s) => hb.querySelector(s);
      if (q('.bk-ticks')) q('.bk-ticks').innerHTML = '<i style="left:33%"></i><i style="left:66%"></i>';
      if (q('.bk-lab')) q('.bk-lab').textContent = 'Fluster';
      if (q('.bk-ph')) q('.bk-ph').textContent = 'Helping 1 of 3';
      if (q('.bk-ward')) q('.bk-ward').textContent = 'Looked after';
      if (q('.bk-rage')) q('.bk-rage').textContent = 'Patience 0:30';
      if (q('.bk-parts')) q('.bk-parts').innerHTML = '<span class="bk-chip bk-part"><b></b>Aa</span><span class="bk-chip bk-part hot"><b></b>Bb</span><span class="bk-chip bk-part gone"><b></b>Cc</span>';
    } }
    for (const i of hud.querySelectorAll('.meter i, .meter b, .bk-m i, .bk-part b')) i.style.width = '60%'; // bars that are empty at load (the leader's, cozy: a striped fill) must be drawn too
    const big = hud.querySelector('.vitals'); if (big) { const v = big.cloneNode(true); v.classList.remove('hit'); v.classList.add('hitbig'); hud.appendChild(v); }
    const bfull = hud.querySelector('#h-boss'); if (bfull) { const b2 = /** @type {HTMLElement} */ (bfull.cloneNode(true)); b2.id = ''; b2.classList.remove('target', 'hit'); const bk2 = b2.querySelector('.bk'); if (bk2) bk2.classList.remove('f-phase'); const st2 = b2.querySelector('.bk-stag'); if (st2) st2.classList.remove('down'); hud.appendChild(b2); }
    const arrows = [...hud.querySelectorAll('.tarrow')], kinds = ['', 'near', 'big', 'boss', 'near big'];
    arrows.forEach((a, i) => { if (i >= kinds.length) return; a.className = ('tarrow ' + kinds[i]).trim(); a.style.transform = `translate(${120 + i * 90}px, ${160 + i * 40}px) translate(-50%, -50%) rotate(${0.4 + i}rad)`; });
    const buffs = hud.querySelector('#h-buffs'); if (buffs) for (const k of ['', 'bad', 'soon']) { const s = document.createElement('span'); s.className = ('buff ' + k).trim(); s.innerHTML = 'Aa <b>9</b>'; buffs.appendChild(s); }
    { const nm = /** @type {HTMLElement | null} */ (hud.querySelector('.newmark'));
      if (nm) { const sp = nm.querySelector('span'); if (sp) sp.textContent = 'Aa Bb'; nm.style.transform = 'translate(340px, 220px) translate(-50%, -100%)'; }
      const ps = /** @type {HTMLElement | null} */ (hud.querySelector('.pstat'));
      if (ps) { ps.textContent = 'SLOWED 2.0'; ps.style.transform = 'translate(460px, 220px) translate(-50%, -100%)'; }
      const mks = [...hud.querySelectorAll('.mklab')];
      mks.forEach((mk, idx) => {
        const el = /** @type {HTMLElement} */ (mk);
        el.textContent = 'BEACON';
        el.style.setProperty('--c', idx ? '#ffc830' : '#3ddc84');
        if (idx === 1) el.classList.add('off');
        el.style.transform = `translate(${560 + idx * 80}px, 220px) translate(-50%, -100%)`;
      });
      const cap = hud.querySelector('.capstrip');
      if (cap) cap.innerHTML = '<span>Aa Bb</span>';
      const uNm = hud.querySelector('#h-use .nm');
      if (uNm) uNm.textContent = 'Use';
      const tut = hud.querySelector('#h-tut');
      if (tut) {
        tut.innerHTML = '<span class="kcap">E</span><span>Aa Bb</span>';
        const tutM = /** @type {HTMLElement} */ (tut.cloneNode(true));
        tutM.id = '';
        tutM.classList.add('moment');
        hud.appendChild(tutM);
      }
      const gp = /** @type {HTMLElement | null} */ (hud.querySelector('.goalptr'));
      if (gp) {
        gp.style.display = 'block';
        gp.style.transform = 'translate(620px, 140px)';
        if (gp.firstElementChild) /** @type {HTMLElement} */ (gp.firstElementChild).style.transform = 'rotate(0.5rad) translateX(18px)';
        if (gp.lastElementChild) gp.lastElementChild.textContent = '99 m';
      }
      const sqm0 = /** @type {HTMLElement | null} */ (hud.querySelector('.sqm'));
      if (sqm0) {
        const shapes = ['any', 'wall', 'line', 'hunt', 'pack', 'nest', 'batt', 'cell'];
        shapes.forEach((sh, idx) => {
          const sq = /** @type {HTMLElement} */ (idx === 0 ? sqm0 : sqm0.cloneNode(true));
          sq.classList.remove('hidden');
          const ic = sq.querySelector('i'), b = sq.querySelector('b'), pp = sq.querySelector('.pp'), em = sq.querySelector('em');
          if (ic) ic.className = sh;
          if (b) b.textContent = 'SQUAD';
          if (pp) pp.innerHTML = '<u class="on"></u><u></u><s>+1</s>';
          if (em) { em.className = idx % 3 === 0 ? 'ld gd' : idx % 3 === 1 ? 'ld' : 'ld off'; em.textContent = 'LEAD'; }
          sq.style.transform = `translate(${180 + idx * 110}px, 360px) translate(-50%, -100%)`;
          if (idx > 0) hud.appendChild(sq);
        });
      }
      const hpRow = hud.querySelector('#h-hp');
      if (hpRow && !hpRow.querySelector('.wardbar')) {
        for (const cls of ['wardbar', 'wardbar full', 'wardbar down']) {
          const wb = document.createElement('div'); wb.className = cls; wb.innerHTML = '<i style="width:60%"></i>'; hpRow.appendChild(wb);
        }
      }
    }
    box.appendChild(hud);
    { const bn = document.createElement('div'); bn.id = 'banner';
      for (const k of ['info', 'warn', 'bad', 'info out']) { const d = document.createElement('div'); d.className = 'panel bn ' + k; d.textContent = 'Aa Bb Cc'; bn.appendChild(d); }
      box.appendChild(bn);
      const wg = document.createElement('div'); wg.id = 'wingcard'; wg.className = 'panel first';
      wg.innerHTML = '<canvas width="64" height="64"></canvas><div><b class="wn">LINE 22</b><i class="wr">WINGMATE</i><span class="wl">Aa Bb</span></div>';
      const wcv = wg.querySelector('canvas'), wcx = wcv && wcv.getContext('2d');
      if (wcx) { wcx.fillStyle = '#2a3a34'; wcx.fillRect(0, 0, 64, 64); }
      box.appendChild(wg);
    }
    // floating numbers, at the scales they are drawn at
    const fl = document.createElement('div'); fl.className = ui.floats ? ui.floats.className : ''; if (ui.floats && ui.floats.id) fl.id = ui.floats.id;
    FLOATS.forEach((c, i) => { const d = document.createElement('div'); d.className = 'ft ' + c; d.textContent = '+12'; d.style.transform = `translate(${200 + i * 70}px, 300px) translate(-50%, -50%) scale(${0.7 + i * 0.1})`; d.style.opacity = '1'; fl.appendChild(d); });
    box.appendChild(fl);
    // the results overlay card (ui.showResult), so endMission at the close of a fight does not build its pipelines cold
    /* with a small picture standing in for the postcard, so the scaled photograph beside the ticket is drawn once here too */
    const pc = Object.assign(document.createElement('canvas'), { width: 16, height: 9 }), pg = pc.getContext('2d'); if (pg) { pg.fillStyle = '#b98'; pg.fillRect(0, 0, 16, 9); pg.fillStyle = '#465'; pg.fillRect(3, 2, 7, 5); }
    const pic = pc.toDataURL('image/jpeg', 0.84);
    const res = document.createElement('div'); res.className = 'overlay res-ov win';
    res.innerHTML = '<div class="panel card result thanks"><div class="res-kicker"><span>Aa</span><span>Bb</span></div><h1 class="h">Aa</h1><div class="subt">Bb</div><div class="war-brief"><b>Aa</b><span>Bb</span></div><div class="thankrow"><div class="notes"><div class="stamp">Cc</div><div class="tnote"><i>Dd</i><span>Ee</span></div></div><div class="tipjar"><div class="jar"><div class="fill" style="height:50%"></div><span>+9</span></div></div></div><div class="rgot"><span class="rg new"><b>Aa</b>Bb</span><span class="rg gift"><b>Cc</b>Dd</span><span class="rg shop"><b>1</b>Ee</span></div><div class="res-body pic"><div class="postcard"><img src="' + pic + '" alt=""><span>Aa</span></div><div class="ticket"><div class="tk-h"><span>Aa</span><span>Bb</span></div><div class="lines"><span>Aa</span><span class="a">+9</span><span class="tot">Bb</span><span class="a tot">+9</span></div><div class="lines notes"><span class="mute">Cc</span><span class="a mute">1</span></div></div></div><div class="btns"><button class="btn">Dd</button></div></div>';
    box.appendChild(res);
    /* the veil that covers the last moment of a fight (ui.battleVeil): its full-screen gradients were first drawn 0.4 s before the results, a 64 ms raster. Same id as the real one, after it, as with the HUD copy above */
    const veil = document.createElement('div'); veil.id = 'fade'; veil.className = 'on';
    veil.innerHTML = '<div class="veil-card vc-win" aria-hidden="true"><b>Aa</b><small>Bb</small></div>';
    box.appendChild(veil);
    ui.root.appendChild(box);
    /* the picture has to be decoded before the frames below, or it is never drawn in the copy: its pipeline was then built by the results screen, a 65 ms raster */
    const pim = res.querySelector('img'); if (pim && pim.decode) { try { await pim.decode(); } catch { /* a picture that will not decode warms nothing; the rest still does */ } }
    const fast = ms >= 600;
    const waitMs = (d) => { const start = performance.now(); return (async () => { while (performance.now() - start < d) await frame(); })(); };
    await waitMs(fast ? 55 : ms * 0.45);
    // then the way play shows it: a slot that was recharging (not ready, meter part full) turns ready and flares in the same
    // frame. Measured: the dash slot doing exactly this stalled a frame 330-430 ms even after the flare above had been played.
    const slots = [...hud.querySelectorAll('.wslot')], meter = (s, w) => { const i = s.querySelector('.meter i'); if (i) i.style.width = w; };
    for (const s of slots) { s.classList.remove('ready', 'flare'); meter(s, '40%'); }
    await frame(); await frame();
    for (const s of slots) { s.classList.add('ready', 'flare'); meter(s, '100%'); }
    for (const t of hud.querySelectorAll('.tut')) t.classList.add('done');
    for (const b of box.querySelectorAll('.bn:not(.out)')) b.classList.add('out');
    await waitMs(fast ? 65 : Math.max(450, ms * 0.55));
    // last, the name cards over the play (ui.nameCard: a leader or boss coming into view, the district labels). A boss card
    // first shown mid-mission stalled a frame about 430 ms the same way.
    if (ui.cineEl) {
      const c = ui.cineEl.cloneNode(true); box.appendChild(c);
      const set = (k) => { c.className = k; const q = (s, t) => { const n = c.querySelector(s); if (n) n.textContent = t; }; q('.cn', 'Aa Bb'); q('.cs', 'Aa bb cc'); q('.lab', 'Aa bb'); const l = c.querySelector('.lab'); if (l) l.classList.add('in'); const sh = c.querySelector('.shutter'); if (sh) sh.classList.add('cut'); };
      for (const [k, d] of /** @type {const} */ ([['boss inset', 48], ['boss inset out', 36], ['boss', 48], ['open', 48], ['open out', 36]])) { set(k); void c.offsetWidth; await waitMs(fast ? d : d * 5); }
    }
  } finally { box.remove(); for (const c of held) B.add(c); }
  return Math.round(performance.now() - t0);
}
