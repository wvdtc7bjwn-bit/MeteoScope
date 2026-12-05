/* From Glisse's refraction.ts at 91ea5e93786588b57c952ba28add1a4192caecc0, MIT. */
import { edgeOf, shapeOf, type Edge, type Shape } from "./lens";

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

interface Selection {
  rim: string;
  /** The brighter rim, for a light page. */
  brightRim: string;
}

const selections = new Map<string, Selection>();

function selectionRim({ width, height, radius, exponent = 2 }: Shape, density: number): Selection {
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(width * density);
  canvas.height = Math.ceil(height * density);
  const context = canvas.getContext("2d")!;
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

      const i = (y * canvas.width + x) * 4;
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

  context.putImageData(shine, 0, 0);
  const highlight = canvas.toDataURL();
  context.putImageData(bright, 0, 0);
  const brightHighlight = canvas.toDataURL();
  return { rim: `url("${highlight}")`, brightRim: `url("${brightHighlight}")` };
}

export function fitSelectionRim(element: HTMLElement): void {
  const shape = shapeOf(element);
  if (!shape) return;
  const density = Math.min(devicePixelRatio || 1, 2);
  const key = [shape.width, shape.height, shape.radius, shape.exponent ?? 2, density].join("-");
  let selection = selections.get(key);
  if (!selection) {
    selection = selectionRim(shape, density);
    selections.set(key, selection);
  }
  element.style.setProperty("--lg-rim", selection.rim);
  element.style.setProperty("--lg-rim-bright", selection.brightRim);
}
