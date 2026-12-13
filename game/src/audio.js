// Tiny WebAudio synth for UI blips. No audio files, no network.
// The context is only created after a user gesture, so headless and
// autoplay-restricted environments never error.

let audioContext = null;
let muted = false;

export function setMuted(value) {
  muted = Boolean(value);
}

export function isMuted() {
  return muted;
}

export function unlockAudio() {
  if (audioContext || typeof window === "undefined") return;
  try {
    const Constructor = window.AudioContext || window.webkitAudioContext;
    if (Constructor) audioContext = new Constructor();
  } catch (error) {
    audioContext = null;
  }
}

function playTone(frequency, durationSeconds, type, volume, delaySeconds) {
  if (!audioContext || muted) return;
  try {
    const start = audioContext.currentTime + (delaySeconds || 0);
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = type || "sine";
    oscillator.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(volume || 0.08, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSeconds);
    oscillator.connect(gain).connect(audioContext.destination);
    oscillator.start(start);
    oscillator.stop(start + durationSeconds + 0.02);
  } catch (error) {
    // Audio is decoration; never break the game for it.
  }
}

export function playSound(name) {
  if (name === "card") { playTone(520, 0.09, "triangle", 0.07); playTone(780, 0.08, "triangle", 0.05, 0.05); }
  else if (name === "hit") { playTone(160, 0.14, "sawtooth", 0.09); }
  else if (name === "chain") { playTone(660, 0.1, "square", 0.05); playTone(880, 0.12, "square", 0.05, 0.07); playTone(1180, 0.16, "square", 0.05, 0.14); }
  else if (name === "block") { playTone(300, 0.1, "sine", 0.08); }
  else if (name === "gold") { playTone(990, 0.08, "triangle", 0.06); playTone(1320, 0.12, "triangle", 0.06, 0.06); }
  else if (name === "win") { [523, 659, 784, 1046].forEach((f, i) => playTone(f, 0.22, "triangle", 0.08, i * 0.13)); }
  else if (name === "lose") { [392, 330, 262, 196].forEach((f, i) => playTone(f, 0.26, "sine", 0.08, i * 0.16)); }
  else if (name === "click") { playTone(440, 0.05, "triangle", 0.04); }
}
