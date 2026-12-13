// Emberfall Tactics — tiny synthesized sounds, no audio files, no network.
let ctx = null;
function ensure() {
  if (!ctx && typeof AudioContext !== "undefined") ctx = new AudioContext();
  if (ctx && ctx.state === "suspended") ctx.resume();
  return ctx;
}
function tone(freq, dur, type = "sine", gain = 0.08, slide = 0) {
  const ac = ensure();
  if (!ac) return;
  const osc = ac.createOscillator(), amp = ac.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, ac.currentTime);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), ac.currentTime + dur);
  amp.gain.setValueAtTime(gain, ac.currentTime);
  amp.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(); osc.stop(ac.currentTime + dur);
}
export const sfx = {
  select: () => tone(660, 0.09, "triangle", 0.05),
  move: () => tone(330, 0.14, "sine", 0.05, 140),
  hit: () => { tone(180, 0.18, "square", 0.07, -90); tone(720, 0.1, "triangle", 0.05); },
  flank: () => { tone(523, 0.12, "triangle", 0.08); setTimeout(() => tone(784, 0.16, "triangle", 0.08), 70); },
  heal: () => { tone(587, 0.16, "sine", 0.07); setTimeout(() => tone(880, 0.2, "sine", 0.07), 90); },
  hurt: () => tone(140, 0.22, "sawtooth", 0.06, -60),
  wave: () => { tone(392, 0.2, "triangle", 0.09); setTimeout(() => tone(587, 0.28, "triangle", 0.09), 130); },
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.32, "triangle", 0.09), i * 140)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.34, "sine", 0.09), i * 160)),
};
