// Temporary safe stub — no GLB loading. Use this to confirm the game boots again.
export function createModels({ scene, bus, fleet, traffic, onReady }) {
  // Call onReady so the rest of main.js continues.
  try {
    if (typeof onReady === 'function') onReady();
  } catch (e) {
    console.error('onReady error', e);
  }

  return {
    update() {},
    showroom() {},
    eye() {},
  };
}