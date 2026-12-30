// Moves to a new version once all of it is stored, at a moment that disturbs nobody: before
// the first touch or while the app is out of sight, and never with a game on the clock.
const worker = navigator.serviceWorker;

// Loads the page again if the worker now serves another release than the one on the screen.
// Once for each release, so that nothing can make it go round in circles.
async function match() {
  if (!worker?.controller) return;
  try {
    const mine = document.querySelector('meta[name=release]')?.content, answer = await fetch('/release'), theirs = answer.ok ? await answer.text() : mine;
    if (theirs === mine || sessionStorage.getItem('release') === theirs) return;
    sessionStorage.setItem('release', theirs);
    location.reload();
  } catch { /* offline support is optional */ }
}
match();

export async function keepUpdated(busy) {
  worker?.addEventListener('controllerchange', () => { if (!busy()) match(); });
  let touched = false;
  document.addEventListener('pointerdown', () => { touched = true; }, { once: true });
  try {
    const registration = await worker.register('/sw.js', { updateViaCache: 'none' });
    const settle = () => { if (registration.waiting && !busy() && (!touched || document.hidden)) registration.waiting.postMessage('use'); };
    const follow = () => registration.installing?.addEventListener('statechange', settle);
    registration.addEventListener('updatefound', follow);
    follow();
    settle();
    document.addEventListener('visibilitychange', () => { settle(); if (!document.hidden) registration.update().catch(() => {}); });
  } catch { /* offline support is optional */ }
}
