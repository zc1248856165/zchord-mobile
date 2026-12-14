import { httpFetch } from '../../request'
import { weapi } from './utils/crypto'
import { normalizeTracks } from './track'
// https://github.com/Binaryify/NeteaseCloudMusicApi/blob/master/module/song_detail.js

export default {
  async resolveTracks(ids, songs, privileges) {
    const tracks = new Map(normalizeTracks(songs, privileges).map(track => [String(track.songmid), track]))
    const missing = ids.filter(id => !tracks.has(String(id)))
    if (missing.length) {
      const { list } = await this.getList(missing)
      for (const track of list) tracks.set(String(track.songmid), track)
    }
    return ids.flatMap(id => tracks.get(String(id)) ?? [])
  },
  async getList(ids = [], retryNum = 0) {
    if (retryNum > 2) return Promise.reject(new Error('try max num'))

    const requestObj = httpFetch('https://music.163.com/weapi/v3/song/detail', {
      method: 'post',
      headers: {
        'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/60.0.3112.90 Safari/537.36',
        origin: 'https://music.163.com',
      },
      form: weapi({
        c: '[' + ids.map(id => ('{"id":' + id + '}')).join(',') + ']',
        ids: '[' + ids.join(',') + ']',
      }),
    })
    const { body, statusCode } = await requestObj.promise
    if (statusCode != 200 || body.code !== 200) throw new Error('获取歌曲详情失败')
    // console.log(body)
    return { source: 'wy', list: normalizeTracks(body.songs, body.privileges) }
  },
}
