type SoundName = "tick" | "lock" | "reveal" | "drumroll" | "fanfare" | "blip" | "warn";

let ctx: AudioContext | null = null;
let muted = false;
let musicTimer: number | null = null;
let musicStep = 0;

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!ctx) ctx = new Ctor();
  return ctx;
}

export function unlockAudio(): void {
  const ac = audio();
  if (!ac) return;
  if (ac.state === "suspended") void ac.resume();
}

export function setMuted(next: boolean): void {
  muted = next;
  if (muted) stopLobbyMusic();
}

export function isMuted(): boolean {
  return muted;
}

function tone(freq: number, duration: number, type: OscillatorType, gainValue: number, delay = 0) {
  const ac = audio();
  if (!ac || muted) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.value = 0.0001;
  osc.connect(gain);
  gain.connect(ac.destination);
  const t = ac.currentTime + delay;
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(gainValue, t + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.start(t);
  osc.stop(t + duration + 0.02);
}

export function playSound(name: SoundName): void {
  unlockAudio();
  if (name === "tick") tone(880, 0.08, "square", 0.04);
  if (name === "warn") tone(520, 0.12, "square", 0.05);
  if (name === "lock") {
    tone(660, 0.08, "triangle", 0.05);
    tone(990, 0.1, "triangle", 0.04, 0.07);
  }
  if (name === "blip") tone(740, 0.06, "sine", 0.03);
  if (name === "reveal") {
    tone(523, 0.12, "triangle", 0.05);
    tone(659, 0.12, "triangle", 0.05, 0.1);
    tone(784, 0.18, "triangle", 0.05, 0.2);
  }
  if (name === "drumroll") {
    for (let i = 0; i < 8; i++) tone(180 + i * 8, 0.05, "square", 0.03, i * 0.06);
  }
  if (name === "fanfare") {
    tone(523, 0.16, "triangle", 0.06);
    tone(659, 0.16, "triangle", 0.06, 0.14);
    tone(784, 0.16, "triangle", 0.06, 0.28);
    tone(1046, 0.32, "triangle", 0.07, 0.42);
  }
}

export function startLobbyMusic(): void {
  if (muted || musicTimer !== null) return;
  unlockAudio();
  const notes = [392, 494, 587, 494, 440, 523, 659, 523];
  musicTimer = window.setInterval(function () {
    if (muted) return;
    tone(notes[musicStep % notes.length] as number, 0.28, "sine", 0.025);
    musicStep += 1;
  }, 420);
}

export function stopLobbyMusic(): void {
  if (musicTimer !== null) {
    window.clearInterval(musicTimer);
    musicTimer = null;
  }
}
