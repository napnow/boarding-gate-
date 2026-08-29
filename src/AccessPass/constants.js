export const CARD = {
  W: 3.2,
  H: +(3.2 * (240 / 492)).toFixed(4),
  T: 0.014,
  RADIUS: 0.11,
};

export const READER = {
  SLOT_W: 3.2,
  ANGLE: 0.22,
  H: 0.92,
  Y: -1.2,
  SLOT_Y: -1.05,
  XC: 0.01,
  Z0: 0.012,
  DEPTH: 0.35,
  RAIL_T: 0.045,
  BASE: 0.12,
  DW: 0.03,
  LCD: {
    BOX: [1.46, 0.44, 0.07],
    PLANE: [1.32, 0.33],
    Y: -0.14,
    BOX_Z: 0.327,
    PLANE_Z: 0.365,
    LED_X: 1.35,
  },
};

export const WORLD = {
  BG: "#faf5f5",
  HOVER_Y: 0.9,
  SLOT_TOL: 0.15,
  TRAVERSE_SPAN: 2.6,
  RESPAWN_MS: 50,
  FADE_IN_S: 0.45,
  WORLD_H: 6.6,
  PX_MIN: 55,
  PX_MAX: 132,
  CAM_Y_PX: -25,
  FOV: 25,
};

export const STATUS_COLORS = {
  granted: "#1e9e52",
  near: "#d9a013",
  error: "#e0483a",
  idle: "#b9b8b4",
};

export const LCD_TEXT = {
  idle: { text: "READY", color: "#7d857c" },
  near: { text: "READING", color: "#d9a013" },
  error: { text: "ERROR", color: "#e0483a" },
  granted: { text: "SUCCESS", color: "#35c56d" },
};

export const SLOT_TOP = READER.SLOT_Y + CARD.H / 2;
export const SLOT_X_RANGE = READER.SLOT_W / 2 + CARD.W / 2;
export const READER_BOTTOM_Y = READER.Y - READER.H / 2;

export function pxPerUnit(width, height) {
  const n = Math.min(width / WORLD.WORLD_H, height / WORLD.WORLD_H);
  return Math.max(WORLD.PX_MIN, Math.min(WORLD.PX_MAX, n));
}

export function slotDepth(y) {
  return (y - READER.Y) * Math.tan(READER.ANGLE);
}
