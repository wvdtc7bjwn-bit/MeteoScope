export function glassRangeMarkup(input, { fraction = 0, track = '<span class="glass-range-track"></span>' } = {}) {
  return `<span class="glass-range" style="--glass-range-fraction: ${fraction}">
    <span class="glass-range-bed" aria-hidden="true">${track}</span>
    <span class="glass-range-bed glass-range-magnified" aria-hidden="true">${track}</span>
    <span class="glass-range-thumb" aria-hidden="true"></span>
    ${input}
  </span>`;
}

export function syncGlassRangeProgress(input) {
  const min = Number(input.min);
  const span = Number(input.max) - min;
  const fraction = span > 0 ? (input.valueAsNumber - min) / span : 0;
  input.parentElement.style.setProperty("--glass-range-fraction", fraction);
}
