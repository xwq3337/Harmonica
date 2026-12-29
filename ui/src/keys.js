// The newest attack owns the instrument. A superseded input must be lifted
// before it can play again, even if the OS keeps sending keydown repeats.
export function createKeys(publish, clock = globalThis) {
  const held = new Set();
  const owners = new Set();
  let active;
  let deadline = 0;
  let timer;

  function down(key, source) {
    if (held.has(source)) return false;
    held.add(source);
    if (active === key) {
      owners.add(source);
      return false;
    }

    clock.clearTimeout(timer);
    owners.clear();
    owners.add(source);
    active = key;
    deadline = clock.performance.now() + 85;
    publish([key]);
    return true;
  }

  function up(source) {
    held.delete(source);
    if (!owners.delete(source) || owners.size) return;
    const key = active;
    active = undefined;
    // Very short taps stay visible only until the next attack.
    const remaining = deadline - clock.performance.now();
    if (remaining > 0) timer = clock.setTimeout(() => publish([]), remaining);
    else publish([]);
    return key;
  }

  function reset(keepSource) {
    if (keepSource && owners.has(keepSource)) {
      held.clear();
      owners.clear();
      held.add(keepSource);
      owners.add(keepSource);
      return false;
    }
    const playing = active !== undefined;
    clock.clearTimeout(timer);
    held.clear();
    owners.clear();
    active = undefined;
    publish([]);
    return playing;
  }

  return { down, up, reset };
}
