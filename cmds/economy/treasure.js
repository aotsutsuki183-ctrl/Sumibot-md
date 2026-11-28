import db from '#db';

const TREASURE_SPOTS = [
  'las ruinas sumergidas',
  'un búnker abandonado',
  'una cueva de cristal',
  'el sótano de una mansión antigua',
  'un naufragio en el arrecife',
  'una bóveda subterránea',
  'el templo de la selva',
  'un tren minero olvidado'
];

const TREASURE_FINDS = [
  'encontraste un cofre sellado con monedas antiguas',
  'descubriste una reliquia oculta tras una pared falsa',
  'hallaste un lingote escondido bajo los escombros',
  'recuperaste un alijo olvidado de una expedición pasada',
  'desenterraste una bolsa de monedas de oro y plata'
];

const EMPTY_SPOTS = [
  'el cofre estaba vacío y solo quedaban telarañas',
  'una trampa vieja te obligó a retroceder sin botín',
  'llegaste tarde y otro explorador ya se había llevado el tesoro',
  'el mapa llevaba a una piedra común sin valor'
];

export default {
  command: ['treasure', 'tesoro', 'buscar', 'buscartesoro'],
  category: 'economy',
  description: 'Explora lugares ocultos para encontrar monedas de tesoro.',
  run: async ({ msg, sock, usedPrefix }) => {
    try {
      const chat = db.getChat(msg.chat) || {};
      if (chat.adminonly || !chat.economy) {
        return await msg.reply(
          `ꕥ Los comandos de *Economía* están desactivados en este grupo.\n\nUn *administrador* puede activarlos con:\n» *${usedPrefix}economy on*`
        );
      }

      const botId = (sock?.user?.id || '').split(':')[0] + '@s.whatsapp.net';
      const settings = db.getSettings(botId) || {};
      const monedas = settings.currency || 'coins';

      db.setCreate('chat_users', [msg.chat, msg.sender], 'lasttreasure', 0);
      db.setCreate('chat_users', [msg.chat, msg.sender], 'coins', 0);

      const user = db.getChatUser(msg.chat, msg.sender) || {};

      const senderNum = String(msg.sender || '').split('@')[0].split(':')[0].replace(/\D/g, '');
      const ownersList = (global.owner || []).map(x => String(x).replace(/\D/g, ''));
      const isOwner = ownersList.includes(senderNum) || (botId !== '@s.whatsapp.net' && msg.sender === botId);

      const cooldownMs = 4 * 60 * 1000;
      const lastTreasure = Number(user.lasttreasure) || 0;

      if (!isOwner && Date.now() < lastTreasure) {
        const tiempoRestante = formatTime(lastTreasure - Date.now());
        return await sock.reply(
          msg.chat,
          `🧭 Debes esperar *${tiempoRestante}* para volver a buscar tesoros.`,
          msg
        );
      }

      const currentCoins = Number(user.coins) || 0;
      const spot = pickRandom(TREASURE_SPOTS);

      if (!isOwner) {
        db.updateChatUser(msg.chat, msg.sender, 'lasttreasure', Date.now() + cooldownMs);
      }

      // 25% de probabilidad de encontrar el lugar vacío sin perder monedas
      if (Math.random() < 0.25) {
        const emptyReason = pickRandom(EMPTY_SPOTS);
        return await sock.reply(
          msg.chat,
          `🧭 *Búsqueda sin Botín*\n\nExploraste *${spot}*, pero ${emptyReason}.\n💰 Saldo actual: *¥${currentCoins.toLocaleString()} ${monedas}*`,
          msg
        );
      }

      let reward = Math.floor(Math.random() * (9500 - 1800 + 1)) + 1800;
      let jackText = '';

      // 15% de probabilidad de hallazgo raro con multiplicador 2x
      if (Math.random() < 0.15) {
        reward *= 2;
        jackText = '\n✦ *¡Hallazgo Legendario!* Duplicaste el valor del tesoro.';
      }

      const newBalance = currentCoins + reward;
      db.updateChatUser(msg.chat, msg.sender, 'coins', newBalance);

      const findText = pickRandom(TREASURE_FINDS);
      const response =
        `🗺️ *¡Tesoro Encontrado!*\n\n` +
        `Al explorar *${spot}*, ${findText}.\n\n` +
        `💰 Recompensa: *¥${reward.toLocaleString()} ${monedas}*${jackText}`;

      await sock.sendMessage(msg.chat, { text: response }, { quoted: msg });
    } catch (err) {
      console.error('[CMD:treasure] Error:', err);
      await msg.reply('❌ Ocurrió un error al ejecutar la búsqueda del tesoro.');
    }
  }
};

function formatTime(ms) {
  const totalSec = Math.max(1, Math.ceil(ms / 1000));
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  const parts = [];
  if (minutes > 0) parts.push(`${minutes} m`);
  parts.push(`${seconds} s`);
  return parts.join(' ');
}

function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)];
  }
  
