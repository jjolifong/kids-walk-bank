// Screen Wake Lock — 미션 중 유지, 탭이 다시 보이면 재요청 (CLAUDE.md 4장)
export function createWakeLock() {
  let lock = null;
  let wanted = false;
  let listeners = [];
  const emit = () => listeners.forEach((fn) => fn(lock != null));

  async function request() {
    if (!('wakeLock' in navigator) || lock) return;
    try {
      lock = await navigator.wakeLock.request('screen');
      lock.addEventListener('release', () => { lock = null; emit(); });
    } catch (e) { lock = null; }
    emit();
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && wanted && !lock) request();
  });
  return {
    supported: 'wakeLock' in navigator,
    acquire() { wanted = true; return request(); },
    release() { wanted = false; if (lock) lock.release(); },
    isOn: () => lock != null,
    onChange(fn) { listeners.push(fn); return () => { listeners = listeners.filter((f) => f !== fn); }; },
  };
}
