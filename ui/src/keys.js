// Audio follows actual input. Only the visual feedback persists across a very short tap.
export function createKeys(publish, clock = globalThis) {
  const sources = new Map();
  const illuminated = new Set();
  const deadlines = new Map();
  const timers = new Map();

  function cancel(key) {
    clock.clearTimeout(timers.get(key));
    timers.delete(key);
  }

  function down(key, source) {
    if (sources.has(source)) return false;
    const held = [...sources.values()].includes(key);
    sources.set(source, key);
    if (held) return false;

    cancel(key);
    deadlines.set(key, clock.performance.now() + 85);
    illuminated.add(key);
    publish([...illuminated]);
    return true;
  }

  function up(source) {
    const key = sources.get(source);
    if (key === undefined) return;
    sources.delete(source);
    if ([...sources.values()].includes(key)) return;

    const remaining = deadlines.get(key) - clock.performance.now();
    deadlines.delete(key);
    function dim() {
      timers.delete(key);
      illuminated.delete(key);
      publish([...illuminated]);
    }
    if (remaining > 0) timers.set(key, clock.setTimeout(dim, remaining));
    else dim();
    return key;
  }

  function reset() {
    const playing = sources.size > 0;
    for (const key of timers.keys()) cancel(key);
    sources.clear();
    deadlines.clear();
    if (illuminated.size) {
      illuminated.clear();
      publish([]);
    }
    return playing;
  }

  return { down, up, reset };
}
