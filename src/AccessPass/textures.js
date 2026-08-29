import * as THREE from "three";
import { LCD_TEXT } from "./constants.js";

export function createNoiseTexture(color = "#FFFFFF", speckles = 900) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < speckles; i++) {
    ctx.fillStyle = `rgba(70, 70, 66, ${Math.random() * 0.1 + 0.03})`;
    const r = Math.random() * 1.1 + 0.3;
    ctx.beginPath();
    ctx.arc(Math.random() * 256, Math.random() * 256, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createLcdSet() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const font = `400 62px ui-monospace, "SF Mono", Menlo, Consolas, monospace`;

  const draw = () => {
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, 512, 128);
    ctx.fillStyle = "#0d0f0d";
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = "rgba(255,255,255,0.025)";
    for (let y = 0; y < 128; y += 4) ctx.fillRect(0, y, 512, 1);
  };

  const drawState = (key) => {
    const { text, color } = LCD_TEXT[key];
    const ctx = canvas.getContext("2d");
    draw();
    ctx.font = font;
    if ("letterSpacing" in ctx) ctx.letterSpacing = "8px";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = color;
    ctx.shadowBlur = 16;
    ctx.fillStyle = color;
    ctx.fillText(text, 262, 70);
    tex.needsUpdate = true;
  };

  const set = {
    idle: drawState.bind(null, "idle"),
    near: drawState.bind(null, "near"),
    error: drawState.bind(null, "error"),
    granted: drawState.bind(null, "granted"),
  };

  const redrawAll = () => Object.values(set).forEach((fn) => fn());

  return { tex, drawState, redrawAll };
}

export function initLcdSet() {
  const s = createLcdSet();
  s.drawState("idle");
  if (document.fonts) {
    document.fonts.ready.then(() => s.redrawAll()).catch(() => {});
  }
  return s;
}
