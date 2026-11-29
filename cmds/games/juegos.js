const partidas = new Map();
const TIEMPO_PARTIDA = 30 * 60 * 1000;
const MAX_PARTIDAS = 300;

const emotes = {
  x: '❌',
  o: '⭕',
  hidden: '❔',
  apple: '🍎',
  snake: '🐍',
  empty: '▫️'
};

function clave(msg) {
  return `${msg.chat}:${msg.sender}`;
}

function limpiarPartidas() {
  const ahora = Date.now();
  for (const [id, partida] of partidas) {
    if (ahora - partida.updated > TIEMPO_PARTIDA) partidas.delete(id);
  }
  while (partidas.size > MAX_PARTIDAS) {
    partidas.delete(partidas.keys().next().value);
  }
}

function guardarPartida(id, partida) {
  partida.updated = Date.now();
  partidas.set(id, partida);
  limpiarPartidas();
}

function fila(id, title, description = '') {
  return { id, title, description };
}

function botonSeleccion(title, rows, prefix, sectionTitle = 'Shadow Flash Arcade') {
  return [{
    name: 'single_select',
    buttonParamsJson: JSON.stringify({
      title,
      sections: [{ title: sectionTitle, rows: rows.map(row => ({ ...row, id: `${prefix}arcade ${row.id}` })) }]
    })
  }];
}

async function enviarLista(sock, msg, text, title, rows, prefix) {
  return sock.sendMessage(msg.chat, {
    text,
    footer: '🎮 Shadow Flash Arcade',
    interactiveButtons: botonSeleccion(title, rows, prefix)
  }, { quoted: msg });
}

async function menu(sock, msg, texto = 'Elige un juego para comenzar:', prefix = '.') {
  const id = clave(msg);
  partidas.delete(id);
  const rows = [
    fila('sfj:start:ttt', '❎ Tres en raya', 'Juega contra el bot'),
    fila('sfj:start:memory', '🧠 Memoria', 'Encuentra las cuatro parejas'),
    fila('sfj:start:guess', '🔢 Adivina el número', 'Tienes tres intentos'),
    fila('sfj:start:rps', '✊ Piedra, papel o tijera', 'Desafía al bot'),
    fila('sfj:start:snake', '🐍 Serpiente retro', 'Mueve la serpiente por turnos')
  ];
  return enviarLista(sock, msg, `╭━━━〔 🎮 ARCADE 〕━━━╮\n${texto}\n╰━━━━━━━━━━━━━━━━━━╯`, 'ESCOGER JUEGO', rows, prefix);
}

function ganadorTTT(tablero, ficha) {
  const lineas = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6]
  ];
  return lineas.some(linea => linea.every(i => tablero[i] === ficha));
}

function mejorMovimiento(tablero, ficha) {
  for (let i = 0; i < 9; i++) {
    if (tablero[i]) continue;
    tablero[i] = ficha;
    const gana = ganadorTTT(tablero, ficha);
    tablero[i] = '';
    if (gana) return i;
  }
  return -1;
}

function movimientoBotTTT(tablero) {
  let movimiento = mejorMovimiento(tablero, 'O');
  if (movimiento !== -1) return movimiento;
  movimiento = mejorMovimiento(tablero, 'X');
  if (movimiento !== -1) return movimiento;
  if (!tablero[4]) return 4;
  const esquinas = [0, 2, 6, 8].filter(i => !tablero[i]);
  if (esquinas.length) return esquinas[Math.floor(Math.random() * esquinas.length)];
  const libres = tablero.map((v, i) => v ? -1 : i).filter(i => i !== -1);
  return libres.length ? libres[Math.floor(Math.random() * libres.length)] : -1;
}

function dibujarTTT(tablero) {
  const celdas = tablero.map((v, i) => v || `${i + 1}️⃣`);
  return `${celdas[0]} │ ${celdas[1]} │ ${celdas[2]}\n──────────\n${celdas[3]} │ ${celdas[4]} │ ${celdas[5]}\n──────────\n${celdas[6]} │ ${celdas[7]} │ ${celdas[8]}`;
}

async function mostrarTTT(sock, msg, partida, nota = 'Toca una casilla libre:', prefix = '.') {
  const libres = partida.board.map((v, i) => v ? null : i).filter(i => i !== null);
  const rows = libres.map(i => fila(`sfj:ttt:${i}`, `Casilla ${i + 1}`, 'Colocar tu ❌'));
  rows.push(fila('sfj:menu', '↩️ Volver al menú'));
  return enviarLista(sock, msg, `❎ *TRES EN RAYA*\n\n${dibujarTTT(partida.board)}\n\n${nota}`, 'ELIGE CASILLA', rows, prefix);
}

