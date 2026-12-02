const RAD = Math.PI / 180;
const TAU = 2 * Math.PI;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const combine = (a, b, aScale, bScale) => a.map((value, axis) => value * aScale + b[axis] * bScale);

function createStars() {
  let seed = 717;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
  return Array.from({ length: 3600 }, () => {
    const z = 2 * random() - 1;
    const longitude = TAU * random();
    const horizontal = Math.sqrt(1 - z * z);
    return {
      direction: [horizontal * Math.cos(longitude), horizontal * Math.sin(longitude), z],
      radius: 0.45 + random() ** 3,
      alpha: 0.18 + random() * 0.58
    };
  });
}

export function createHimawariSkyProjector({ width, height, center, bearing, pitch, roll, fieldOfView, padding }) {
  const longitude = center.lng * RAD;
  const latitude = center.lat * RAD;
  const sinLng = Math.sin(longitude), cosLng = Math.cos(longitude);
  const sinLat = Math.sin(latitude), cosLat = Math.cos(latitude);
  const outward = [cosLat * cosLng, cosLat * sinLng, sinLat];
  const east = [-sinLng, cosLng, 0];
  const north = [-sinLat * cosLng, -sinLat * sinLng, cosLat];
  const sinBearing = Math.sin(bearing * RAD), cosBearing = Math.cos(bearing * RAD);
  const horizontal = combine(east, north, cosBearing, -sinBearing);
  const heading = combine(east, north, sinBearing, cosBearing);
  const sinPitch = Math.sin(pitch * RAD), cosPitch = Math.cos(pitch * RAD);
  const forward = combine(outward, heading, -cosPitch, sinPitch);
  const vertical = combine(outward, heading, sinPitch, cosPitch);
  const sinRoll = Math.sin(roll * RAD), cosRoll = Math.cos(roll * RAD);
  const right = combine(horizontal, vertical, cosRoll, -sinRoll);
  const up = combine(horizontal, vertical, sinRoll, cosRoll);
  const centerX = (width + padding.left - padding.right) / 2;
  const centerY = (height + padding.top - padding.bottom) / 2;
  const focalLength = height / (2 * Math.tan(fieldOfView * RAD / 2));

  return (direction) => {
    const depth = dot(direction, forward);
    if (depth <= 0) return null;
    const scale = focalLength / depth;
    const x = centerX + dot(direction, right) * scale;
    const y = centerY - dot(direction, up) * scale;
    if (x < 0 || y < 0 || x > width || y > height) return null;
    return [x, y];
  };
}

export function createHimawariSky(getMap) {
  let canvas;
  let context;
  let stars;
  let lastView;

  function render() {
    if (!canvas || canvas.hidden || !context) return;
    const map = getMap();
    const { clientWidth: width, clientHeight: height } = map.getContainer();
    if (!width || !height) return;
    const center = map.getCenter();
    const bearing = map.getBearing(), pitch = map.getPitch(), roll = map.getRoll();
    const fieldOfView = map.getVerticalFieldOfView();
    const padding = map.getPadding();
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const view = [width, height, ratio, center.lng, center.lat, bearing, pitch, roll, fieldOfView,
      padding.left, padding.right, padding.top, padding.bottom].join(",");
    if (lastView === view) return;
    lastView = view;
    const pixelWidth = Math.round(width * ratio), pixelHeight = Math.round(height * ratio);
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);

    const project = createHimawariSkyProjector({ width, height, center, bearing, pitch, roll, fieldOfView, padding });
    context.fillStyle = "#dfe9ff";
    for (const { direction, radius, alpha } of stars) {
      const point = project(direction);
      if (!point) continue;
      context.globalAlpha = alpha;
      context.beginPath();
      context.arc(point[0], point[1], radius, 0, TAU);
      context.fill();
    }
  }

  return {
    render,
    setVisible(visible) {
      if (visible && !canvas) {
        canvas = document.createElement("canvas");
        canvas.className = "map-himawari-sky";
        canvas.setAttribute("aria-hidden", "true");
        context = canvas.getContext("2d");
        stars = createStars();
        getMap().getContainer().prepend(canvas);
      }
      if (canvas) canvas.hidden = !visible;
      if (visible) render();
    },
    destroy() { canvas?.remove(); }
  };
}
