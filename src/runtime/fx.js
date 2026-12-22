// Lightweight local stand-in for the hosted effects runtime.
// The game only needs clear/update/play/dispose; the core particle effects
// are drawn by the game itself, so the full 3 MB effects bundle is unnecessary.
export async function createPixiFx() {
  return {
    clear() {},
    update() { return 1; },
    play() {},
    dispose() {},
  };
}

export default createPixiFx;
