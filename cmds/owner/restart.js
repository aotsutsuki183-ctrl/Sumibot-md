import db from '#db'

export default {
  command: ['restart', 'reiniciar'],
  category: 'owner',
  description: 'Reiniciar el host y avisar cuando vuelva a estar activo.',
  isOwner: true,
  run: async ({ msg, sock }) => {
    const botJid = sock.user.id.split(':')[0] + '@s.whatsapp.net'

    try {
      await db.updateSettings(botJid, 'restartFor', msg.sender)
      await db.updateSettings(botJid, 'restartChat', msg.chat)
      await db.updateSettings(botJid, 'restartTime', Date.now())
    } catch (e) {
      console.error('No se pudo guardar datos de reinicio:', e)
    }

    await sock.reply(
      msg.chat,
      `✎ Reiniciando el Socket...\n> *Te avisaré aquí en cuanto vuelva a estar activo.*`,
      msg
    )

    setTimeout(() => {
      if (process.send) {
        process.send('restart')
      } else {
        process.exit(0)
      }
    }, 3000)
  },
}
