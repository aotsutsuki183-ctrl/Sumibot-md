import { loadEnvFile } from 'node:process';
import { watchFile, unwatchFile } from 'fs';
import { fileURLToPath } from 'url';

// Carga las credenciales locales sin incluirlas en Git.
try { loadEnvFile(fileURLToPath(new URL('./.env', import.meta.url))); }
catch (error) { if (error.code !== 'ENOENT') throw error; }

const env = name => {
  const value = process.env[name]?.trim();
  return value && !/^(null|undefined|changeme|your_api_key)$/i.test(value) ? value : null;
};
const provider = (name, fallback, requiresKey = true, originalKey = null) => {
  const url = new URL(env(`${name}_URL`) || fallback);
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash)
    throw new Error(`URL inválida para ${name}: se necesita HTTPS sin credenciales ni parámetros`);
  return { url: url.href.replace(/\/+$/, ''), key: requiresKey ? (env(`${name}_API_KEY`) || originalKey) : null, requiresKey };
};

global.owner = [
    '573015200599',
    '104260465336559@lid',
    '593989068253',
    '584148014097',
    '5491157745642',
    '51983564381',
];

global.devs = [
 '51983564381',
];

global.staff = [
 '51983564381',
];

global.inv = [
'51983564381',
];

global.botName = "Shadow flash";
global.banner = "./media/banner.jpg";
global.pairingCode = "SHADOW01";
global.dev = "by Shadow-f-l-a-s-h";
global.links = {
  api: 'https://api.evogb.org',
  channel: "https://whatsapp.com/channel/0029VbCbocKJpe8WhogtnG0w",
  github: "https://github.com/mai1206-art",
  gmail: "reyesmichael706@gmail.com"
};

global.my = {
  ch: "",
  ch2: "",
  ch1: ''
};

global.APIs = {
  yuki: provider('YUKI', 'https://api.yuki-wabot.my.id'),
  vreden: provider('VREDEN', 'https://api.vreden.web.id'),
  ootaizumi: provider('OOTAIZUMI', 'https://api.ootaizumi.web.id'),
  delirius: provider('DELIRIUS', 'https://api.delirius.online'),
  zenzxz: provider('ZENZXZ', 'https://api.zenzxz.my.id'),
  siputzx: provider('SIPUTZX', 'https://api.siputzx.my.id', false),
  evogb: provider('EVOGB', 'https://api.evogb.org', true, "Apex-Predator2010"),
  pollinations: provider('POLLINATIONS', 'https://gen.pollinations.ai', true, "sk_DqqXIJt\u2026"),
  nekosbest: provider('NEKOSBEST', 'https://nekos.best', false),
  lrclib: provider('LRCLIB', 'https://lrclib.net', false)
};
global.github_token = env('GITHUB_TOKEN');
if (env('GITHUB_OWNER')) global.github_owner = env('GITHUB_OWNER');
if (env('GITHUB_REPO')) global.github_repo = env('GITHUB_REPO');
global.apiUserAgent = `ShadowFlashBot/1.0 (${global.links.github})`;

// ═══════ Configuración del comando de rastreo ═══════
global.stalk = {
  alias: ['stalk', 'whois', 'spy', 'hack', 'radar', 'dossier'],
  category: 'tools',
  folder: 'Tools',
  ownerOnly: true,   // true = solo Owner puede ejecutarlo
  stealth: true,     // true = no toca la red del objetivo (store local)
  history: 250,      // mensajes del store a analizar
  maxGroups: 8,      // grupos comunes a listar
  presenceMs: 5000   // espera máxima de presencia en vivo (--live)
};
// ═══════════════════════════════════════════════════

global.msgglobal = '✿⸝꙳.˖ Ocurrió un problema, contacte al creador';

global.mess = {
  socket: '(∩´͈ ᴖ `͈∩ ྀི) Este comando solo puede ser ejecutado por un Socket.',
  owner: '✿⸝꙳.˖ Este comando requiere el rango *Owner*.',
  dev: '✿⸝꙳.˖ Este comando requiere el rango *Dev*.',
  staff: '✿⸝꙳.˖ Este comando requiere el rango *Staff*.',
  inv: '✿⸝꙳.˖ Este comando requiere el rango *Invitado*.',
  admin: '٩ʕ◕౪◕ʔو Este comando solo puede ser ejecutado por los Administradores del Grupo.',
  botAdmin: '(𓂂꜆◕⩊◕꜀𓂂) Este comando solo puede ser ejecutado si el Socket es Administrador del Grupo.',
  nsfw: '(•ૢ⚈͒⌄⚈͒•ૢ) Los comandos de *NSFW* están desactivados en este grupo.',
  comandooff: 'ღゝ◡╹ )ノ Estos comandos están desactivados en este grupo.',
  noTarget: '✿⸝꙳.˖ Menciona, responde o escribe un número para investigar.',
  noWa: '✿⸝꙳.˖ Ese número no tiene *WhatsApp* activo.',
  stalkBad: '✿⸝꙳.˖ Número inválido. Ejemplo: `/stalk 5215512345678`'
};

let file = fileURLToPath(import.meta.url);
watchFile(file, { persistent: false }, () => {
  unwatchFile(file);
  import(`${file}?update=${Date.now()}`).catch(error => console.error("Error al recargar settings.js:", error.message));
});
    
