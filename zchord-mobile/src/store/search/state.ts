export type SearchType = 'music' | 'songlist'

export interface InitState {
  temp_source: 'kw'
  // temp_source: LX.OnlineSource
  searchText: string
  tipListInfo: {
    text: string
    source: 'kw'
    list: string[]
  }
}

const state: InitState = {
  temp_source: 'kw',
  searchText: '',
  tipListInfo: {
    text: '',
    source: 'kw',
    list: [],
  },
}


export default state
