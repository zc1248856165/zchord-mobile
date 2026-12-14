import { useEffect, useState } from 'react'
import { apiOrigin } from '@/config/zchord'
import { useTheme } from '@/store/theme/hook'
import Text from '@/components/common/Text'

export default function Notice() {
  const [title, setTitle] = useState('')
  const theme = useTheme()
  useEffect(() => {
    if (!apiOrigin.startsWith('https://')) return
    const controller = new AbortController()
    const timer = setTimeout(() => { controller.abort() }, 5000)
    void fetch(apiOrigin + '/mobile/v1/notice', { signal: controller.signal })
      .then(async response => response.ok ? response.json() : null)
      .then(result => {
        if (!controller.signal.aborted && result?.code === 200 && typeof result.data?.title === 'string') {
          setTitle(result.data.title.slice(0, 64))
        }
      })
      .catch(() => {}) // Announcements are optional when offline.
      .finally(() => { clearTimeout(timer) })
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [])
  return title ? <Text size={13} numberOfLines={2} color={theme['c-font']}
    style={{ paddingHorizontal: 16, paddingVertical: 7, backgroundColor: theme['c-primary-alpha-900'] }}>{title}</Text> : null
}
