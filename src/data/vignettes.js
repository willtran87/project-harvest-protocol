// @ts-check
// Declarative 3-scene "Genesis of the Noodle Newt" cold-open timeline (46.0s slow, deeply dramatic pacing, 60fps):
//   Scene 1 (0.0-12.2s):  Ramen Bowl leaning right with broth facing screen, rotating slowly CCW as skeins & toppings submerge
//   Scene 2 (12.2-23.6s): Centered ultra-detailed 3D Newt walking forward while footstep ripples stream steadily backwards
//   Scene 3 (23.6-46.0s): Head-first shoreline walk emergence out of dark water (ripples streaming backwards) -> eye awakening
// Market halves in [market, war] pairs strictly avoid combat vocabulary (checked by tests/naming-audit.mjs).

export const VIGNETTES = {
  intro: {
    id: 'intro',
    duration: 46.0,
    objectFps: 0,
    acts: [
      {
        piece: 'ramen_bowl',
        t0: 0.0,
        t1: 12.2,
        vh0: 4.10,
        vh1: 3.52,
        elev: 23.5,
        tx: 0.06,
        ty: 0.14,
        tz: 0.0,
        yaw0: 0.0,
        spin: 0.0,
        tiltX: 0.0,
        tiltZ: 0.0,
        sunAz0: -1.70,
        sunAz1: -0.84,
        slip: { start: 7.8, peak: 9.2, end: 10.6, band: 0.165 },
      },
      {
        piece: 'realistic_newt',
        t0: 12.2,
        t1: 23.6,
        vh0: 3.60,
        vh1: 3.96,
        elev: 24.5,
        tx: -0.04,
        ty: -0.10,
        tz: 0.06,
        yaw0: 0.0,
        spin: 0.0,
        tiltX: 0.0,
        tiltZ: 0.0,
        sunAz0: -1.08,
        sunAz1: -0.42,
        fps: 0,
        slip: { start: 17.6, peak: 19.3, end: 21.0, band: 0.175 },
      },
      {
        piece: 'noodle_newt_emerging',
        t0: 23.6,
        t1: 46.0,
        vh0: 4.24,
        vh1: 3.86,
        elev: 20.0,
        tx: 0.0,
        ty: -0.13,
        tz: 0.0,
        yaw0: 0.03,
        spin: 0.014,
        tiltX: 0.02,
        tiltZ: 0.0,
        sunAz0: -0.90,
        sunAz1: -0.36,
        slip: { start: 31.0, peak: 33.3, end: 35.6, band: 0.165 },
      },
    ],
    captions: [
      { t0: 1.8, t1: 9.8, kind: 'plain', text: ['Broth. Flour. Warmth.', 'SUBSTRATE // LARDER NINE'] },
      { t0: 14.8, t1: 21.4, kind: 'plain', text: ['A quiet swimmer in the dark.', 'PATTERN // AMPHIBIAN STUDY'] },
      { t0: 31.2, t1: 37.2, kind: 'chorus', text: ['“We kept your seat warm.”', '“WE KEPT YOUR SEAT WARM.”'] },
      { t0: 39.6, t1: 44.4, kind: 'chorus', text: ['“Every place is set.”', '“FORTY-ONE SIGNATURES // AWAKE”'] },
    ],
  },
};
