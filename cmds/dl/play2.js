import { runYouTube } from '../../lib/youtube-media.js'

export default {
  command: ['play2', 'mp4', 'ytmp4', 'ytvideo', 'playvideo'],
  category: 'downloader',
  description: 'Busca videos o descarga MP4 directamente.',
  run: ctx => runYouTube(ctx, ctx.command === 'play2' ? 'menu' : 'video')
}
