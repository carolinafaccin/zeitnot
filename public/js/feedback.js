// Sound, vibration and keeping the screen on. All of them are optional: a browser that lacks
// one of these, or refuses it, still has a working clock.
let audio = null, lock = null, wanted = false;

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

// The system drops the lock whenever the page is hidden, so this is called again on return.
export async function keepAwake(on) {
  wanted = on;
  if (!on) { lock?.release().catch(() => {}); lock = null; return; }
  if (lock && !lock.released) return;
  try {
    const got = await navigator.wakeLock.request('screen');
    if (wanted) lock = got; else got.release().catch(() => {});
  } catch { /* not supported, or refused to save battery */ }
}
