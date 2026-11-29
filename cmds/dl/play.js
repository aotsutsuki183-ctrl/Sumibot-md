import { runYouTube } from '../../lib/youtube-media.js'

export default {
  command: ['play', 'mp3', 'ytmp3', 'ytaudio', 'playaudio'],
  category: 'downloader',
  run: ctx => runYouTube(ctx, 'audio')
}
