import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { mkdtemp, readdir, stat, rm } from 'node:fs/promises'
import { createWriteStream } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { Transform, Readable } from 'node:stream'

const exec = promisify(execFile)
const MAX = 48 * 1024 * 1024
const MAX_SECONDS = 20 * 60
const ID = /^[\w-]{11}$/
let active = 0
const jobs = new Set()
const cache = new Map()
const TTL = 10 * 60 * 1000
const VIDEO_HEIGHT = process.env.YT_VIDEO_HEIGHT === '720' ? 720 : 480
const AUDIO_RATE = process.env.YT_AUDIO_RATE === '128' ? '128K' : '192K'
const FAST_VIDEO = process.env.YT_FAST_VIDEO !== '0'
const timing = (stage, start) => console.log(`[youtube-media] ${stage}: ${((Date.now()-start)/1000).toFixed(1)}s`)
const queryKey = q => `q:${q.trim().toLowerCase().replace(/\s+/g,' ')}`
function cacheInfo(info, query) {
  for (const [id, item] of cache) if (item.expires <= Date.now()) cache.delete(id)
  const item = { info, expires: Date.now() + TTL }
  cache.set(info.id, item)
  if (query && !videoId(query)) cache.set(queryKey(query), item)
  while (cache.size > 200) cache.delete(cache.keys().next().value)
  return info
}
const log = (stage, e) => console.warn(`[youtube-media] ${stage}: ${String(e?.message || e).split('\n').filter(Boolean).slice(-2).join(' ').replace(/https?:\/\/\S+/g, '[URL]').slice(0, 450)}`)

