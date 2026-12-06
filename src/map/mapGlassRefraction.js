import { flat, lensField, shapeOf, tuning } from "../vendor/glisse/lens.ts";

const vertexShader = `#version 300 es
void main() {
  gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0);
}`;

const fragmentShader = `#version 300 es
precision highp float;
uniform sampler2D backdrop;
uniform sampler2D lens;
uniform vec4 bounds;
uniform vec4 capture;
uniform float atlasY;
uniform vec2 atlasSize;
uniform vec2 reach;
uniform float dispersion;
uniform float opacity;
out vec4 color;

vec4 behind(vec2 position) {
  // Keep linear sampling inside this capture's part of the atlas.
  vec2 point = clamp(position - capture.xy, vec2(0.5), capture.zw - 0.5);
  return texture(backdrop, (point + vec2(0.0, atlasY)) / atlasSize);
}

void main() {
  vec2 point = gl_FragCoord.xy;
  vec2 local = (point - bounds.xy) / bounds.zw;
  if (any(lessThan(local, vec2(0.0))) || any(greaterThan(local, vec2(1.0)))) discard;
  vec4 field = texture(lens, vec2(local.x, 1.0 - local.y));
  vec2 offset = (field.rg * 255.0 - 128.0) / 127.0 * reach;
  if (field.a < 0.001 || dot(offset, offset) < 0.015625) discard;
  vec4 refracted = behind(point + offset);
  if (dispersion > 0.0) {
    refracted.r = min(refracted.a, behind(point + offset * (1.0 + dispersion)).r);
    refracted.b = min(refracted.a, behind(point + offset * (1.0 - dispersion)).b);
  }
  color = mix(behind(point), refracted, field.a * opacity);
}`;

const layoutTransitions = new Set(["transform", "translate", "scale", "opacity", "width", "height", "max-height", "border-radius", "bottom"]);

function createProgram(gl) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertexShader], [gl.FRAGMENT_SHADER, fragmentShader]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program;
  const error = gl.getProgramInfoLog(program);
  gl.deleteProgram(program);
  throw new Error(`Could not link map glass shader: ${error}`);
}

function bindLinearTexture(gl, texture) {
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}

