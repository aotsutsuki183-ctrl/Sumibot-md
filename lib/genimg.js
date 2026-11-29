// Pollinations: generación de imágenes con la clave propia del administrador.
export async function generarImagen(prompt, { nsfw = false } = {}) {
  if (nsfw) throw new Error('Este proveedor está configurado para imágenes seguras.');
  const cfg = global.APIs?.pollinations;
  if (!cfg?.key) throw new Error('Configura POLLINATIONS_API_KEY en .env.');
  const url = new URL(`${cfg.url}/image/${encodeURIComponent(prompt)}`);
  url.search = new URLSearchParams({ model: 'flux', width: '1024', height: '1024', safe: 'true' });
  const response = await fetch(url, { headers: { Authorization: `Bearer ${cfg.key}`, 'User-Agent': global.apiUserAgent }, signal: AbortSignal.timeout(60000) });
  if (!response.ok) throw new Error(`Pollinations: HTTP ${response.status}`);
  if (!response.headers.get('content-type')?.startsWith('image/')) throw new Error('Pollinations no devolvió una imagen.');
  const buffer = Buffer.from(await response.arrayBuffer());
  if (!buffer.length || buffer.length > 15 * 1024 * 1024) throw new Error('Tamaño de imagen inválido.');
  return { buffer, fuente: 'pollinations:flux' };
}
