import { useEffect, useState } from 'react'

/** Tries again by itself a few times when the first load fails. */
export default function useRetry(load) {
  const [left, setLeft] = useState(10)
  const [tries, setTries] = useState(3)
  const waiting = load.error && tries > 0
  const { reload } = load
  useEffect(() => {
    if (!waiting) return undefined
    const timer = setTimeout(() => {
      if (left > 1) { setLeft(left - 1); return }
      setLeft(10)
      setTries(tries - 1)
      reload()
    }, 1000)
    return () => clearTimeout(timer)
  }, [waiting, left, tries, reload])
  return waiting ? left : 0
}
