import '../settings.js';
const publicChecks = [
 ['nekosbest', '/api/v2/hug', data => !!data.results?.[0]?.url],
 ['lrclib', '/api/search?q=Amazing%20Grace', data => Array.isArray(data)],
];
console.log('Shadow flash | Diagnóstico de proveedores (no imprime claves)');
for (const [name, cfg] of Object.entries(global.APIs)) {
  console.log(`${name}: ${cfg.requiresKey ? (cfg.key ? 'clave configurada (no validada)' : 'sin clave propia') : 'sin clave requerida en esta integración'}`);
}
for (const [name, path, validate] of publicChecks) {
  try {
    const res = await fetch(global.APIs[name].url + path, { signal: AbortSignal.timeout(15000), headers: { 'User-Agent': global.apiUserAgent } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    if (!validate(await res.json())) throw new Error('Respuesta inesperada');
    console.log(`✅ ${name}: respondió con JSON válido`);
  } catch (error) { console.log(`❌ ${name}: ${error.message}`); process.exitCode = 1; }
}
