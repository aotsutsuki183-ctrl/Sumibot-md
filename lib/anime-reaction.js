import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const exec = promisify(execFile);
const categories = new Set('angry baka bite bleh blowkiss blush bonk bored carry clap confused cry cuddle dance facepalm feed handhold handshake happy highfive hug kabedon kick kiss lappillow laugh lurk nod nom nope nya pat peck poke pout punch run salute shake shoot shocked shrug sip slap sleep smile smug spin stare tableflip teehee think thumbsup tickle wag wave wink yawn yeet'.split(' '));
const equivalents = { eat: 'nom', kisscheek: 'peck', coffee: 'sip', snuggle: 'cuddle', peek: 'lurk', thinkhard: 'think', comfort: 'hug', shy: 'blush' };
const headers = () => ({ 'User-Agent': global.apiUserAgent || 'ShadowFlashBot/1.0' });
async function json(url) {
  const response = await fetch(url, { headers: headers(), signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}
async function videoBuffer(url) {
  if (typeof url !== 'string' || !url.startsWith('https://')) throw new Error('URL de reacci贸n inv谩lida');
  const res = await fetch(url, { headers: headers(), signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const type = res.headers.get('content-type') || '';
  if (!/^(image\/gif|video\/mp4|application\/octet-stream)/i.test(type)) throw new Error('Formato de reacci贸n inv谩lido');
  const chunks = []; let bytes = 0;
  for await (const chunk of res.body) {
    bytes += chunk.length;
    if (bytes > 12 * 1024 * 1024) throw new Error('Reacci贸n demasiado grande');
    chunks.push(chunk);
  }
  const buffer = Buffer.concat(chunks);
  if (buffer.subarray(4, 8).toString() === 'ftyp') return buffer;
  if (!/^GIF8[79]a$/.test(buffer.subarray(0, 6).toString())) throw new Error('No se recibi贸 un GIF/MP4 v谩lido');
  const dir = await mkdtemp(join(tmpdir(), 'sumi-gif-'));
  try {
    const input = join(dir, 'reaction.gif'); const output = join(dir, 'reaction.mp4');
    await writeFile(input, buffer);
    await exec('ffmpeg', ['-nostdin', '-v', 'error', '-y', '-i', input, '-t', '12', '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-an', '-movflags', '+faststart', output], { timeout: 25000 });
    return await readFile(output);
  } finally { await rm(dir, { recursive: true, force: true }); }
}
export async function animeReaction(command) {
  const yuki = global.APIs.yuki;
  const category = equivalents[command] || command;
  // Prefer the public service for supported SFW categories.
  if (categories.has(category)) {
    try {
      const data = await json(`${global.APIs.nekosbest.url}/api/v2/${category}`);
      return await videoBuffer(data.results?.[0]?.url);
    } catch {}
  }
  if (yuki.key) {
    const url = new URL(`${yuki.url}/sfw/interaction`);
    url.search = new URLSearchParams({ inter: command, key: yuki.key });
    const data = await json(url);
    const result = data.result || data.url || data.data;
    return videoBuffer(typeof result === 'string' ? result : result?.url);
  }
  throw new Error('Reacci贸n no disponible en el servicio p煤blico. Configura YUKI_API_KEY en .env para usar el respaldo.');
}
