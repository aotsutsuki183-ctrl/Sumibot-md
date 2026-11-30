import { runYouTube } from '../../lib/youtube-media.js'

export default {
  command: ['play', 'mp3', 'ytmp3', 'ytaudio', 'playaudio', 'mp3doc', 'playdoc', 'ytfile'],
  category: 'downloader',
  description: 'Busca música o descarga audio MP3 y documento MP3.',
  run: ctx => runYouTube(ctx, ctx.command === 'play' ? 'menu' : ['mp3doc','playdoc','ytfile'].includes(ctx.command) ? 'document' : 'audio')
}
