import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'

interface Harness3DCoreProps {
  agentCount?: number
  className?: string
}

export default function Harness3DCore({ agentCount = 4, className = '' }: Harness3DCoreProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [webglUnavailable, setWebglUnavailable] = useState(false)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const width = container.clientWidth || 360
    const height = container.clientHeight || 220

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100)
    camera.position.z = 5.4

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' })
    } catch {
      setWebglUnavailable(true)
      return
    }
    renderer.setSize(width, height)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    container.appendChild(renderer.domElement)
    const reduceMotion =
      typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const group = new THREE.Group()
    scene.add(group)

    // Central wireframe icosahedron (HARNESS core)
    const coreGeo = new THREE.IcosahedronGeometry(1.18, 1)
    const coreWire = new THREE.LineSegments(
      new THREE.WireframeGeometry(coreGeo),
      new THREE.LineBasicMaterial({
        color: 0x818cf8,
        transparent: true,
        opacity: 0.42,
      })
    )
    group.add(coreWire)

    // Subtle inner glowing sphere
    const innerGeo = new THREE.SphereGeometry(0.62, 24, 24)
    const innerMat = new THREE.MeshBasicMaterial({
      color: 0x6366f1,
      transparent: true,
      opacity: 0.18,
    })
    const innerSphere = new THREE.Mesh(innerGeo, innerMat)
    group.add(innerSphere)

    // Orbit rings
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.2,
      side: THREE.DoubleSide,
    })
    const ring1 = new THREE.Mesh(new THREE.RingGeometry(1.85, 1.88, 64), ringMat)
    ring1.rotation.x = Math.PI / 2.35
    group.add(ring1)

    const ring2 = new THREE.Mesh(
      new THREE.RingGeometry(2.15, 2.17, 64),
      new THREE.MeshBasicMaterial({
        color: 0x818cf8,
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
      })
    )
    ring2.rotation.x = Math.PI / 1.75
    ring2.rotation.y = Math.PI / 5
    group.add(ring2)

    // Orbiting agent nodes + connecting lines
    const nodeCount = Math.max(4, Math.min(8, agentCount + 1)) // +1 for Olostep live node
    const nodeColors = [0x34d399, 0x818cf8, 0x38bdf8, 0xc084fc, 0xfbbf24, 0xf472b6, 0x34d399, 0x818cf8]
    const nodes: { mesh: THREE.Mesh; angle: number; radius: number; speed: number; tilt: number; line: THREE.Line }[] = []

    const origin = new THREE.Vector3(0, 0, 0)
    for (let i = 0; i < nodeCount; i++) {
      const isOlostep = i === 0
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(isOlostep ? 0.13 : 0.085, 16, 16),
        new THREE.MeshBasicMaterial({ color: nodeColors[i % nodeColors.length] })
      )
      const angle = (i / nodeCount) * Math.PI * 2
      const radius = isOlostep ? 2.16 : 1.86
      const speed = isOlostep ? 0.008 : 0.005 + (i % 3) * 0.002
      const tilt = isOlostep ? 0.35 : (i % 2 === 0 ? 0.45 : -0.35)

      const lineGeo = new THREE.BufferGeometry().setFromPoints([origin, new THREE.Vector3()])
      const lineMat = new THREE.LineBasicMaterial({
        color: nodeColors[i % nodeColors.length],
        transparent: true,
        opacity: isOlostep ? 0.45 : 0.22,
      })
      const line = new THREE.Line(lineGeo, lineMat)

      group.add(mesh)
      group.add(line)
      nodes.push({ mesh, angle, radius, speed, tilt, line })
    }

    // Mouse parallax interaction
    let targetRotX = 0.15
    let targetRotY = 0
    const onPointerMove = (e: MouseEvent) => {
      const rect = container.getBoundingClientRect()
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1
      targetRotY = nx * 0.55
      targetRotX = -ny * 0.35
    }
    window.addEventListener('mousemove', onPointerMove)

    const onResize = () => {
      const w = container.clientWidth || 360
      const h = container.clientHeight || 220
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h)
    }
    window.addEventListener('resize', onResize)

    const onContextLost = (event: Event) => {
      event.preventDefault()
      setWebglUnavailable(true)
    }
    renderer.domElement.addEventListener('webglcontextlost', onContextLost)

    let rafId = 0
    let lastFrame = 0
    const animate = (now = 0) => {
      rafId = requestAnimationFrame(animate)
      if (document.hidden) return
      // Cap at ~30fps to reduce GPU/battery usage on the decorative background.
      if (now - lastFrame < 32) return
      lastFrame = now
      coreWire.rotation.y += 0.0035
      coreWire.rotation.x += 0.0018
      ring1.rotation.z += 0.002
      ring2.rotation.z -= 0.0015

      // Smoothly ease group rotation toward mouse
      group.rotation.y += (targetRotY - group.rotation.y) * 0.04
      group.rotation.x += (targetRotX - group.rotation.x) * 0.04

      for (const n of nodes) {
        n.angle += n.speed
        const x = Math.cos(n.angle) * n.radius
        const z = Math.sin(n.angle) * n.radius
        const y = Math.sin(n.angle * 1.5) * n.tilt
        n.mesh.position.set(x, y, z)
        const positions = n.line.geometry.attributes.position as THREE.BufferAttribute
        positions.setXYZ(1, x, y, z)
        positions.needsUpdate = true
      }

      renderer.render(scene, camera)
    }
    if (reduceMotion) {
      renderer.render(scene, camera)
    } else {
      animate()
    }

    return () => {
      cancelAnimationFrame(rafId)
      window.removeEventListener('mousemove', onPointerMove)
      window.removeEventListener('resize', onResize)
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost)
      renderer.dispose()
      renderer.forceContextLoss()
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement)
      }
    }
  }, [agentCount])

  if (webglUnavailable) {
    return (
      <div
        aria-hidden="true"
        className={`pointer-events-none select-none ${className}`}
      >
        <div className="absolute inset-8 rounded-full border border-indigo-400/30" />
        <div className="absolute inset-16 rounded-full border border-emerald-400/20" />
      </div>
    )
  }

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
    />
  )
}
