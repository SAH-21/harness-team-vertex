import { ReactNode, useRef } from 'react'

interface TiltCardProps {
  children: ReactNode
  className?: string
  spotlightColor?: string
  maxTilt?: number
}

export default function TiltCard({
  children,
  className = '',
  spotlightColor = 'rgba(99, 102, 241, 0.14)',
  maxTilt = 5,
}: TiltCardProps) {
  const ref = useRef<HTMLDivElement | null>(null)
  const spotRef = useRef<HTMLDivElement | null>(null)

  // Direct DOM writes (no React state) so mousemove does not re-render the subtree.
  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = ref.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const px = (e.clientX - rect.left) / rect.width
    const py = (e.clientY - rect.top) / rect.height
    const rotateY = (px - 0.5) * maxTilt * 2
    const rotateX = -(py - 0.5) * maxTilt * 2
    el.style.transform = `perspective(900px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) translateY(-2px)`
    el.style.transition = 'transform 120ms ease-out'
    if (spotRef.current) {
      spotRef.current.style.opacity = '1'
      spotRef.current.style.background = `radial-gradient(280px circle at ${px * 100}% ${py * 100}%, ${spotlightColor}, transparent 70%)`
    }
  }

  const handleMouseLeave = () => {
    const el = ref.current
    if (el) {
      el.style.transform = 'perspective(900px) rotateX(0deg) rotateY(0deg) translateY(0px)'
      el.style.transition = 'transform 380ms cubic-bezier(0.22, 1, 0.36, 1)'
    }
    if (spotRef.current) spotRef.current.style.opacity = '0'
  }

  return (
    <div
      ref={ref}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={`relative will-change-transform ${className}`}
    >
      {/* Subtle cursor spotlight (driven directly, not via render) */}
      <div
        ref={spotRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 transition-opacity duration-300"
      />
      <div className="relative z-10 h-full">{children}</div>
    </div>
  )
}