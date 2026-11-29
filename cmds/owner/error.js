import fs from 'fs'
import path from 'path'

const RUTA_ERRORES = path.resolve('./tmp/last_errors.log')

function asegurarCarpeta() {
  const dir = path.dirname(RUTA_ERRORES)
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true })
  }
}

export function registrarErrorBot(origen, err) {
  try {
    asegurarCarpeta()
    const fecha = new Date().toLocaleString('es-PE', { hour12: false })
    const detalle = err?.stack || err?.message || String(err)
    const entrada = `\n=== [${fecha}] (${origen}) ===\n${detalle}\n`
    fs.appendFileSync(RUTA_ERRORES, entrada, 'utf8')
  } catch {}
}

export default {
  command: ['error', 'errors', 'errlog'],
  category: 'owner',
  description: 'Ver, limpiar o probar el registro de errores del bot.',
  isOwner: true,
  run: async ({ sock, msg, args }) => {
    const sub = (args?.[0] || '').toLowerCase()

    // Limpiar registro de errores
    if (sub === 'clear' || sub === 'limpiar' || sub === 'del') {
      if (fs.existsSync(RUTA_ERRORES)) {
        fs.unlinkSync(RUTA_ERRORES)
      }
      return await sock.reply(msg.chat, '🗑️ *Registro de errores eliminado.*', msg)
    }

    // Probar un error controlado para verificar el comando
    if (sub === 'test' || sub === 'prueba') {
      registrarErrorBot('comando:error test', new Error('Error de prueba generado por el dueño'))
      return await sock.reply(
        msg.chat,
        '🧪 *Error de prueba registrado.* Escribe `.error` para verlo.',
        msg
      )
    }

    // Mostrar últimos errores guardados
    if (!fs.existsSync(RUTA_ERRORES)) {
      return await sock.reply(
        msg.chat,
        '✅ *No hay errores registrados por ahora.*\n\n> Usa `.error test` para probar o `.error clear` para limpiar.',
        msg
      )
    }

    const contenido = fs.readFileSync(RUTA_ERRORES, 'utf8').trim()
    if (!contenido) {
      return await sock.reply(msg.chat, '✅ *El registro de errores está vacío.*', msg)
    }

    // Limita a los últimos 2500 caracteres para que WhatsApp no corte el mensaje
    const recortado = contenido.length > 2500 ? '...\n' + contenido.slice(-2500) : contenido

    await sock.sendMessage(
      msg.chat,
      {
        text:
          `⚠️ *Últimos errores del bot:*\n\`\`\`${recortado}\`\`\`\n\n` +
          `> *.error clear* para borrar · *.error test* para probar`,
      },
      { quoted: msg }
    )
  },
}
