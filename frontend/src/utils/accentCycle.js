const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const hexToRgb = (value) => {
  const raw = String(value).trim().replace('#', '');
  const full = raw.length === 3 ? raw.split('').map((c) => c + c).join('') : raw;
  const n = parseInt(full, 16);
  return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
};

const rgbToOklch = (rgb) => {
  const [r, g, b] = rgb.map((c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const lab = [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
  return [lab[0], Math.hypot(lab[1], lab[2]), Math.atan2(lab[2], lab[1])];
};

const unwrapHues = (stops) => {
  const known = stops.findIndex((stop) => stop[1] > 0.02);
  const anchor = known === -1 ? 0 : stops[known][2];
  let previous = anchor;
  return stops.map((stop) => {
    let hue = stop[1] > 0.02 ? stop[2] : previous;
    while (hue - previous > Math.PI) hue -= Math.PI * 2;
    while (hue - previous < -Math.PI) hue += Math.PI * 2;
    previous = hue;
    return [stop[0], stop[1], hue];
  });
};

const oklchToRgb = (l, c, h) => {
  const a = c * Math.cos(h);
  const b = c * Math.sin(h);
  const l_ = l + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = l - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = l - 0.0894841775 * a - 1.291485548 * b;
  const ll = l_ * l_ * l_;
  const mm = m_ * m_ * m_;
  const ss = s_ * s_ * s_;
  const linear = [
    4.0767416621 * ll - 3.3077115913 * mm + 0.2309699292 * ss,
    -1.2684380046 * ll + 2.6097574011 * mm - 0.3413193965 * ss,
    -0.0041960863 * ll - 0.7034186147 * mm + 1.707614701 * ss,
  ];
  return linear.map((v) => {
    const x = clamp(v, 0, 1);
    return x <= 0.0031308 ? x * 12.92 : 1.055 * Math.pow(x, 1 / 2.4) - 0.055;
  });
};

const rgbToHex = (rgb) =>
  `#${rgb
    .map((c) => Math.round(clamp(c, 0, 1) * 255).toString(16).padStart(2, '0'))
    .join('')}`;

export const buildCycle = (palettes) =>
  palettes.map((palette) => unwrapHues(palette.map((value) => rgbToOklch(hexToRgb(value)))));

export const sampleCycle = (cycle, phase, scratch) => {
  const wrapped = ((phase % 1) + 1) % 1;
  const scaled = wrapped * (cycle.length - 1);
  const index = Math.min(Math.floor(scaled), cycle.length - 2);
  let t = scaled - index;
  t = t * t * (3 - 2 * t);
  const from = cycle[index];
  const to = cycle[index + 1];
  for (let i = 0; i < from.length; i++) {
    let delta = to[i][2] - from[i][2];
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    scratch[i][0] = from[i][0] + (to[i][0] - from[i][0]) * t;
    scratch[i][1] = from[i][1] + (to[i][1] - from[i][1]) * t;
    scratch[i][2] = from[i][2] + delta * t;
  }
  return from.length;
};

export const lchToHex = (lch, lightnessDelta = 0) =>
  rgbToHex(oklchToRgb(clamp(lch[0] + lightnessDelta, 0, 1), lch[1], lch[2]));
