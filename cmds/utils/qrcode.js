import QRCode from 'qrcode'

export default {
  command: ['qr', 'qrcode', 'generarqr'],
  category: 'utils',
  description: 'Genera un código QR en imagen a partir de un texto o enlace',
  uso: '<texto o enlace>',
  run: async ({ msg, sock, args, usedPrefix }) => {
    try {
      const quotedText =
        msg?.quoted?.text ||
        msg?.quoted?.caption ||
        msg?.quoted?.message?.conversation ||
        msg?.quoted?.message?.extendedTextMessage?.text ||
        ''

      const content = (args.join(' ').trim() || String(quotedText).trim())

      if (!content) {
        return await msg.reply(
          `📲 *Generador de Código QR*\n\n` +
          `Uso: *${usedPrefix}qr <texto o enlace>*\n` +
          `Ejemplo: *${usedPrefix}qr https://github.com/aotsutsuki183-ctrl/Sumibot-md*\n` +
          `También puedes responder a un mensaje con *${usedPrefix}qr*.`
        )
      }

      if (content.length > 900) {
        return await msg.reply('❌ El texto es demasiado largo para un código QR legible (máximo 900 caracteres).')
      }

      const qrBuffer = await QRCode.toBuffer(content, {
        type: 'png',
        width: 512,
        margin: 2,
        errorCorrectionLevel: 'M',
        color: {
          dark: '#000000',
          light: '#FFFFFF'
        }
      })

      await sock.sendMessage(
        msg.chat,
        {
          image: qrBuffer,
          caption: `✅ *Código QR generado*\n📝 *Contenido:* ${content.length > 150 ? content.slice(0, 150) + '...' : content}`
        },
        { quoted: msg }
      )
    } catch (err) {
      console.error('[CMD:qr] Error:', err)
      await msg.reply('❌ No se pudo generar el código QR. Intenta nuevamente.')
    }
  }
               }
      
