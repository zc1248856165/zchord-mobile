import { useHorizontalMode } from '@/utils/hooks'
import Vertical from './Vertical'
import Horizontal from './Horizontal'
import PublishedSources from '../PublishedSources'
// import { AppColors } from '@/theme'

export default () => {
  const isHorizontalMode = useHorizontalMode()

  return <PublishedSources kind="chart">
    {isHorizontalMode ? <Horizontal /> : <Vertical />}
  </PublishedSources>
}
