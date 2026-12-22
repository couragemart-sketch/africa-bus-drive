export function createInput(onTap, onFirst) {
  const keys = {};
  addEventListener('pointerdown', onFirst, { capture: true });
  document.querySelectorAll('button').forEach(b => {
    const k = b.dataset.k;
    b.oncontextmenu = e => e.preventDefault();
    b.onpointerdown = e => {
      b.setPointerCapture(e.pointerId);
      if (k) keys[k] = true; else onTap(b.dataset.t);
    };
    b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => { if (k) keys[k] = false; };
  });
  return keys;
}
