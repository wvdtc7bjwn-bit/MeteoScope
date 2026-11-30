export function fitSingleLineText(element) {
  const availableWidth = element?.clientWidth;
  if (!availableWidth) return;
  element.style.removeProperty("font-size");
  const text = document.createRange();
  text.selectNodeContents(element);
  const textWidth = text.getBoundingClientRect().width;
  if (textWidth <= availableWidth) return;
  const baseSize = Number.parseFloat(getComputedStyle(element).fontSize);
  const fittedSize = baseSize * (availableWidth - 1) / textWidth;
  element.style.fontSize = `${Math.max(11, Math.floor(fittedSize * 10) / 10)}px`;
}
