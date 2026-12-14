import { normalizeTracks } from './track'
import { eapiRequest } from './utils/index'

export default {
  limit: 30,
  total: 0,
  page: 0,
  allPage: 1,
  musicSearch(str, page, limit) {
    const offset = limit * (page - 1)
    const total = page === 1
    return eapiRequest('/api/search/song/list/page', {
      keyword: str,
      needCorrect: '1',
      channel: 'typing',
      offset,
      scene: 'normal',
      total,
      limit,
    }).promise.then(async({ body }) => {
      if (body?.code !== 400) return body

      const { body: fallback } = await eapiRequest('/api/cloudsearch/pc', {
        s: str,
        type: 1,
        limit,
        total: true,
        offset,
      }).promise
      if (fallback?.code !== 200 || !fallback.result) return fallback
      return {
        code: 200,
        data: {
          resources: fallback.result.songs ?? [],
          totalCount: fallback.result.songCount,
        },
      }
    })
  },
  search(str, page = 1, limit, retryNum = 0) {
    if (++retryNum > 3) return Promise.reject(new Error('try max num'))
    if (limit == null) limit = this.limit
    return this.musicSearch(str, page, limit).then(result => {
      if (result?.code !== 200 || !result.data) return this.search(str, page, limit, retryNum)
      const list = normalizeTracks(result.data.resources)
      const nextPagePossible = list.length === limit && result.data.totalCount == null
      this.total = result.data.totalCount ?? (page - 1) * limit + list.length
      this.page = page
      this.allPage = nextPagePossible ? page + 1 : Math.ceil(this.total / limit)

      return {
        list,
        allPage: this.allPage,
        limit,
        total: this.total,
        source: 'wy',
      }
    })
  },
}
