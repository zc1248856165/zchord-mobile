import { View } from 'react-native'
import { exitApp } from '@/core/common'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'
import { confirmDialog, createStyle, exitApp as backHome } from '@/utils/tools'
import Button from '../../components/Button'

export default function AppActions() {
  const t = useI18n()
  const showBack = useSettingValue('common.showBackBtn')
  const showExit = useSettingValue('common.showExitBtn')
  if (!showBack && !showExit) return null

  const confirmExit = () => {
    void confirmDialog({
      message: t('exit_app_tip'),
      cancelButtonText: t('cancel'),
      confirmButtonText: t('nav_exit'),
    }).then(confirmed => {
      if (confirmed) exitApp('Exit Btn')
    })
  }

  return (
    <View style={styles.actions}>
      {showBack && <Button onPress={backHome}>{t('back_home')}</Button>}
      {showExit && <Button onPress={confirmExit}>{t('nav_exit')}</Button>}
    </View>
  )
}

const styles = createStyle({
  actions: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 14, paddingVertical: 6 },
})
