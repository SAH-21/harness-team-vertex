import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'

function brainPoint(theta: number, phi: number, side: number): THREE.Vector3 {
  let x = Math.sin(phi) * Math.cos(theta)
  let y = Math.cos(phi)
  let z = Math.sin(phi) * Math.sin(theta)

  // Clean elongated cerebral side-profile
  x *= 2.15
  y *= 1.42
  z *= 1.15

  // Longitudinal fissure between left and right hemispheres
  const mid = Math.abs(z)
  if (y > 0.0 && mid < 0.26) {
    y -= (0.26 - mid) * 0.55
  }
  z += side * 0.24

  // Frontal lobe fullness (-X)
  if (x < -0.3 && y > -0.15) {
    y += 0.14 * Math.exp(-((x + 1.15) ** 2) * 1.1)
  }

  // Occipital taper (+X)
  if (x > 0.75) {
    y -= 0.16 * ((x - 0.75) / 1.45)
  }

  // Temporal lobe hanging gently on the lower middle
  if (x > -0.85 && x < 0.65 && y < 0.0 && y > -1.0) {
    const tf = Math.exp(-((x + 0.12) ** 2) * 1.7)
    y -= 0.36 * tf
    z *= 1 + 0.18 * tf
  }

  // Flatten lower frontal base
  if (x < -0.55 && y < -0.52) {
    y = -0.52 + (y + 0.52) * 0.3
  }

  // Subtle, clean cortical folds (smooth gyri, no spiky noise)
  const fold =
    Math.sin(x * 4.8 + z * 2.6) * Math.cos(y * 5.2 + x * 2.1) * 0.065 +
    Math.cos(z * 6.0 - x * 3.8) * 0.028
  const s = 1 + fold
  return new THREE.Vector3(x * s, y * s + 0.2, z * s)
}