function createRenderer(gl) {
  const program = createProgram(gl);
  const uniforms = Object.fromEntries(["backdrop", "lens", "bounds", "capture", "atlasY", "atlasSize", "reach", "dispersion", "opacity"]
    .map((name) => [name, gl.getUniformLocation(program, name)]));
  const limit = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  const atlas = gl.createTexture();
  const fields = new Map();
  let atlasWidth = 0;
  let atlasHeight = 0;

  function bindLens({ element, shape, optics }) {
    const key = [shape.width, shape.height, shape.radius, shape.exponent].join("/");
    const previous = fields.get(element);
    if (previous?.key === key) {
      gl.bindTexture(gl.TEXTURE_2D, previous.texture);
      return;
    }
    const texture = previous?.texture ?? gl.createTexture();
    const { columns, rows, data } = lensField(shape, optics, 1);
    const pixels = new Uint8ClampedArray(data.length);
    for (let i = 0; i < data.length; i += 4) {
      // Glisse's pull faces outwards. Framebuffer sampling bends inwards and has a bottom-left origin.
      pixels[i] = 128 - 127 * data[i];
      pixels[i + 1] = 128 + 127 * data[i + 1];
      pixels[i + 3] = 255 * data[i + 3];
    }
    bindLinearTexture(gl, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, columns, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    fields.set(element, { key, texture });
  }

  function draw(placements) {
    const captures = [];
    let width = 0;
    let height = 0;
    for (const placement of placements) {
      const [, , w, h] = placement.capture;
      if (w > limit || height + h > limit) continue;
      captures.push({ placement, atlasY: height });
      width = Math.max(width, w);
      height += h;
    }
    if (!captures.length) return;

    // MapLibre fires `render` with the finished map in the default framebuffer.
    // Capture all source rectangles before drawing so overlapping glass never samples itself.
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.activeTexture(gl.TEXTURE0);
    if (width > atlasWidth || height > atlasHeight) {
      atlasWidth = Math.min(limit, Math.max(atlasWidth, Math.ceil(width / 128) * 128));
      atlasHeight = Math.min(limit, Math.max(atlasHeight, Math.ceil(height / 128) * 128));
      bindLinearTexture(gl, atlas);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, atlasWidth, atlasHeight, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    } else gl.bindTexture(gl.TEXTURE_2D, atlas);
    for (const { placement, atlasY } of captures) {
      gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, atlasY, ...placement.capture);
    }

    gl.useProgram(program);
    gl.uniform1i(uniforms.backdrop, 0);
    gl.uniform1i(uniforms.lens, 1);
    gl.uniform2f(uniforms.atlasSize, atlasWidth, atlasHeight);
    gl.activeTexture(gl.TEXTURE1);
    try {
      for (const { placement, atlasY } of captures) {
        bindLens(placement);
        gl.uniform4f(uniforms.bounds, ...placement.bounds);
        gl.uniform4f(uniforms.capture, ...placement.capture);
        gl.uniform1f(uniforms.atlasY, atlasY);
        gl.uniform2f(uniforms.reach, ...placement.reach);
        gl.uniform1f(uniforms.dispersion, placement.dispersion);
        gl.uniform1f(uniforms.opacity, placement.opacity);
        gl.viewport(...placement.viewport);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
    } finally {
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.useProgram(null);
    }
  }

  return {
    draw,
    destroy() {
      gl.deleteProgram(program);
      gl.deleteTexture(atlas);
      for (const { texture } of fields.values()) gl.deleteTexture(texture);
    }
  };
}

function readPlacements(surfaces, canvas, width, height) {
  const mapBounds = canvas.getBoundingClientRect();
  if (!mapBounds.width || !mapBounds.height) return [];
  const scaleX = width / mapBounds.width;
  const scaleY = height / mapBounds.height;
  const placements = [];
  for (const { element, optics, isEnabled } of surfaces) {
    if (!isEnabled() || element.hidden || flat(element)) continue;
    const style = getComputedStyle(element);
    const opacity = Number(style.opacity);
    if (style.visibility !== "visible" || opacity <= 0) continue;
    const shape = shapeOf(element, style);
    if (!shape) continue;
    const rect = element.getBoundingClientRect();
    if (!rect.width || !rect.height) continue;
    const x = (rect.left - mapBounds.left) * scaleX;
    const y = (mapBounds.bottom - rect.bottom) * scaleY;
    const w = rect.width * scaleX;
    const h = rect.height * scaleY;
    const left = Math.max(0, Math.floor(x));
    const bottom = Math.max(0, Math.floor(y));
    const right = Math.min(width, Math.ceil(x + w));
    const top = Math.min(height, Math.ceil(y + h));
    if (left >= right || bottom >= top) continue;

    const optical = tuning(style, shape, optics);
    if (!optical.reach) continue;
    const reach = [optical.reach * w / shape.width, optical.reach * h / shape.height];
    const dispersion = optical.dispersion * 0.2;
    const padding = Math.ceil(Math.max(...reach.map(Math.abs)) * (1 + dispersion)) + 1;
    const sampleLeft = Math.max(0, left - padding);
    const sampleBottom = Math.max(0, bottom - padding);
    placements.push({
      element, shape, optics, opacity, reach, dispersion,
      bounds: [x, y, w, h],
      viewport: [left, bottom, right - left, top - bottom],
      capture: [sampleLeft, sampleBottom, Math.min(width, right + padding) - sampleLeft, Math.min(height, top + padding) - sampleBottom]
    });
  }
  return placements;
}

export function setupMapGlassRefraction(map, surfaces, isEnabled) {
  const canvas = map?.getCanvas();
  const gl = canvas?.getContext("webgl2");
  if (!gl) return;
  let renderer;
  let dirty = true;
  let destroyed = false;
  let placements = [];
  const moving = new Set();
  const invalidate = () => {
    if (destroyed) return;
    dirty = true;
    if (isEnabled() || placements.length) map.triggerRepaint();
  };

  function render() {
    if (!isEnabled()) {
      placements = [];
      dirty = true;
      return;
    }
    if (gl.isContextLost()) return;
    if (dirty) {
      placements = readPlacements(surfaces, canvas, gl.drawingBufferWidth, gl.drawingBufferHeight);
      dirty = false;
    }
    if (placements.length) {
      try {
        renderer ??= createRenderer(gl);
        renderer.draw(placements);
      } catch (error) {
        destroy();
        console.warn("[MeteoScope] WebKit map glass unavailable", error);
        return;
      }
    }
    for (const element of moving) {
      if (!element.getAnimations?.().some((motion) => motion.playState === "running" && layoutTransitions.has(motion.transitionProperty))) {
        moving.delete(element);
      }
    }
    if (moving.size) invalidate();
  }

  function transition(event) {
    if (event.target !== event.currentTarget || !layoutTransitions.has(event.propertyName)) return;
    if (event.type === "transitionrun") moving.add(event.currentTarget);
    invalidate();
  }

  function contextLost() {
    renderer = undefined;
    placements = [];
    dirty = true;
  }

  const observer = new MutationObserver(invalidate);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  for (const { element } of surfaces) {
    observer.observe(element, { attributes: true, attributeFilter: ["class", "hidden", "style", "data-glisse-refraction"] });
    element.addEventListener("transitionrun", transition);
    element.addEventListener("transitionend", transition);
    element.addEventListener("transitioncancel", transition);
  }
  const viewport = window.visualViewport;
  viewport?.addEventListener("resize", invalidate);
  viewport?.addEventListener("scroll", invalidate);
  map.on("render", render);
  map.on("resize", invalidate);
  map.on("webglcontextlost", contextLost);
  map.on("webglcontextrestored", invalidate);
  map.once("remove", destroy);

  function destroy() {
    destroyed = true;
    observer.disconnect();
    for (const { element } of surfaces) {
      element.removeEventListener("transitionrun", transition);
      element.removeEventListener("transitionend", transition);
      element.removeEventListener("transitioncancel", transition);
    }
    viewport?.removeEventListener("resize", invalidate);
    viewport?.removeEventListener("scroll", invalidate);
    map.off("render", render);
    map.off("resize", invalidate);
    map.off("webglcontextlost", contextLost);
    map.off("webglcontextrestored", invalidate);
    map.off("remove", destroy);
    renderer?.destroy();
    renderer = undefined;
    moving.clear();
    placements = [];
  }

  invalidate();
  return invalidate;
}
