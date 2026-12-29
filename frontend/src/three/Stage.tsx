import { Environment, Lightformer } from '@react-three/drei'
import { Canvas, useFrame } from '@react-three/fiber'
import { Component, useEffect, useRef, useState, type ReactNode } from 'react'
import { MathUtils, type Group } from 'three'
import { PigArt } from '../components/PigArt'
import { reducedMotion } from '../lib/motion'

type Props = {
  /** Describes the scene to screen readers. The same facts always appear as text on the page too. */
  label: string
  camera: [number, number, number]
  lookAt?: [number, number, number]
  fov?: number
  /** How far the scene turns when dragged, in radians. */
  turn?: number
  children: ReactNode
}

/** A lit 3D canvas that leans towards the pointer, turns when dragged and sleeps when off screen. */
export default function Stage({ label, camera, lookAt = [0, 0, 0], fov = 32, turn = 0.9, children }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const drag = useRef({ from: null as number | null, turn: 0, x: 0, y: 0 })
  const [visible, setVisible] = useState(true)

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting))
    observer.observe(box.current!)
    return () => observer.disconnect()
  }, [])

  return (
    <div
      ref={box} className="stage" role="img" aria-label={label}
      onPointerDown={(e) => { drag.current.from = e.clientX }}
      onPointerMove={(e) => {
        const area = e.currentTarget.getBoundingClientRect()
        const d = drag.current
        if (d.from !== null && e.buttons) {
          d.turn = MathUtils.clamp(d.turn + (e.clientX - d.from) * 0.008, -turn, turn)
          d.from = e.clientX
        }
        if (e.pointerType === 'mouse') {
          d.x = ((e.clientX - area.left) / area.width) * 2 - 1
          d.y = ((e.clientY - area.top) / area.height) * 2 - 1
        }
      }}
      onPointerUp={() => { drag.current.from = null }}
      onPointerLeave={() => { Object.assign(drag.current, { from: null, x: 0, y: 0 }) }}
    >
      <SceneBoundary>
        <Canvas
          shadows flat dpr={[1, 1.75]} frameloop={visible ? 'always' : 'never'}
          camera={{ position: camera, fov }} onCreated={(s) => s.camera.lookAt(...lookAt)}
          gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
        >
          <hemisphereLight args={['#ffffff', '#e3d3f8', 1.25]} />
          <directionalLight
            position={[4, 8, 5]} intensity={1.75} color="#fff6ee" castShadow shadow-mapSize={[1024, 1024]}
            shadow-camera-left={-6} shadow-camera-right={6} shadow-camera-top={6} shadow-camera-bottom={-6}
            shadow-bias={-0.0004} shadow-normalBias={0.04} shadow-radius={6}
          />
          <Environment frames={1} resolution={128}>
            <Lightformer intensity={1.1} color="#ffe3ee" position={[-5, 4, 4]} scale={[6, 6, 1]} />
            <Lightformer intensity={1.3} color="#ffffff" position={[4, 6, 2]} scale={[5, 5, 1]} />
            <Lightformer intensity={0.6} color="#cfeee2" position={[0, -3, 5]} scale={[8, 3, 1]} />
          </Environment>
          <Rig drag={drag}>{children}</Rig>
        </Canvas>
      </SceneBoundary>
    </div>
  )
}

function Rig({ drag, children }: { drag: { current: { turn: number; x: number; y: number } }; children: ReactNode }) {
  const group = useRef<Group>(null)
  useFrame((_, delta) => {
    const { turn, x, y } = drag.current
    const lean = reducedMotion() ? 0 : 1
    group.current!.rotation.y = MathUtils.damp(group.current!.rotation.y, turn + x * 0.16 * lean, 4, delta)
    group.current!.rotation.x = MathUtils.damp(group.current!.rotation.x, y * 0.05 * lean, 4, delta)
  })
  return <group ref={group}>{children}</group>
}

/** If a device can't draw 3D, show a picture instead of breaking the page. */
class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() { return this.state.failed ? <div className="stage-fallback"><PigArt /></div> : this.props.children }
}
