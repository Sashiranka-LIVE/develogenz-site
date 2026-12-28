// Pictures that end up in WebGL are fetched as blobs, so they count as the page's own in any frame.
export async function image(src) {
  let url = src;
  try { const r = await fetch(src); if (r.ok) url = URL.createObjectURL(await r.blob()); } catch { /* fall back to the plain address */ }
  return new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(`Could not load ${src}`)); i.src = url; });
}
