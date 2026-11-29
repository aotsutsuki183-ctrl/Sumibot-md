import fs from 'fs'
import path from 'path'
import { exec } from 'child_process'
import { promisify } from 'util'

const execPromise = promisify(exec)

function limpiarCarpetaSegura(dirPath, limiteMs = 30 * 60 * 1000) {
  if (!fs.existsSync(dirPath)) return 0
  let eliminados = 0
  const ahora = Date.now()

  for (const entry of fs.readdirSync(dirPath)) {
    const fullPath = path.join(dirPath, entry)
    try {
      const stat = fs.statSync(fullPath)
      // Solo borra archivos/carpetas con más de 30 min para no cortar procesos activos
      if (ahora - stat.mtimeMs > limiteMs) {
        fs.rmSync(fullPath, { recursive: true, force: true })
        eliminados++
      }
    } catch {}
  }
  return eliminados
}

export default {
  command: ['boost', 'optimizarram', 'cleantermux'],
  category: 'owner',
  isOwner: true,
  description: 'Limpia temporales viejos, cachés y muestra el estado de RAM y Git.',
  run: async ({ sock, msg }) => {
    const ramAntes = (process.memoryUsage().rss / 1024 / 1024).toFixed(1)

    await sock.sendMessage(msg.chat, { react: { text: '⚡', key: msg.key } })
    await sock.sendMessage(
      msg.chat,
      { text: `⚡ *Optimizando rendimiento...*\n• *RAM inicial:* ${ramAntes} MB` },
      { quoted: msg }
    )

    try {
      if (global.gc) {
        global.gc()
      }

      // 1. Limpia temporales antiguos dentro del bot (nunca toca sesión ni base de datos)
      let borrados = 0
      for (const carpeta of ['./tmp', './temp', './cache']) {
        borrados += limpiarCarpetaSegura(carpeta)
      }

      // Borra archivos .log sueltos en la raíz del proyecto
      for (const file of fs.readdirSync('.')) {
        if (file.endsWith('.log')) {
          try {
            fs.unlinkSync(file)
            borrados++
          } catch {}
        }
      }

      // 2. Limpia cachés de npm/Termux y vacia logs de pm2 si existe
      await execPromise('rm -rf ~/.npm/_cacache ~/.cache/* && (pm2 flush >/dev/null 2>&1 || true)')

      // 3. Revisa si hay cambios locales pendientes sin tocar tu código ni GitHub
      const { stdout: gitStatus } = await execPromise('git status -s').catch(() => ({ stdout: '' }))

      const ramDespues = (process.memoryUsage().rss / 1024 / 1024).toFixed(1)
      const gitResumen = gitStatus.trim()
        ? `\n• *Cambios locales sin subir:*\n\`\`\`${gitStatus.trim()}\`\`\``
        : '\n• *Git:* Sin cambios locales sueltos.'

      const reporte =
        `✅ *Optimización completada*\n\n` +
        `• *RAM antes:* ${ramAntes} MB\n` +
        `• *RAM actual:* ${ramDespues} MB\n` +
        `• *Archivos temporales/logs borrados:* ${borrados}` +
        gitResumen

      await sock.sendMessage(msg.chat, { text: reporte }, { quoted: msg })
      await sock.sendMessage(msg.chat, { react: { text: '✅', key: msg.key } })
    } catch (error) {
      await sock.sendMessage(
        msg.chat,
        { text: `⚠️ *Error al optimizar:*\n${error.message}` },
        { quoted: msg }
      )
    }
  },
}
