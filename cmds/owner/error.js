import fs from 'fs'
import path from 'path'

const RUTA_ERRORES = path.resolve('./lib/system/errors.log')

export function guardarError(origen, error) {
  try {
    const dir = path.dirname(RUTA_ERRORES)
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })

    const fecha = new Date().toLocaleString('es-PE', { hour12: false })
    const detalle = error?.stack || error?.message || String(error)
    const bloque = `\n=== [${fecha}] (${origen}) ===\n${detalle}\n`

    fs.appendFileSync(RUTA_ERRORES, bloque, 'utf8')
  } catch {}
}

export default {
  command: ['error', 'errors', 'vererror'],
  category: 'owner',
  description: 'Muestra, prueba o limpia los errores registrados del bot.',
  isOwner: true,
  run: async ({ sock, msg, args }) => {
    const accion = (args?.[0] || '').toLowerCase()

    if (accion === 'clear' || accion === 'limpiar' || accion === 'del') {
      if (fs.existsSync(RUTA_ERRORES)) fs.unlinkSync(RUTA_ERRORES)
      return await sock.reply(msg.chat, '🗑️ *Registro de errores limpiado correctamente.*', msg)
    }

    if (accion === 'test' || accion === 'prueba') {
      guardarError('prueba_manual', new Error('Error de prueba ejecutado desde WhatsApp'))
      return await sock.reply(
        msg.chat,
        '🧪 *Error de prueba guardado.* Escribe `.error` para verlo.',
        msg
      )
    }

    if (!fs.existsSync(RUTA_ERRORES)) {
      return await sock.reply(
        msg.chat,
        '✅ *No hay errores registrados.*\n\n> Usa `.error test` para probar o `.error clear` para limpiar.',
        msg
      )
    }

    const contenido = fs.readFileSync(RUTA_ERRORES, 'utf8').trim()
    if (!contenido) {
      return await sock.reply(msg.chat, '✅ *El registro de errores está vacío.*', msg)
    }

    const textoFinal = contenido.length > 2500 ? '...\n' + contenido.slice(-2500) : contenido

    await sock.sendMessage(
      msg.chat,
      {
        text:
          `⚠️ *Últimos errores registrados:*\n\`\`\`${textoFinal}\`\`\`\n\n` +
          `> *.error clear* para borrar · *.error test* para probar`,
      },
      { quoted: msg }
    )
  },
}