export default function NeuralBrain3D({ className = '' }: { className?: string }) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [webglUnavailable, setWebglUnavailable] = useState(false)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const width = container.clientWidth || 720
    const height = container.clientHeight || 620

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100)
    camera.position.set(0, 0.05, 6.6)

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

    const brainGroup = new THREE.Group()
    scene.add(brainGroup)

    // Dark inner silhouette occluder so back-side triangles don't clutter the front view
    const occGeo = new THREE.SphereGeometry(1.0, 48, 36)
    const occPos = occGeo.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < occPos.count; i++) {
      const vx = occPos.getX(i)
      const vy = occPos.getY(i)
      const vz = occPos.getZ(i)
      const r = Math.hypot(vx, vy, vz) || 1
      const phi = Math.acos(THREE.MathUtils.clamp(vy / r, -1, 1))
      const theta = Math.atan2(vz, vx)
      const p = brainPoint(theta, phi, vz >= 0 ? 1 : -1).multiplyScalar(0.94)
      occPos.setXYZ(i, p.x, p.y, p.z)
    }
    occGeo.computeVertexNormals()
    const occMesh = new THREE.Mesh(
      occGeo,
      new THREE.MeshBasicMaterial({ color: 0x030306, transparent: true, opacity: 0.92 })
    )
    brainGroup.add(occMesh)

    // Color palette
    const gold = new THREE.Color('#facc15')
    const amber = new THREE.Color('#f59e0b')
    const violet = new THREE.Color('#a855f7')
    const cyan = new THREE.Color('#22d3ee')
    const emerald = new THREE.Color('#34d399')
    const white = new THREE.Color('#f8fafc')
    const regionPalette = [violet, cyan, emerald, violet, cyan, white]

    const trianglePositions: number[] = []
    const triangleColors: number[] = []

    const pushTriangle = (p: THREE.Vector3, normal: THREE.Vector3, size: number, color: THREE.Color) => {
      const n = normal.clone().normalize()
      const ref = Math.abs(n.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)
      const t1 = new THREE.Vector3().crossVectors(n, ref).normalize()
      const t2 = new THREE.Vector3().crossVectors(n, t1).normalize()

      const v1 = p.clone().addScaledVector(t1, size)
      const v2 = p.clone().addScaledVector(t1, -0.5 * size).addScaledVector(t2, 0.866 * size)
      const v3 = p.clone().addScaledVector(t1, -0.5 * size).addScaledVector(t2, -0.866 * size)

      trianglePositions.push(
        v1.x, v1.y, v1.z, v2.x, v2.y, v2.z,
        v2.x, v2.y, v2.z, v3.x, v3.y, v3.z,
        v3.x, v3.y, v3.z, v1.x, v1.y, v1.z
      )
      for (let k = 0; k < 6; k++) {
        triangleColors.push(color.r, color.g, color.b)
      }
    }

    // 1. Even Fibonacci-lattice cerebral cortex (zero messy clumping!)
    const goldenAngle = Math.PI * (3 - Math.sqrt(5))
    const N = 2200
    for (let i = 0; i < N; i++) {
      const yNorm = 1 - (i / (N - 1)) * 2
      const phi = Math.acos(THREE.MathUtils.clamp(yNorm, -1, 1))
      const theta = goldenAngle * i
      const side = Math.sin(theta) >= 0 ? 1 : -1

      const p = brainPoint(theta, phi, side)
      const n = new THREE.Vector3(p.x, p.y - 0.2, p.z)

      // Smooth color banding by cortical region + bright gold silhouette rim
      const edgeDist = Math.hypot(p.x * 0.82, p.y - 0.2)
      const isRim = edgeDist > 1.56 || p.y > 1.32 || (p.y < -0.5 && p.x < 0.4)
      const band = Math.abs(Math.floor((p.x + p.y * 0.6) * 2.2)) % regionPalette.length
      const color = isRim ? (i % 3 === 0 ? amber : gold) : regionPalette[band]
      const size = isRim ? 0.042 : 0.048

      pushTriangle(p, n, size, color)
    }

    // 2. Cleanly banded Cerebellum (tucked lower back)
    const cRows = 14
    for (let r = 0; r < cRows; r++) {
      const phi = (r / (cRows - 1)) * Math.PI
      const cols = Math.max(8, Math.round(Math.sin(phi) * 34))
      for (let c = 0; c < cols; c++) {
        const theta = (c / cols) * Math.PI * 2
        const x = Math.sin(phi) * Math.cos(theta) * 0.72 + 1.15
        const y = Math.cos(phi) * 0.46 - 0.84
        const z = Math.sin(phi) * Math.sin(theta) * 0.84
        const p = new THREE.Vector3(x, y, z)
        const n = new THREE.Vector3(x - 1.15, y + 0.84, z)
        pushTriangle(p, n, 0.032, r % 2 === 0 ? gold : white)
      }
    }

    // 3. Cleanly ringed Brainstem
    const sRows = 14
    for (let r = 0; r < sRows; r++) {
      const t = r / (sRows - 1)
      const radius = 0.3 - t * 0.13
      const cx = 0.28 + t * 0.18
      const cy = -0.82 - t * 1.25
      const cols = 16
      for (let c = 0; c < cols; c++) {
        const a = (c / cols) * Math.PI * 2
        const p = new THREE.Vector3(cx + Math.cos(a) * radius, cy, Math.sin(a) * radius)
        const n = new THREE.Vector3(Math.cos(a), 0, Math.sin(a))
        pushTriangle(p, n, 0.028, r % 3 === 0 ? gold : white)
      }
    }

    const triGeo = new THREE.BufferGeometry()
    triGeo.setAttribute('position', new THREE.Float32BufferAttribute(trianglePositions, 3))
    triGeo.setAttribute('color', new THREE.Float32BufferAttribute(triangleColors, 3))

    const triMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
    })

    const brainLines = new THREE.LineSegments(triGeo, triMat)
    brainGroup.add(brainLines)

    // Gentle side-profile start + smooth cursor parallax
    let targetRotX = 0.04
    let targetRotY = -0.14
    const onPointerMove = (e: MouseEvent) => {
      const nx = (e.clientX / window.innerWidth) * 2 - 1
      const ny = (e.clientY / window.innerHeight) * 2 - 1
      targetRotY = -0.14 + nx * 0.42
      targetRotX = 0.04 + ny * 0.2
    }
    window.addEventListener('mousemove', onPointerMove)

    const onResize = () => {
      const w = container.clientWidth || 720
      const h = container.clientHeight || 620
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
    const animate = () => {
      rafId = requestAnimationFrame(animate)
      if (document.hidden) return
      brainGroup.rotation.y += (targetRotY - brainGroup.rotation.y) * 0.05
      brainGroup.rotation.x += (targetRotX - brainGroup.rotation.x) * 0.05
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
  }, [])

  if (webglUnavailable) {
    return (
      <div
        role="img"
        aria-label="HARNESS neural brain visualization (static fallback — WebGL unavailable)"
        className={`flex items-center justify-center ${className}`}
      >
        <div className="relative h-64 w-64 rounded-full bg-[radial-gradient(circle_at_35%_30%,rgba(250,204,21,0.55),rgba(168,85,247,0.35)_45%,rgba(3,3,5,0)_72%)]">
          <div className="absolute inset-8 rounded-full border border-amber-300/40" />
          <div className="absolute inset-16 rounded-full border border-violet-400/40" />
        </div>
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
