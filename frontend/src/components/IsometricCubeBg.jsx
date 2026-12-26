import { useEffect, useRef } from 'react'

export default function IsometricCubeBg() {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')

    let width = 0
    let height = 0
    let dpr = Math.min(window.devicePixelRatio || 1, 2)
    let rafId = null

    const tileW = 168
    const tileH = 84
    const maxLift = 88
    const radius = 520

    const pointer = { x: -9999, y: -9999, active: false }
    let cells = []

    const buildGrid = () => {
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      const cols = Math.ceil(width / tileW) + 3
      const rows = Math.ceil(height / (tileH / 2)) + 5
      cells = []
      for (let r = -2; r < rows; r++) {
        for (let c = -2; c < cols; c++) {
          const offsetX = r % 2 === 0 ? 0 : tileW / 2
          cells.push({
            cx: c * tileW + offsetX,
            cy: r * (tileH / 2),
            lift: 0,
          })
        }
      }
    }

    const onMove = (e) => {
      pointer.x = e.clientX
      pointer.y = e.clientY
      pointer.active = true
    }

    const onTouch = (e) => {
      if (e.touches && e.touches.length > 0) {
        pointer.x = e.touches[0].clientX
        pointer.y = e.touches[0].clientY
        pointer.active = true
      }
    }

    const onLeave = () => {
      pointer.active = false
    }

    const draw = () => {
      const isDark = document.documentElement.classList.contains('dark')
      ctx.clearRect(0, 0, width, height)

      // Subtle base grid stroke color
      const gridStroke = isDark ? 'rgba(148, 163, 184, 0.11)' : 'rgba(100, 116, 139, 0.14)'

      for (let i = 0; i < cells.length; i++) {
        const cell = cells[i]
        let target = 0
        if (pointer.active) {
          const dx = cell.cx - pointer.x
          const dy = cell.cy - pointer.y
          const dist = Math.hypot(dx, dy)
          if (dist < radius) {
            const t = 1 - dist / radius
            target = t * t * (3 - 2 * t) * maxLift
          }
        }
        cell.lift += (target - cell.lift) * 0.14
        if (cell.lift < 0.08) cell.lift = 0

        const hw = tileW / 2
        const hh = tileH / 2
        const x = cell.cx
        const y = cell.cy - cell.lift
        const h = cell.lift

        // Only draw 3D side faces when extruded
        if (h > 0.6) {
          const alpha = Math.min(1, h / maxLift)

          // Left face
          ctx.beginPath()
          ctx.moveTo(x - hw, y)
          ctx.lineTo(x, y + hh)
          ctx.lineTo(x, y + hh + h)
          ctx.lineTo(x - hw, y + h)
          ctx.closePath()
          ctx.fillStyle = isDark
            ? `rgba(99, 102, 241, ${0.14 + alpha * 0.28})`
            : `rgba(129, 140, 248, ${0.14 + alpha * 0.28})`
          ctx.fill()

          // Right face
          ctx.beginPath()
          ctx.moveTo(x + hw, y)
          ctx.lineTo(x, y + hh)
          ctx.lineTo(x, y + hh + h)
          ctx.lineTo(x + hw, y + h)
          ctx.closePath()
          ctx.fillStyle = isDark
            ? `rgba(79, 70, 229, ${0.18 + alpha * 0.34})`
            : `rgba(99, 102, 241, ${0.12 + alpha * 0.24})`
          ctx.fill()

          // Top face (lit brightest)
          ctx.beginPath()
          ctx.moveTo(x, y - hh)
          ctx.lineTo(x + hw, y)
          ctx.lineTo(x, y + hh)
          ctx.lineTo(x - hw, y)
          ctx.closePath()
          ctx.fillStyle = isDark
            ? `rgba(165, 180, 252, ${0.12 + alpha * 0.24})`
            : `rgba(255, 255, 255, ${0.72 + alpha * 0.25})`
          ctx.fill()
          ctx.strokeStyle = isDark
            ? `rgba(165, 180, 252, ${0.22 + alpha * 0.35})`
            : `rgba(129, 140, 248, ${0.2 + alpha * 0.35})`
          ctx.lineWidth = 1
          ctx.stroke()
        } else {
          // Flat isometric tile grid outline
          ctx.beginPath()
          ctx.moveTo(x, y - hh)
          ctx.lineTo(x + hw, y)
          ctx.lineTo(x, y + hh)
          ctx.lineTo(x - hw, y)
          ctx.closePath()
          ctx.strokeStyle = gridStroke
          ctx.lineWidth = 1
          ctx.stroke()
        }
      }

      rafId = requestAnimationFrame(draw)
    }

    buildGrid()
    window.addEventListener('resize', buildGrid)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('touchstart', onTouch, { passive: true })
    window.addEventListener('touchmove', onTouch, { passive: true })
    window.addEventListener('pointerleave', onLeave)
    window.addEventListener('touchend', onLeave)

    rafId = requestAnimationFrame(draw)

    return () => {
      cancelAnimationFrame(rafId)
      window.removeEventListener('resize', buildGrid)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('touchstart', onTouch)
      window.removeEventListener('touchmove', onTouch)
      window.removeEventListener('pointerleave', onLeave)
      window.removeEventListener('touchend', onLeave)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none"
    />
  )
}
