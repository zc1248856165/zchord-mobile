import { useCallback, useRef, forwardRef, useImperativeHandle, useState } from 'react'
import Input, { type InputType, type InputProps } from '@/components/common/Input'
import { useI18n } from '@/lang'

export interface SearchInputProps {
  playlist: boolean
  onChangeText: (text: string) => void
  onSubmit: (text: string) => void
  onBlur: () => void
  onTouchStart: () => void
}

export interface SearchInputType {
  setText: (text: string) => void
  focus: () => void
  blur: () => void
}

export default forwardRef<SearchInputType, SearchInputProps>(({ playlist, onChangeText, onSubmit, onBlur, onTouchStart }, ref) => {
  const [text, setText] = useState('')
  const t = useI18n()
  const inputRef = useRef<InputType>(null)

  useImperativeHandle(ref, () => ({
    setText(text) {
      setText(text)
    },
    focus() {
      inputRef.current?.focus()
    },
    blur() {
      inputRef.current?.blur()
    },
  }))

  const handleChangeText = (text: string) => {
    setText(text)
    onChangeText(text.trim())
  }

  const handleClearText = useCallback(() => {
    setText('')
    onChangeText('')
    onSubmit('')
  }, [onChangeText, onSubmit])

  const handleSubmit = useCallback<NonNullable<InputProps['onSubmitEditing']>>(({ nativeEvent: { text } }) => {
    onSubmit(text)
  }, [onSubmit])

  return (
    <Input
      ref={inputRef}
      autoFocus={playlist}
      placeholder={t(playlist ? 'playlist_search' : 'source_picker_search_placeholder')}
      returnKeyType="search"
      value={text}
      onChangeText={handleChangeText}
      onBlur={onBlur}
      onSubmitEditing={handleSubmit}
      onClearText={handleClearText}
      onTouchStart={onTouchStart}
      clearBtn={text.length > 0}
    />
  )
})
