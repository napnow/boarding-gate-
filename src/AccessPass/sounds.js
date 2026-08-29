let ctx = null;

function getCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}

function envGain(ac, t0, peak, dur) {
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(peak, t0 + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  return g;
}

function tone(ac, type, freq, t0, dur, peak, dest) {
  const o = ac.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  const g = envGain(ac, t0, peak, dur);
  o.connect(g).connect(dest);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
  return o;
}

function noiseBurst(ac, t0, dur, peak, filterFreq, dest) {
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource();
  src.buffer = buf;
  const f = ac.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.value = filterFreq;
  const g = envGain(ac, t0, peak, dur);
  src.connect(f).connect(g).connect(dest);
  src.start(t0);
}

function press() {
  const ac = getCtx();
  if (!ac) return;
  const t0 = ac.currentTime;
  noiseBurst(ac, t0, 0.06, 0.12, 2400, ac.destination);
  const o = tone(ac, "sine", 150, t0, 0.12, 0.1, ac.destination);
  o.frequency.exponentialRampToValueAtTime(70, t0 + 0.12);
}

function error() {
  const ac = getCtx();
  if (!ac) return;
  const t0 = ac.currentTime;
  tone(ac, "square", 220, t0, 0.09, 0.045, ac.destination);
  tone(ac, "square", 174, t0 + 0.11, 0.14, 0.045, ac.destination);
}

function success() {
  const ac = getCtx();
  if (!ac) return;
  const t0 = ac.currentTime;
  const notes = [1046.5, 1318.5, 1568, 2093];
  notes.forEach((f, i) => {
    tone(ac, "sine", f, t0 + i * 0.07, 0.32, 0.05, ac.destination);
    tone(ac, "triangle", f * 2, t0 + i * 0.07, 0.18, 0.012, ac.destination);
  });
}

export function playSound(name) {
  try {
    if (name === "press") press();
    else if (name === "error") error();
    else if (name === "sparkle") success();
  } catch {}
}
