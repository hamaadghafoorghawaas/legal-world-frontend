import { useRef, useState } from 'react'

const hasFiles = (event) => [...(event.dataTransfer?.types || [])].includes('Files')

/** Makes an element take dropped files. Spread "props" on it; "over" is true while files hover above. */
function useDrop(onFiles) {
  const [over, setOver] = useState(0)
  const depth = useRef(0)
  return {
    over,
    props: {
      onDragEnter: (event) => { if (!hasFiles(event)) return; event.preventDefault(); depth.current += 1; setOver(event.dataTransfer.items?.length || 1) },
      onDragOver: (event) => { if (hasFiles(event)) event.preventDefault() },
      onDragLeave: () => { depth.current = Math.max(0, depth.current - 1); if (!depth.current) setOver(0) },
      onDrop: (event) => { if (!hasFiles(event)) return; event.preventDefault(); depth.current = 0; setOver(0); onFiles(event.dataTransfer.files) },
    },
  }
}

export default useDrop
