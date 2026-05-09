import { useState, useEffect, useRef } from 'react'
import { useChatStore } from '@/stores/useChatStore'

const DRAFT_KEY = 'storycode-draft-input'

export function useInputDraft() {
  const { inputText, setInputText } = useChatStore()
  const loaded = useRef(false)

  // 加载草稿
  useEffect(() => {
    if (loaded.current) return
    loaded.current = true
    try {
      const saved = localStorage.getItem(DRAFT_KEY)
      if (saved) setInputText(saved)
    } catch {}
  }, [setInputText])

  // 自动保存
  useEffect(() => {
    const timer = setInterval(() => {
      const text = useChatStore.getState().inputText
      if (text) {
        try { localStorage.setItem(DRAFT_KEY, text) } catch {}
      }
    }, 3000)
    return () => clearInterval(timer)
  }, [])

  // 监听输入变化保存
  useEffect(() => {
    if (inputText) {
      try { localStorage.setItem(DRAFT_KEY, inputText) } catch {}
    } else {
      try { localStorage.removeItem(DRAFT_KEY) } catch {}
    }
  }, [inputText])

  // 清除草稿
  const clearDraft = () => {
    try { localStorage.removeItem(DRAFT_KEY) } catch {}
  }

  return { clearDraft }
}
