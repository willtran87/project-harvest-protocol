// @ts-check
// Writes to the page that only happen when the value changes. Every style or class write leaves page-side garbage for the
// browser's collector, even when it sets what is already there (measured: about 0.6 KB a write), and the interface used
// to repeat most of its writes every frame.

/** @type {WeakMap<Element, string>} */ const lastTf = new WeakMap();

/**
 * Set an element's transform, unless it is what was last set here.
 * @param {HTMLElement} el @param {string} tf
 */
export function setTransform(el, tf) {
  if (lastTf.get(el) === tf) return;
  lastTf.set(el, tf); el.style.transform = tf;
}

/** @type {WeakMap<Element, string>} */ const lastDisp = new WeakMap();

/**
 * Set an element's display, unless it is what was last set here.
 * @param {HTMLElement} el @param {string} d
 */
export function setDisplay(el, d) {
  if (lastDisp.get(el) === d) return;
  lastDisp.set(el, d); el.style.display = d;
}

/**
 * Take the 'hidden' class off, if it is on.
 * @param {Element} el
 */
export function unhide(el) {
  if (el.classList.contains('hidden')) el.classList.remove('hidden');
}
