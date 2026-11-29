import { spawnSync } from 'node:child_process';
let failed = false;
try { await import('baileys'); console.log('[OK] Baileys importa correctamente'); }
catch(e) { failed = true; console.error('[ERROR] Baileys:', e.message); }
function check(bin,args) { const r=spawnSync(bin,args,{encoding:'utf8',timeout:15000}); return r.status===0 && !r.error; }
const yt=check(process.env.YTDLP_BIN||'yt-dlp',['--version']) || (!process.env.YTDLP_BIN && check(process.env.PYTHON_BIN||'python',['-m','yt_dlp','--version']));
for (const [name,ok] of [['yt-dlp',yt],['ffmpeg',check('ffmpeg',['-version'])],['ffprobe',check('ffprobe',['-version'])]]) {
 console.log(`[${ok?'OK':'ERROR'}] ${name}`); if(!ok) failed=true;
}
if(failed) { console.error('Termux: pkg install python python-pip ffmpeg; python -m pip install -U "yt-dlp[default]"'); process.exitCode=1; }
