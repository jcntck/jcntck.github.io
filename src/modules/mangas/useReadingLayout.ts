import { useCallback, useRef, useState } from 'react'
import { readingLayout } from './view'

export function useReadingLayout() {
  const [layout, setLayout] = useState(() => readingLayout(0))
  const observer = useRef<ResizeObserver | null>(null)
  const ref = useCallback((element: HTMLElement | null) => {
    observer.current?.disconnect()
    observer.current = null
    if (!element) return
    const measure = () => {
      const next = readingLayout(element.getBoundingClientRect().width)
      setLayout(current => current.columns === next.columns ? current : next)
    }
    measure()
    if (typeof ResizeObserver !== 'undefined') {
      observer.current = new ResizeObserver(measure)
      observer.current.observe(element)
    }
  }, [])
  return { ...layout, ref }
}