function mezclar(arr) {
  const copia = [...arr];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

function dibujarMemoria(partida) {
  const visibles = new Set([...partida.matched, ...partida.selected]);
  const cartas = partida.cards.map((c, i) => visibles.has(i) ? c : emotes.hidden);
  return `${cartas.slice(0, 4).join('  ')}\n${cartas.slice(4, 8).join('  ')}`;
}

async function mostrarMemoria(sock, msg, partida, nota = 'Toca una carta para descubrirla:', prefix = '.') {
  const excluidas = new Set([...partida.matched]);
  if (partida.selected.length === 1) excluidas.add(partida.selected[0]);
  if (partida.selected.length === 2) {
    partida.selected.forEach(i => excluidas.add(i));
  }
  const rows = partida.cards
    .map((_, i) => i)
    .filter(i => !excluidas.has(i))
    .map(i => fila(`sfj:memory:${i}`, `Carta ${i + 1}`, 'Voltear carta'));
  rows.push(fila('sfj:menu', '↩️ Volver al menú'));
  return enviarLista(sock, msg, `🧠 *JUEGO DE MEMORIA*\nParejas encontradas: ${partida.matched.size / 2} de 4\n\n${dibujarMemoria(partida)}\n\n${nota}`, 'ESCOGER CARTA', rows, prefix);
}

async function iniciarAdivina(sock, msg, prefix) {
  const id = clave(msg);
  const partida = { type: 'guess', secret: Math.floor(Math.random() * 9) + 1, attempts: 3, updated: Date.now() };
  guardarPartida(id, partida);
  return mostrarAdivina(sock, msg, partida, 'Piensa bien: tienes *3 intentos*.', prefix);
}

async function mostrarAdivina(sock, msg, partida, nota = 'Elige un número del 1 al 9:', prefix = '.') {
  const rows = Array.from({ length: 9 }, (_, i) => fila(`sfj:guess:${i + 1}`, `Número ${i + 1}`));
  rows.push(fila('sfj:menu', '↩️ Volver al menú'));
  return enviarLista(sock, msg, `🔢 *ADIVINA EL NÚMERO*\nIntentos restantes: *${partida.attempts}*\n\n${nota}`, 'ESCOGER NÚMERO', rows, prefix);
}

async function iniciarRPS(sock, msg, prefix) {
  const id = clave(msg);
  const partida = { type: 'rps', updated: Date.now() };
  guardarPartida(id, partida);
  return mostrarRPS(sock, msg, 'Elige tu jugada:', prefix);
}

async function mostrarRPS(sock, msg, nota, prefix = '.') {
  const rows = [
    fila('sfj:rps:piedra', '✊ Piedra'),
    fila('sfj:rps:papel', '✋ Papel'),
    fila('sfj:rps:tijera', '✌️ Tijera'),
    fila('sfj:menu', '↩️ Volver al menú')
  ];
  return enviarLista(sock, msg, `✊ *PIEDRA, PAPEL O TIJERA*\n${nota}`, 'ESCOGER JUGADA', rows, prefix);
}

function nuevaComida(serpiente) {
  const libres = [];
  for (let y = 0; y < 6; y++) {
    for (let x = 0; x < 6; x++) {
      if (!serpiente.some(([sx, sy]) => sx === x && sy === y)) libres.push([x, y]);
    }
  }
  return libres.length ? libres[Math.floor(Math.random() * libres.length)] : null;
}

function dibujarSnake(partida) {
  const lineas = [];
  for (let y = 0; y < 6; y++) {
    const linea = [];
    for (let x = 0; x < 6; x++) {
      if (partida.snake[0][0] === x && partida.snake[0][1] === y) linea.push('🐍');
      else if (partida.food && partida.food[0] === x && partida.food[1] === y) linea.push('🍎');
      else if (partida.snake.some(([sx, sy]) => sx === x && sy === y)) linea.push('🟩');
      else linea.push('▫️');
    }
    lineas.push(linea.join(''));
  }
  return lineas.join('\n');
}

async function mostrarSnake(sock, msg, partida, nota = 'Elige hacia dónde avanzar:', prefix = '.') {
  const rows = [
    fila('sfj:snake:up', '⬆️ Arriba'),
    fila('sfj:snake:down', '⬇️ Abajo'),
    fila('sfj:snake:left', '⬅️ Izquierda'),
    fila('sfj:snake:right', '➡️ Derecha'),
    fila('sfj:menu', '↩️ Volver al menú')
  ];
  return enviarLista(sock, msg, `🐍 *SERPIENTE RETRO*\nPuntuación: *${partida.score}*\n\n${dibujarSnake(partida)}\n\n${nota}`, 'MOVER SERPIENTE', rows, prefix);
}

async function iniciarJuego(tipo, sock, msg, prefix) {
  const id = clave(msg);
  if (tipo === 'ttt') {
    const partida = { type: 'ttt', board: Array(9).fill(''), updated: Date.now() };
    guardarPartida(id, partida);
    return mostrarTTT(sock, msg, partida, 'Tú eres ❌. El bot juega con ⭕.', prefix);
  }
  if (tipo === 'memory') {
    const iconos = ['🍒', '🍋', '🍇', '🍉'];
    const partida = { type: 'memory', cards: mezclar([...iconos, ...iconos]), matched: new Set(), selected: [], updated: Date.now() };
    guardarPartida(id, partida);
    return mostrarMemoria(sock, msg, partida, 'Toca una carta para descubrirla:', prefix);
  }
  if (tipo === 'guess') return iniciarAdivina(sock, msg, prefix);
  if (tipo === 'rps') return iniciarRPS(sock, msg, prefix);
  if (tipo === 'snake') {
    const snake = [[2, 2], [1, 2], [0, 2]];
    const partida = { type: 'snake', snake, food: nuevaComida(snake), score: 0, updated: Date.now() };
    guardarPartida(id, partida);
    return mostrarSnake(sock, msg, partida, 'Elige hacia dónde avanzar:', prefix);
  }
}

async function terminar(sock, msg, resultado, prefix) {
  partidas.delete(clave(msg));
  return menu(sock, msg, resultado, prefix);
}

async function procesarAccion(sock, msg, accion, prefix) {
  const id = clave(msg);
  if (accion === 'sfj:menu') return menu(sock, msg, undefined, prefix);
  if (accion.startsWith('sfj:start:')) return iniciarJuego(accion.split(':')[2], sock, msg, prefix);
  const partida = partidas.get(id);
  if (!partida) {
    return menu(sock, msg, 'Tu partida ya no está activa. Escoge un juego para comenzar otra vez.', prefix);
  }

  if (accion.startsWith('sfj:ttt:') && partida.type === 'ttt') {
    const casilla = Number(accion.split(':')[2]);
    if (!Number.isInteger(casilla) || casilla < 0 || casilla > 8 || partida.board[casilla]) {
      return mostrarTTT(sock, msg, partida, 'Esa casilla no está disponible. Elige otra:', prefix);
    }
    partida.board[casilla] = 'X';
    if (ganadorTTT(partida.board, 'X')) return terminar(sock, msg, `🎉 *¡Ganaste!*\n\n${dibujarTTT(partida.board)}`, prefix);
    if (partida.board.every(Boolean)) return terminar(sock, msg, `🤝 *¡Empate!*\n\n${dibujarTTT(partida.board)}`, prefix);
    const jugadaBot = movimientoBotTTT(partida.board);
    if (jugadaBot !== -1) partida.board[jugadaBot] = 'O';
    if (ganadorTTT(partida.board, 'O')) return terminar(sock, msg, `🤖 *El bot ganó esta ronda.*\n\n${dibujarTTT(partida.board)}`, prefix);
    if (partida.board.every(Boolean)) return terminar(sock, msg, `🤝 *¡Empate!*\n\n${dibujarTTT(partida.board)}`, prefix);
    guardarPartida(id, partida);
    return mostrarTTT(sock, msg, partida, 'Tu turno: coloca otra ❌.', prefix);
  }

  if (accion.startsWith('sfj:memory:') && partida.type === 'memory') {
    const carta = Number(accion.split(':')[2]);
    if (!Number.isInteger(carta) || carta < 0 || carta > 7 || partida.matched.has(carta)) {
      return mostrarMemoria(sock, msg, partida, 'Elige una carta disponible:', prefix);
    }
    if (partida.selected.length === 2) partida.selected = [];
    if (partida.selected.includes(carta)) return mostrarMemoria(sock, msg, partida, 'Elige otra carta distinta:', prefix);
    partida.selected.push(carta);
    let nota = 'Memoriza las cartas y toca otra para continuar.';
    if (partida.selected.length === 2) {
      const [a, b] = partida.selected;
      if (partida.cards[a] === partida.cards[b]) {
        partida.matched.add(a);
        partida.matched.add(b);
        nota = '✨ ¡Encontraste una pareja! Sigue buscando.';
      } else {
        nota = 'No son pareja. Memoriza las dos y toca otra carta para seguir.';
      }
    }
    guardarPartida(id, partida);
    if (partida.matched.size === 8) return terminar(sock, msg, '🏆 *¡Completaste todas las parejas!*', prefix);
    return mostrarMemoria(sock, msg, partida, nota, prefix);
  }

  if (accion.startsWith('sfj:guess:') && partida.type === 'guess') {
    const numero = Number(accion.split(':')[2]);
    if (!Number.isInteger(numero) || numero < 1 || numero > 9) return mostrarAdivina(sock, msg, partida, undefined, prefix);
    if (numero === partida.secret) return terminar(sock, msg, `🎯 *¡Correcto!* El número era *${partida.secret}*.`, prefix);
    partida.attempts--;
    if (partida.attempts <= 0) return terminar(sock, msg, `😅 Se acabaron los intentos. El número era *${partida.secret}*.`, prefix);
    guardarPartida(id, partida);
    const pista = numero < partida.secret ? '⬆️ El número secreto es mayor.' : '⬇️ El número secreto es menor.';
    return mostrarAdivina(sock, msg, partida, `${pista}\nTe quedan *${partida.attempts} intentos*.`, prefix);
  }

  if (accion.startsWith('sfj:rps:') && partida.type === 'rps') {
    const usuario = accion.split(':')[2];
    const opciones = ['piedra', 'papel', 'tijera'];
    if (!opciones.includes(usuario)) return mostrarRPS(sock, msg, 'Elige una opción válida:', prefix);
    const bot = opciones[Math.floor(Math.random() * opciones.length)];
    let resultado = usuario === bot ? '🤝 Empate.' :
      ((usuario === 'piedra' && bot === 'tijera') || (usuario === 'papel' && bot === 'piedra') || (usuario === 'tijera' && bot === 'papel')) ? '🎉 ¡Ganaste!' : '🤖 Ganó el bot.';
    guardarPartida(id, partida);
    return mostrarRPS(sock, msg, `Tú: *${usuario}*\nBot: *${bot}*\n${resultado}\n\nJuega otra ronda:`, prefix);
  }

  if (accion.startsWith('sfj:snake:') && partida.type === 'snake') {
    const direccion = accion.split(':')[2];
    const movimientos = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
    const delta = movimientos[direccion];
    if (!delta) return mostrarSnake(sock, msg, partida, 'Elige hacia dónde avanzar:', prefix);
    const cabeza = partida.snake[0];
    const nueva = [cabeza[0] + delta[0], cabeza[1] + delta[1]];
    const comio = partida.food && nueva[0] === partida.food[0] && nueva[1] === partida.food[1];
    const cuerpo = comio ? partida.snake : partida.snake.slice(0, -1);
    const choca = nueva[0] < 0 || nueva[0] > 5 || nueva[1] < 0 || nueva[1] > 5 || cuerpo.some(([x, y]) => x === nueva[0] && y === nueva[1]);
    if (choca) return terminar(sock, msg, `💥 *Fin del juego.*\nPuntuación: *${partida.score}*\n\n${dibujarSnake(partida)}`, prefix);
    partida.snake.unshift(nueva);
    if (comio) {
      partida.score++;
      partida.food = nuevaComida(partida.snake);
      if (!partida.food) return terminar(sock, msg, `🏆 *¡Ganaste! Llenaste el tablero.* Puntos: ${partida.score}`, prefix);
    } else {
      partida.snake.pop();
    }
    guardarPartida(id, partida);
    return mostrarSnake(sock, msg, partida, comio ? '🍎 ¡Comiste! Sigue avanzando.' : 'Elige el siguiente movimiento:', prefix);
  }

  return menu(sock, msg, 'No reconocí esa jugada. Escoge un juego para empezar de nuevo.', prefix);
}

export default {
  command: ['arcade', 'minijuegos'],
  category: 'games',
  description: 'Arcade interactivo con minijuegos por botones. Usa el comando arcade.',

  run: async ({ sock, msg, args, usedPrefix }) => {
    limpiarPartidas();
    const prefix = typeof usedPrefix === 'string' ? usedPrefix : '.';
    const accion = args?.[0] || '';
    if (accion.startsWith('sfj:')) return procesarAccion(sock, msg, accion, prefix);
    return menu(sock, msg, undefined, prefix);
  }
};
