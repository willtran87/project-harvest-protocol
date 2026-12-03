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
  ['#h-boss .bk', 'f-phase'], ['.bk-stag', 'down'], ['.bk-call', 'on'], ['.bk-rage', 'on'], ['.bk-ward', ''], ['#bk-hit', 'on'], // the boss bar's second storey (ui/bossbar.js)
  ['.sqm', ''], // the squad marker's chips (ui/squadmark.js): plain boxes, drawn once so their first appearance costs nothing
];
const FLOATS = ['dmg', 'crit', 'heal', 'scrap', 'warn', 'cozy', 'horror'];
/** @returns {Promise<void>} */
const frame = () => new Promise((res) => { let done = false; const go = () => { if (!done) { done = true; res(); } }; requestAnimationFrame(go); setTimeout(go, 50); });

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
    box.appendChild(hud);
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
