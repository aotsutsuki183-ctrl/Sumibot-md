import { runYouTube } from '../../lib/youtube-media.js'

export default {
  command: ['play2', 'mp4', 'ytmp4', 'ytvideo', 'playvideo'],
  category: 'downloader',
  run: ctx => runYouTube(ctx, 'video')
}
