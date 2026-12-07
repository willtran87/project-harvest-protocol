// @ts-check
// What the play camera can see, for work that only matters on screen (docs/PERFORMANCE.md, rule 6: per-frame work is
// proportional to what is on screen).
//
//   offScreen(game, e)   true when hostile e, and the shadow it throws, are well outside the picture.
//
// Enemy._pose asks once per hostile per frame and sets mech.off: a frame that is off screen keeps moving, fighting and
// taking damage exactly as before (that is all in Enemy), but its rig, wires and matrices run on one frame in six
// (Mech.update) instead of every frame. The test is generous on purpose, so the change of rate happens out of sight: the
// frame's own reach, how far it and the view can travel before the next test, and the length of its shadow along the sun.
import { DEBUG } from '../core/report.js';
const PAD = 5; // world units past the edge of the picture: about half a second of the fastest frame closing on a moving view
export const VIEW = { on: true }; // off: every frame is treated as on screen (for measuring what the rest saves)
if (DEBUG && typeof window !== 'undefined') window.__hpView = VIEW;

export function offScreen(game, e) {
  const px = game && game.px, m = e.mech; if (!VIEW.on || !px || !px.camera || !px.right || !(px.ppu > 0)) return false;
  const c = px.camera.position, R = px.right, U = px.up, k = px.scale > 0 ? px.scale : 1;
  const hw = px.W / k / 2 / px.ppu, hh = px.H / k / 2 / px.ppu;
  const h = m ? (m.height || 2.6) * (m.scale || 1) : 2.2, r = (e.radius || 1) + PAD, y0 = (e.y || 0) + (e.gy || 0);
  const dx = e.x - c.x, dz = e.z - c.z, dy = y0 - c.y;
  // its feet and its head, each against the picture grown by its reach
  const sx = dx * R.x + dy * R.y + dz * R.z, sy = dx * U.x + dy * U.y + dz * U.z, ty = sy + h * U.y;
  if (Math.abs(sx) < hw + r && sy < hh + r && ty > -hh - r) return false;
  // its shadow, laid along the ground away from the sun (a low sun throws it a long way into the picture)
  const L = px.lights, d = L && L.sun && L.sun.userData && L.sun.userData.dir;
  if (d && d.y > 0.05) {
    const q = Math.min(4, 1 / d.y) * h, gx = dx - d.x * q, gz = dz - d.z * q;
    const tx = gx * R.x + dy * R.y + gz * R.z, tz = gx * U.x + dy * U.y + gz * U.z;
    // anywhere along it: the box round feet and tip, against the picture
    if (Math.min(sx, tx) < hw + r && Math.max(sx, tx) > -hw - r && Math.min(sy, tz) < hh + r && Math.max(sy, tz) > -hh - r) return false;
  } else if (!d && Math.abs(sx) < hw + r + 8 && Math.abs(sy) < hh + r + 8) return false; // no sun to measure against: a wider margin instead
  return true;
}
