const glyphSupportCache = new Map<string, boolean>();

export function isGlyphPossiblyMissing(character: string): boolean {
  if (/^[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\s]+$/u.test(character)) return false;
  if (glyphSupportCache.has(character)) return glyphSupportCache.get(character)!;
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return false;

  const render = (text: string) => {
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.font = "42px system-ui, sans-serif";
    context.textBaseline = "top";
    context.fillStyle = "#000";
    context.fillText(text, 4, 4);
    return context.getImageData(0, 0, canvas.width, canvas.height).data;
  };

  const candidate = render(character);
  const replacement = render("\ufffd");
  const sentinel = render("\u{10ffff}");
  const matches = (left: Uint8ClampedArray, right: Uint8ClampedArray) =>
    left.length === right.length && left.every((value, index) => value === right[index]);
  const missing = character !== "\ufffd" &&
    (matches(candidate, replacement) || matches(candidate, sentinel));
  glyphSupportCache.set(character, missing);
  return missing;
}
