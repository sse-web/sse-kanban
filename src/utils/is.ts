export function isImage(value: unknown): boolean {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (/^data:image\/(png|jpg|jpeg|gif|webp|svg\+xml);base64,/.test(trimmed)) {
    return true;
  }

  try {
    const url = new URL(trimmed);
    return /\.(png|jpg|jpeg|gif|webp|svg)$/i.test(url.pathname);
  } catch {
    return false;
  }
}
