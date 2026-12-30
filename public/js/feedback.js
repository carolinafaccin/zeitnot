// Sound, vibration and keeping the screen on. All of them are optional: a browser that lacks
// one of these, or refuses it, still has a working clock.
let audio = null, lock = null, asking = false;

// Browsers only allow sound after a touch or a key.
export function allowSound() {
  const Context = window.AudioContext ?? window.webkitAudioContext;
  if (!Context) return;
  audio ??= new Context();
  if (audio.state !== 'running') audio.resume().catch(() => {});
}
function tone(frequency, seconds, delay = 0) {
  if (audio?.state !== 'running') return;
  const start = audio.currentTime + delay, wave = audio.createOscillator(), volume = audio.createGain();
  wave.type = 'triangle';
  wave.frequency.value = frequency;
  volume.gain.setValueAtTime(0.5, start);
  volume.gain.exponentialRampToValueAtTime(0.001, start + seconds);
  wave.connect(volume).connect(audio.destination);
  wave.start(start);
  wave.stop(start + seconds);
}
const SOUND = {
  press: (side) => tone(side ? 520 : 390, 0.07),
  low: () => { tone(880, 0.12); tone(880, 0.12, 0.2); },
  flag: () => tone(330, 0.9),
};
const VIBRATION = { press: 15, low: [40, 80, 40], flag: 500 };
export function signal(name, { sound, vibration }, side) {
  if (sound) SOUND[name](side);
  if (vibration) navigator.vibrate?.(VIBRATION[name]);
}

// Keeps the screen on for as long as the app is in view. The system drops the lock when the
// page is hidden and may refuse it before the first touch, so this is called on opening, on
// every return and on every touch. If the system drops it at another time, it asks again.
// `screenState` is waiting, on, refused or missing; an 'awake' event tells when it changes.
export let screenState = 'waiting';
function setState(state) { screenState = state; document.dispatchEvent(new Event('awake')); }
export async function keepAwake() {
  if (document.hidden || asking || (lock && !lock.released)) return;
  if (!navigator.wakeLock) { setState('missing'); return; }
  asking = true;
  try {
    lock = await navigator.wakeLock.request('screen');
    lock.addEventListener('release', () => { setState('waiting'); setTimeout(keepAwake, 1000); });
    setState('on');
  } catch { setState(navigator.userActivation?.hasBeenActive === false ? 'waiting' : 'refused'); }
  asking = false;
}
