export function createInput() {
  const keys = {};
  document.querySelectorAll('[data-k]').forEach(b => {
    b.onpointerdown = e => { b.setPointerCapture(e.pointerId); keys[b.dataset.k] = true; };
    b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => { keys[b.dataset.k] = false; };
    b.oncontextmenu = e => e.preventDefault();
  });
  return keys;
}
