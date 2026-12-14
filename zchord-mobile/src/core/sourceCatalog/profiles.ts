const shared = ['search', 'lists', 'charts', 'lyric', 'audio'] as const

export const referenceProfiles = [
  { id: 'tx', name: '腾讯音乐', version: '2025.09.13', capabilities: shared },
  { id: 'wy', name: '网易音乐', version: '2025.09.14', capabilities: shared },
  { id: 'kg', name: '酷狗音乐', version: '2025.10.01', capabilities: shared },
  { id: 'kw', name: '酷我音乐', version: '2025.09.16', capabilities: shared },
  { id: 'git', name: 'GitCode', version: '2025.08.26', capabilities: ['search', 'lists'] as const },
]