export function videoId(input) {
  if (ID.test(input)) return input
  try {
    const u = new URL(/^https?:\/\//i.test(input) ? input : `https://${input}`)
    const host = u.hostname.toLowerCase().replace(/^(www\.|m\.|music\.)/, '')
    const parts = u.pathname.split('/').filter(Boolean)
    const id = host === 'youtu.be' ? parts[0] : host === 'youtube.com' ? (parts[0] === 'watch' ? u.searchParams.get('v') : ['shorts','embed','live','v'].includes(parts[0]) ? parts[1] : null) : null
    return ID.test(id || '') ? id : null
  } catch { return null }
}
const watch = id => `https://www.youtube.com/watch?v=${id}`
const thumb = id => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`
const durationText = n => Number.isFinite(n) ? [Math.floor(n/3600), Math.floor(n/60)%60, Math.floor(n)%60].map((v,i) => i ? String(v).padStart(2,'0') : String(v)).join(':').replace(/^0:/,'') : 'Desconocida'
function mediaDuration(v) {
  for (const value of [v?.seconds, v?.duration?.seconds, v?.duration]) {
    if (typeof value !== 'number' && (typeof value !== 'string' || !/^\d+(?:\.\d+)?$/.test(value))) continue
    const n = Number(value)
    if (Number.isFinite(n) && n > 0 && n < 10000000) return n
  }
  for (const value of [v?.timestamp, v?.duration, v?.duration_string]) {
    if (typeof value !== 'string' || !/^\d{1,4}:\d{2}(?::\d{2})?$/.test(value)) continue
    const parts = value.split(':').map(Number)
    if (parts.slice(1).some(n => n >= 60)) continue
    const n = parts.reduce((a,b) => a*60+b,0)
    if (n > 0) return n
  }
  return NaN
}
function normalize(v, fallbackId) {
  const id = [v?.videoId, v?.id, videoId(v?.url || ''), fallbackId].find(x => ID.test(x || ''))
  if (!id) return null
  const seconds = mediaDuration(v)
  return { id, url: watch(id), title: v?.title || 'Video de YouTube', channel: v?.channel || v?.uploader || v?.author?.name || 'Desconocido', duration: Number.isFinite(seconds) && seconds > 0 ? seconds : null, timestamp: durationText(seconds), views: v?.view_count ?? v?.views ?? null, image: thumb(id), live: v?.is_live || v?.live_status === 'is_live' || v?.live_status === 'is_upcoming' }
}
async function processFile(bin, args, timeout = 45000) {
  return exec(bin, args, { timeout, killSignal: 'SIGKILL', maxBuffer: 4 * 1024 * 1024, windowsHide: true })
}
async function ytdlp(args, timeout) {
  const options = ['--ignore-config','--no-playlist','--no-warnings','--socket-timeout','12','--retries','2','--fragment-retries','2','--js-runtimes',`node:${process.execPath}`, ...args]
  try { return await processFile(process.env.YTDLP_BIN || 'yt-dlp', options, timeout) }
  catch (error) {
    if (error.code !== 'ENOENT' || process.env.YTDLP_BIN) throw error
    try { return await processFile(process.env.PYTHON_BIN || 'python', ['-m','yt_dlp', ...options], timeout) }
    catch (fallback) {
      if (fallback.code === 'ENOENT' || /No module named yt_dlp/.test(fallback.stderr || '')) throw new Error('YTDLP_MISSING')
      throw fallback
    }
  }
}
async function search(query) {
  const id = videoId(query)
  const cached = cache.get(id || queryKey(query))
  if (cached?.expires > Date.now()) return cached.info
  if (!id && (/^https?:\/\//i.test(query) || /^(?:www\.)?(?:youtube\.com|youtu\.be)\//i.test(query))) throw new Error('INVALID_URL')
  // Buscar primero metadatos ligeros; no resolver formatos hasta descargar.
  try {
    const { default: yts } = await import('yt-search')
    let timer
    const data = await Promise.race([id ? yts({videoId:id}) : yts(query), new Promise((_,reject) => { timer=setTimeout(()=>reject(new Error('timeout')),6000) })]).finally(()=>clearTimeout(timer))
    const result = normalize(id ? data : data?.videos?.[0], id)
    if (result && result.title !== 'Video de YouTube' && result.duration) return cacheInfo(result, query)
  } catch (e) { log('búsqueda rápida',e) }
  try {
    const { stdout } = await ytdlp([...(id ? [] : ['--flat-playlist']), '--skip-download','--dump-single-json','--', id ? watch(id) : `ytsearch1:${query}`], 25000)
    const json = JSON.parse(stdout)
    const result = normalize(json.entries ? json.entries[0] : json, id)
    if (result) return cacheInfo(result, query)
  } catch (e) { log('búsqueda local',e) }
  return id ? normalize({},id) : null
}
async function localDownload(info, kind, dir) {
  const format = kind === 'audio' ? ['-f','bestaudio/best','-x','--audio-format','mp3','--audio-quality',AUDIO_RATE] : ['-f',`${FAST_VIDEO ? `b[height<=${VIDEO_HEIGHT}][vcodec^=avc1][acodec^=mp4a][ext=mp4]/` : ''}bv*[height<=${VIDEO_HEIGHT}][vcodec^=avc1][ext=mp4]+ba[ext=m4a]/b[height<=${VIDEO_HEIGHT}][ext=mp4]/bv*[height<=${VIDEO_HEIGHT}]+ba/b[height<=${VIDEO_HEIGHT}]`,'--merge-output-format','mp4','--remux-video','mp4']
  await ytdlp(['--no-progress','--concurrent-fragments','3','--max-filesize',String(MAX),'--match-filter',`!is_live & duration <= ${MAX_SECONDS}`, '-o',join(dir,'source.%(ext)s'), ...format,'--',info.url], 150000)
  const files = await readdir(dir)
  const name = files.find(x => x === `source.${kind === 'audio' ? 'mp3' : 'mp4'}`)
  if (!name) throw new Error('Sin archivo final (tamaño, duración o formato no permitido)')
  return join(dir,name)
}
function apiBase(value) {
  if (typeof value !== 'string') return null
  const raw = value.trim().match(/^\[[^\]]+\]\((https?:\/\/[^)]+)\)$/)?.[1] || value.trim()
  try { const u=new URL(raw); return u.protocol === 'https:' ? u.origin + u.pathname.replace(/\/$/,'') : null } catch { return null }
}
function directLink(res) {
  const candidates = [res?.data?.dl,res?.data?.download,res?.data?.downloadUrl,res?.data?.url,res?.result?.downloadUrl,res?.result?.dl,res?.result?.download,res?.result?.url,res?.downloadUrl,res?.download,res?.url]
  return candidates.find(v => typeof v === 'string' && /^https:\/\//i.test(v))
}
async function fetchFile(url, path) {
  const response = await fetch(url,{signal:AbortSignal.timeout(45000)})
  if (!response.ok || !response.body) throw new Error(`HTTP ${response.status}`)
  if (/text\/|json|xml/i.test(response.headers.get('content-type') || '')) { await response.body.cancel(); throw new Error('Respuesta no multimedia') }
  if (Number(response.headers.get('content-length')) > MAX) { await response.body.cancel(); throw new Error('Archivo demasiado grande') }
  let total=0
  await pipeline(Readable.fromWeb(response.body),new Transform({transform(chunk,_,cb){total+=chunk.length; if(total>MAX) cb(new Error('Archivo demasiado grande')); else cb(null,chunk)}}),createWriteStream(path))
  return path
}
async function apiDownload(info,kind,dir) {
  const cfg=globalThis.APIs?.evogb || {}
  const base=apiBase(cfg.url || globalThis.api?.url)
  const key=cfg.key || globalThis.api?.key
  if (!base || !key) throw new Error('API de respaldo no configurada')
  const u=new URL(`${base}/dl/${kind==='audio'?'ytmp3':'ytmp4'}`)
  u.searchParams.set('url',info.url); u.searchParams.set('key',key)
  if(kind==='video') u.searchParams.set('quality',String(VIDEO_HEIGHT))
  const res=await fetch(u,{signal:AbortSignal.timeout(20000)})
  if(!res.ok) throw new Error(`HTTP ${res.status}`)
  const data=await res.json()
  const link=directLink(data)
  if(!link || data.status===false) throw new Error('La API no devolvió un enlace válido')
  return fetchFile(link,join(dir,'api-source'))
}
async function probe(file) {
  const {size}=await stat(file)
  if(size<512 || size>MAX) throw new Error('Tamaño de archivo inválido')
  const {stdout}=await processFile('ffprobe',['-v','error','-show_streams','-show_format','-of','json',file],20000)
  const data=JSON.parse(stdout)
  const seconds=Number(data.format?.duration)
  if(!Number.isFinite(seconds) || seconds<=0 || seconds>MAX_SECONDS+2) throw new Error('Duración inválida o superior al límite')
  return data
}
async function prepare(file,kind,dir) {
  const info=await probe(file)
  const audio=info.streams.find(s=>s.codec_type==='audio')
  const video=info.streams.find(s=>s.codec_type==='video' && !s.disposition?.attached_pic)
  if(!audio || (kind==='video' && !video)) throw new Error('Faltan pistas multimedia')
  const output=join(dir,`ready.${kind==='audio'?'mp3':'mp4'}`)
  if(kind==='audio' && audio.codec_name==='mp3' && info.format.format_name==='mp3') return file
  if(kind==='audio') await processFile('ffmpeg',['-nostdin','-v','error','-y','-i',file,'-map','0:a:0','-vn','-c:a','libmp3lame','-b:a',AUDIO_RATE,output],90000)
  else {
    const copy=video.codec_name==='h264' && video.pix_fmt==='yuv420p' && audio.codec_name==='aac' && video.height<=VIDEO_HEIGHT
    if (copy && file.endsWith('.mp4') && String(info.format.format_name).split(',').includes('mp4')) return file
    await processFile('ffmpeg',['-nostdin','-v','error','-y','-i',file,'-map',`0:${video.index}`,'-map',`0:${audio.index}`, ...(copy?['-c','copy']:['-vf',`scale=-2:min(${VIDEO_HEIGHT}\\,ih)`,'-c:v','libx264','-preset','ultrafast','-crf','23','-threads','2','-pix_fmt','yuv420p','-c:a','aac','-b:a','128k']),'-movflags','+faststart',output],120000)
  }
  await probe(output)
  return output
}
const safeName = title => String(title).replace(/[\\/:*?"<>|\x00-\x1f]/g,'_').trim().slice(0,100) || 'youtube'
const isClosed = e => (e?.output?.statusCode === 428 || /connection closed/i.test(String(e?.message || '')));
// No repetir envíos ambiguos: WhatsApp puede haber aceptado el primer intento.
async function sendConnected(sock, ...args) {
  if (!sock.__shadowMainSocket) return sock.sendMessage(...args);
  const until = Date.now() + 45000;
  while (Date.now() < until) {
    const current = globalThis.sock;
    if (current?.__shadowMainSocket && current.__shadowConnectionOpen) {
      return current.sendMessage(...args);
    }
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  throw new Error('Connection Closed');
}
async function react(sock,msg,text) {
  try {
    const current = sock.__shadowMainSocket ? globalThis.sock : sock;
    if (!current || (sock.__shadowMainSocket && (!current.__shadowMainSocket || !current.__shadowConnectionOpen))) return;
    await current.sendMessage(msg.chat,{react:{text,key:msg.key}});
  } catch {}
}
function commandOptions(info, prefix) {
  return [
    {text:'🎧 Descargar audio MP3',id:`${prefix}mp3 ${info.id}`},
    {text:'🎬 Descargar video MP4',id:`${prefix}mp4 ${info.id}`},
    {text:'📁 Archivo MP3',id:`${prefix}mp3doc ${info.id}`}
  ]
}
async function announce(sock,msg,info,kind,opts,prefix='') {
  const menu = kind === 'menu'
  const caption=`╭─〔 *SHADOW PRIME • YOUTUBE* 〕─╮\n\n🎵 *${info.title}*\n\n> 👤 Canal: ${info.channel}\n> ⏱️ Duración: ${info.timestamp}\n> 👁️ Vistas: ${info.views==null?'Desconocidas':Number(info.views).toLocaleString('es-PE')}\n> 🔗 ${info.url}\n\n${menu ? '*Elige tu formato de descarga:*\n' + commandOptions(info,prefix).map(b=>`${b.text}: \`${b.id}\``).join('\n') : `⏳ Preparando ${kind==='video'?'video MP4':kind==='document'?'archivo MP3':'audio MP3'}…`}\n\n╰─〔 𝕊𝕙𝕒𝕕𝕠𝕨 𝔽𝕝𝕒𝕤☆ 〕─╯`
  let image;
  try {
    const r=await fetch(info.image,{signal:AbortSignal.timeout(2500)})
    if(!r.ok || !/^image\//i.test(r.headers.get('content-type')||'')) throw new Error('Miniatura no disponible')
    image=Buffer.from(await r.arrayBuffer())
    if(image.length>2*1024*1024 || !image.length) throw new Error('Miniatura inválida')
  } catch { image = null }
  const content = image ? {image,caption} : {text:caption}
  if (menu && !msg.chat.endsWith('@newsletter')) {
    try {
      await sendConnected(sock,msg.chat,{...content,nativeFlow:commandOptions(info,prefix),footer:'Shadow Prime • MP3 / MP4'},opts)
      return
    } catch(e) {
      if (isClosed(e)) throw e
      log('botones',e)
      // Si el cliente no admite botones, conserva las instrucciones de texto.
    }
  }
  await sendConnected(sock,msg.chat,content,opts)
}
export async function runYouTube({sock,msg,args=[],usedPrefix='.'},kind) {
  const opts=msg.chat.endsWith('@newsletter')?undefined:{quoted:msg}
  const mediaKind = kind === 'document' ? 'audio' : kind
  const reply=async text=>{ try { return await sendConnected(sock,msg.chat,{text},opts) } catch(e) { log('respuesta',e) } }
  const query=args.join(' ').trim()
  if(!query) return reply(`🌸 Escribe el nombre o enlace de YouTube.\n> Ejemplo: ${usedPrefix}${kind==='video'?'mp4':kind==='document'?'mp3doc':'play'} nombre de la canción`)
  if(query.length>300) return reply('🌸 La búsqueda es demasiado larga.')
  const job=`${msg.chat}:${msg.sender || msg.key?.participant || msg.key?.remoteJid || ''}:${kind}`
  if(jobs.has(job)) return reply('🌸 Ya estoy preparando una descarga para ti.')
  if(active>=2) return reply('🌸 Tengo dos descargas en curso. Intenta de nuevo en un momento.')
  active++; jobs.add(job)
  let dir
  try {
    const reaction = react(sock,msg,'⏳')
    let started = Date.now()
    const info=await search(query)
    timing('búsqueda',started)
    if(!info) throw new Error('NOT_FOUND')
    if(info.live || info.duration>MAX_SECONDS) throw new Error('DURATION')
    if (kind === 'menu') {
      started = Date.now()
      await announce(sock,msg,info,kind,opts,usedPrefix)
      timing('menú',started)
      await reaction
      await react(sock,msg,'✅'); return
    }
    started = Date.now()
    dir=await mkdtemp(join(tmpdir(),'sumi-yt-'))
    let file
    try { file=await prepare(await localDownload(info,mediaKind,dir),mediaKind,dir) }
    catch(e) {
      log('descarga local',e)
      // El respaldo solo se usa cuando el administrador configuró su propia API.
      if (!info.duration) throw e
      try { file=await prepare(await apiDownload(info,mediaKind,dir),mediaKind,dir) }
      catch (apiError) { log('API de respaldo',apiError); if(e.message==='YTDLP_MISSING') throw e; throw apiError }
    }
    timing('descarga y conversión',started)
    started = Date.now()
    const name=`${safeName(info.title)}.${mediaKind==='audio'?'mp3':'mp4'}`
    await sendConnected(sock,msg.chat,kind==='document'?{document:{url:file},mimetype:'audio/mpeg',fileName:name,caption:`🎵 ${info.title}`} : kind==='audio'?{audio:{url:file},mimetype:'audio/mpeg',fileName:name,ptt:false}:{video:{url:file},mimetype:'video/mp4',fileName:name,caption:`🌸 ${info.title}`},opts)
    timing('envío WhatsApp',started)
    await reaction
    await react(sock,msg,'✅')
  } catch(e) {
    log(kind,e)
    if(isClosed(e)) { console.warn('[youtube-media] Envío interrumpido por WhatsApp; repite el comando cuando reconecte.'); return }
    await react(sock,msg,'❌')
    const reason=e.message==='YTDLP_MISSING'?'Falta yt-dlp en Termux. El administrador debe ejecutar npm run check:runtime e instalar yt-dlp con Python.':e.message==='INVALID_URL'?'Ese enlace no corresponde a un video de YouTube.':e.message==='NOT_FOUND'?'No encontré ningún resultado.':e.message==='DURATION'?'Solo puedo procesar videos de hasta 20 minutos, sin directos.':'No pude completar la descarga. Intenta con otro video o revisa yt-dlp, FFmpeg y la consola del bot.'
    await reply(`🌸 *Gomenasai...* ${reason}`)
  } finally {
    try { if(dir) await rm(dir,{recursive:true,force:true}) } catch(e) { log('limpieza',e) }
    jobs.delete(job); active--
  }
}
