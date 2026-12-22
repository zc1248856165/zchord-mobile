import { Modal, Platform, SafeAreaView, View, type ModalProps } from 'react-native'
import { useTheme } from '@/store/theme/hook'

// RN modals live outside the navigation stack. UIKit negotiates orientation
// for each one separately, including dialogs above another sheet.
export default function AppModal({ children, ...props }: ModalProps) {
  const theme = useTheme()
  if (Platform.OS !== 'ios') return <Modal {...props}>{children}</Modal>
  return <Modal supportedOrientations={['portrait', 'landscape-left', 'landscape-right']} {...props}>
    <SafeAreaView style={{ flex: 1, backgroundColor: props.transparent ? 'transparent' : theme['c-content-background'] }}>
      <View style={{ flex: 1 }}>{children}</View>
    </SafeAreaView>
  </Modal>
}
