import { LIST_IDS } from '@/config/constant'
import { addListMusics } from '@/core/list'
import settingState from '@/store/setting/state'
import { toast } from '@/utils/tools'

export async function collectTracks(tracks: LX.Music.MusicInfo[]) {
  try {
    await addListMusics(LIST_IDS.LOVE, tracks, settingState.setting['list.addMusicLocationType'])
    toast(global.i18n.t('track_collect_done'))
    return true
  } catch {
    toast(global.i18n.t('list_edit_action_tip_add_failed'))
    return false
  }
}
