/* From Glisse's refraction.ts at 91ea5e93786588b57c952ba28add1a4192caecc0, MIT. */
import { edgeOf, flat, shapeOf, type Edge, type Shape } from "./lens";
import { container, svg } from "./svg";

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

interface Selection {
  filter: string;
  rim: string;
  /** The brighter rim, for a light page. */
  brightRim: string;
}

const selections = new Map<string, Selection>();

function profile(bezel: number, thickness: number): { samples: Float32Array; maximum: number } {
  const samples = new Float32Array(128);
  let maximum = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = Math.max(0.001, i / (samples.length - 1));
    const surface = (1 - (1 - t) ** 4) ** 0.25;
    const incident = Math.atan((1 - t) ** 3 / surface ** 3);
    const refracted = Math.asin(Math.sin(incident) / 1.5);
    samples[i] = Math.tan(incident - refracted) * (thickness + surface * bezel);
    maximum = Math.max(maximum, samples[i]!);
  }
  return { samples, maximum };
}

function selectionMaps({ width, height, radius, exponent = 2 }: Shape) {
  const density = Math.min(devicePixelRatio || 1, 2);
  const bezel = clamp(Math.min(width, height) * 0.12, 4, 10);
  const thickness = clamp(Math.min(width, height) * 0.2, 8, 24);
  const { samples, maximum } = profile(bezel, thickness);

  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(width * density);
  canvas.height = Math.ceil(height * density);
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  const field = context.createImageData(canvas.width, canvas.height);
  const shine = context.createImageData(canvas.width, canvas.height);
  const bright = context.createImageData(canvas.width, canvas.height);
  const at: Edge = { distance: 0, x: 0, y: 0 };

  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      const px = ((x + 0.5) * width) / canvas.width - width / 2;
      const py = ((y + 0.5) * height) / canvas.height - height / 2;
      // How far in from the edge, and the way the edge faces there.
      edgeOf(px, py, width / 2, height / 2, radius, exponent, at);
      const distance = -at.distance;
      const nx = at.x * Math.sign(px);
      const ny = at.y * Math.sign(py);

      let shift = 0;
      if (distance >= 0 && distance < bezel) {
        const sample = (distance / bezel) * (samples.length - 1);
        const lower = Math.floor(sample);
        const a = samples[lower]!;
        const b = samples[Math.min(lower + 1, samples.length - 1)]!;
        shift = a + (b - a) * (sample - lower);
      }

      const i = (y * canvas.width + x) * 4;
      field.data[i] = Math.round(127.5 + ((nx * shift) / maximum) * 127.5);
      field.data[i + 1] = Math.round(127.5 + ((ny * shift) / maximum) * 127.5);
      field.data[i + 2] = 128;
      field.data[i + 3] = 255;

      const light = -(nx + ny) * Math.SQRT1_2;
      const glint = Math.max(light, 0) ** 3;
      const reflected = Math.max(-light, 0) ** 3;
      shine.data[i] = shine.data[i + 1] = shine.data[i + 2] = 255;

      let alpha = 0;
      if (distance >= 0) {
        const bands = [0.18, 0.42, 0.66].map((centre) => Math.exp(-(((distance - centre) / 0.22) ** 2)));
        const peak = Math.max(...bands);
        alpha = peak * (0.06 + 0.8 * glint + 0.35 * reflected) * 0.85;
        for (let channel = 0; channel < 3; channel++) {
          shine.data[i + channel] = Math.round(255 * (0.65 + 0.35 * (peak ? bands[channel]! / peak : 0)));
        }
        // On a light page, iOS 26.1's held lens, measured: a white line about
        // 1.2px wide just inside its edge, lifting what's behind it 60-70% of
        // the way to white on every side, most where the light falls. Drawn
        // for the lens at rest, which a hold enlarges by about 1.3.
        const wide = [0.4, 0.5, 0.6].map((centre) => Math.exp(-(((distance - centre) / 0.4) ** 2)));
        const top = Math.max(...wide);
        for (let channel = 0; channel < 3; channel++) {
          bright.data[i + channel] = Math.round(255 * (0.85 + 0.15 * (top ? wide[channel]! / top : 0)));
        }
        bright.data[i + 3] = Math.round(clamp(top * (0.55 + 0.3 * glint + 0.15 * reflected), 0, 1) * 255);
      }
      shine.data[i + 3] = Math.round(clamp(alpha, 0, 1) * 255);
    }
  }

  context.putImageData(field, 0, 0);
  const displacement = canvas.toDataURL();
  context.putImageData(shine, 0, 0);
  const highlight = canvas.toDataURL();
  context.putImageData(bright, 0, 0);
  const brightHighlight = canvas.toDataURL();
  return { displacement, highlight, brightHighlight, scale: maximum * 2 };
}

// The filter only bends the rim. The rim highlight is applied in CSS, which
// Chromium positions correctly when it repaints part of the glass.
function selectionLens(shape: Shape): Selection {
  const { width, height } = shape;
  const key = [width, height, shape.radius, shape.exponent ?? 2].join("-");
  const cached = selections.get(key);
  if (cached) return cached;

  const { displacement, highlight, brightHighlight, scale } = selectionMaps(shape);
  const id = `glisse-selection-${selections.size}`;
  const box = { x: 0, y: 0, width, height };
  const filter = svg("filter", {
    id,
    ...box,
    filterUnits: "userSpaceOnUse",
    primitiveUnits: "userSpaceOnUse",
    "color-interpolation-filters": "sRGB",
  });
  filter.append(svg("feImage", { href: displacement, ...box, preserveAspectRatio: "none", result: "field" }));
  const channels = [
    ["r", 1.035, "1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0"],
    ["g", 1, "0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0"],
    ["b", 0.965, "0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0"],
  ] as const;
  for (const [name, factor, values] of channels) {
    filter.append(
      svg("feDisplacementMap", {
        in: "SourceGraphic",
        in2: "field",
        scale: scale * factor,
        xChannelSelector: "R",
        yChannelSelector: "G",
        result: `${name}-ray`,
      }),
      svg("feColorMatrix", { in: `${name}-ray`, type: "matrix", values, result: name }),
    );
  }
  filter.append(
    svg("feComposite", { in: "r", in2: "g", operator: "arithmetic", k2: 1, k3: 1, result: "rg" }),
    svg("feComposite", { in: "rg", in2: "b", operator: "arithmetic", k2: 1, k3: 1 }),
  );
  container().append(filter);

  const result = { filter: `url("#${id}")`, rim: `url("${highlight}")`, brightRim: `url("${brightHighlight}")` };
  selections.set(key, result);
  return result;
}

export function fitSelection(element: HTMLElement, filtered: boolean): void {
  const shape = shapeOf(element);
  if (!shape) return;
  const { filter, rim, brightRim } = selectionLens(shape);
  if (filtered && flat(element)) element.style.removeProperty("--lg-filter");
  else if (filtered) element.style.setProperty("--lg-filter", filter);
  element.style.setProperty("--lg-rim", rim);
  element.style.setProperty("--lg-rim-bright", brightRim);
}
