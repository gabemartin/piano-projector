/**
 * Media asset manifest and URL resolution.
 * Manifest lives at public/media/manifest.json — edit it to list
 * files placed in public/media/ without an upload endpoint.
 */

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

let _manifest = null;

export async function loadManifest() {
  if (_manifest) return _manifest;
  try {
    const res = await fetch(`${BASE}/media/manifest.json`);
    if (!res.ok) throw new Error('manifest not found');
    _manifest = await res.json();
  } catch {
    _manifest = { bitmaps: [], videos: [] };
  }
  return _manifest;
}

/**
 * Resolve a media value to a usable URL.
 * Absolute URLs (http/https/blob/data) are returned as-is.
 * Relative paths are prefixed with the Vite base so GitHub Pages
 * subpath deploys work correctly.
 */
export function resolveMediaUrl(value) {
  if (!value) return '';
  if (/^(https?:|blob:|data:)/i.test(value)) return value;
  const path = value.startsWith('/') ? value : `/media/${value}`;
  return `${BASE}${path}`;
}
