export const repository = 'https://github.com/zc1248856165/zchord-mobile'
export const officialWebsiteHost = 'www.zchord.cn'
// Clear the temporary host once the official domain is ready.
export const temporaryWebsiteHost: string = 'zchord.wikicv.cn'
export const websiteHost = temporaryWebsiteHost || officialWebsiteHost
export const websiteOrigin = `https://${websiteHost}`
export const docsOrigin = repository + '#readme'
export const downloadOrigin = repository + '/releases'
export const apiOrigin: string = 'https://api.zichord.cn'
