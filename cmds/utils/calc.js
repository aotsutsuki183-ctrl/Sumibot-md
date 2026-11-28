export default {
  command: ['calc', 'calcular', 'mathcalc'],
  category: 'utils',
  description: 'Resuelve operaciones matemáticas básicas (+, -, *, /, %, ^ y paréntesis)',
  uso: '<expresión matemática>',
  run: async ({ msg, args, usedPrefix }) => {
    try {
      const expr = args.join(' ').trim()
      if (!expr) {
        return await msg.reply(`Uso correcto: *${usedPrefix}calc (15 + 5) * 2 / 4*`)
      }

      if (expr.length > 120) {
        return await msg.reply('❌ La expresión es demasiado larga (máximo 120 caracteres).')
      }

      const result = evaluateMathExpression(expr)
      if (!Number.isFinite(result)) {
        return await msg.reply('❌ El resultado no es un número finito (revisa divisiones entre cero).')
      }

      const formatted = Number.isInteger(result) ? result.toString() : Number(result.toFixed(8)).toString()
      await msg.reply(`🧮 *Expresión:* \`${expr}\`\n✅ *Resultado:* *${formatted}*`)
    } catch (err) {
      await msg.reply(`❌ Expresión inválida: ${err.message}`)
    }
  }
}

function tokenize(input) {
  const tokens = []
  let i = 0

  while (i < input.length) {
    const ch = input[i]

    if (/\s/.test(ch)) {
      i++
      continue
    }

    if (/[0-9.]/.test(ch)) {
      let numStr = ''
      let dotCount = 0
      while (i < input.length && /[0-9.]/.test(input[i])) {
        if (input[i] === '.') {
          dotCount++
          if (dotCount > 1) throw new Error('decimal mal formado')
        }
        numStr += input[i]
        i++
      }
      if (numStr === '.') throw new Error('decimal incompleto')
      tokens.push({ type: 'number', value: parseFloat(numStr) })
      continue
    }

    if (ch === '(' || ch === ')') {
      tokens.push({ type: ch === '(' ? 'lparen' : 'rparen', value: ch })
      i++
      continue
    }

    if (['+', '-', '*', '/', '%', '^'].includes(ch)) {
      tokens.push({ type: 'op', value: ch })
      i++
      continue
    }

    throw new Error(`carácter no permitido '${ch}'`)
  }

  return tokens
}

function evaluateMathExpression(expr) {
  const rawTokens = tokenize(expr)
  if (rawTokens.length === 0) throw new Error('expresión vacía')

  // Normaliza signos unarios (+ / -) convirtiéndolos en operandos explícitos (0 + x / 0 - x)
  const tokens = []
  for (let i = 0; i < rawTokens.length; i++) {
    const t = rawTokens[i]
    const prev = tokens[tokens.length - 1]
    const isUnary =
      t.type === 'op' &&
      (t.value === '+' || t.value === '-') &&
      (!prev || prev.type === 'op' || prev.type === 'lparen')

    if (isUnary) {
      tokens.push({ type: 'number', value: 0 })
    }
    tokens.push(t)
  }

  const precedence = {
    '+': { prec: 1, assoc: 'L' },
    '-': { prec: 1, assoc: 'L' },
    '*': { prec: 2, assoc: 'L' },
    '/': { prec: 2, assoc: 'L' },
    '%': { prec: 2, assoc: 'L' },
    '^': { prec: 3, assoc: 'R' }
  }

  const outputQueue = []
  const opStack = []

  for (const token of tokens) {
    if (token.type === 'number') {
      outputQueue.push(token)
    } else if (token.type === 'op') {
      const curr = precedence[token.value]
      while (opStack.length > 0) {
        const top = opStack[opStack.length - 1]
        if (top.type !== 'op') break
        const topInfo = precedence[top.value]
        const shouldPop =
          (curr.assoc === 'L' && curr.prec <= topInfo.prec) ||
          (curr.assoc === 'R' && curr.prec < topInfo.prec)
        if (!shouldPop) break
        outputQueue.push(opStack.pop())
      }
      opStack.push(token)
    } else if (token.type === 'lparen') {
      opStack.push(token)
    } else if (token.type === 'rparen') {
      let foundLeftParen = false
      while (opStack.length > 0) {
        const popped = opStack.pop()
        if (popped.type === 'lparen') {
          foundLeftParen = true
          break
        }
        outputQueue.push(popped)
      }
      if (!foundLeftParen) throw new Error('paréntesis desbalanceados')
    }
  }

  while (opStack.length > 0) {
    const popped = opStack.pop()
    if (popped.type === 'lparen' || popped.type === 'rparen') {
      throw new Error('paréntesis desbalanceados')
    }
    outputQueue.push(popped)
  }

  const evalStack = []
  for (const item of outputQueue) {
    if (item.type === 'number') {
      evalStack.push(item.value)
    } else if (item.type === 'op') {
      if (evalStack.length < 2) throw new Error('sintaxis inválida')
      const b = evalStack.pop()
      const a = evalStack.pop()
      let res
      switch (item.value) {
        case '+':
          res = a + b
          break
        case '-':
          res = a - b
          break
        case '*':
          res = a * b
          break
        case '/':
          if (b === 0) throw new Error('división por cero')
          res = a / b
          break
        case '%':
          if (b === 0) throw new Error('módulo por cero')
          res = a % b
          break
        case '^':
          res = Math.pow(a, b)
          break
        default:
          throw new Error('operador no soportado')
      }
      evalStack.push(res)
    }
  }

  if (evalStack.length !== 1) throw new Error('expresión incompleta')
  return evalStack[0]
        }
        
