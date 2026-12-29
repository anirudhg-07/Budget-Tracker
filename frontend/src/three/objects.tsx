/** Shared 3D models, all built from simple shapes so there is nothing to download. */
import { RoundedBox } from '@react-three/drei'
import { useFrame, type ThreeElements } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { MathUtils, Object3D, type Group, type InstancedMesh, type Mesh } from 'three'
import { reducedMotion } from '../lib/motion'

type GroupProps = ThreeElements['group']

export function Clay({ color, gloss = 0.35 }: { color: string; gloss?: number }) {
  return <meshPhysicalMaterial color={color} roughness={0.55} clearcoat={gloss} clearcoatRoughness={0.35} />
}

/** `sleepy` closes its eyes, for example while a password is being typed. */
export function Piggy({ sleepy = false, sad = false, ...props }: GroupProps & { sleepy?: boolean; sad?: boolean }) {
  const body = useRef<Group>(null), eyes = useRef<Group>(null)
  useFrame(({ clock, pointer }, delta) => {
    const t = clock.elapsedTime, still = reducedMotion()
    const breath = still ? 0 : Math.sin(t * 2) * 0.012
    body.current!.scale.set(1 + breath, 1 - breath, 1 + breath)
    body.current!.rotation.y = MathUtils.damp(body.current!.rotation.y, still || sleepy ? 0 : pointer.x * 0.35, 4, delta)
    body.current!.rotation.x = MathUtils.damp(body.current!.rotation.x, sleepy ? 0.16 : still ? 0 : -pointer.y * 0.12, 4, delta)
    const blink = !still && t % 4 > 3.86
    eyes.current!.scale.y = MathUtils.damp(eyes.current!.scale.y, sleepy || blink ? 0.12 : 1, 22, delta)
  })
  return (
    <group {...props}>
      {[[-0.48, 0.42], [0.48, 0.42], [-0.48, -0.42], [0.48, -0.42]].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.2, z]} castShadow><capsuleGeometry args={[0.17, 0.16, 6, 16]} /><Clay color="#EE9DBB" /></mesh>
      ))}
      <group ref={body} position={[0, 1, 0]}>
        <mesh scale={[1.02, 0.9, 1.08]} castShadow receiveShadow><sphereGeometry args={[0.92, 48, 40]} /><Clay color="#F9B9CF" gloss={0.7} /></mesh>
        <mesh position={[0, 0.808, -0.05]}><boxGeometry args={[0.4, 0.05, 0.08]} /><meshStandardMaterial color="#A9517C" /></mesh>
        <mesh position={[0, -0.05, 0.98]} rotation={[Math.PI / 2, 0, 0]} scale={[1.25, 1, 1]} castShadow>
          <cylinderGeometry args={[0.25, 0.28, 0.2, 32]} /><Clay color="#F08FB2" />
        </mesh>
        {[-0.11, 0.11].map((x) => <mesh key={x} position={[x, -0.05, 1.08]} scale={[1, 1.35, 0.5]}><sphereGeometry args={[0.045, 12, 12]} /><meshStandardMaterial color="#9C4672" /></mesh>)}
        <group ref={eyes} position={[0, 0.2, 0]}>
          {[-0.36, 0.36].map((x) => (
            <group key={x} position={[x, 0, 0.87]}>
              <mesh><sphereGeometry args={[0.085, 20, 20]} /><meshPhysicalMaterial color="#3B2A52" roughness={0.15} clearcoat={1} /></mesh>
              <mesh position={[0.025, 0.035, 0.066]}><sphereGeometry args={[0.024, 10, 10]} /><meshBasicMaterial color="#fff" /></mesh>
            </group>
          ))}
        </group>
        <mesh position={[0, -0.33, 0.93]} rotation={[0.35, 0, sad ? 0 : Math.PI]}><torusGeometry args={[0.1, 0.02, 10, 20, Math.PI]} /><meshStandardMaterial color="#9C4672" /></mesh>
        {[-0.58, 0.58].map((x) => <mesh key={x} position={[x, -0.03, 0.78]} rotation={[0, x, 0]} scale={[1, 0.7, 0.25]}><sphereGeometry args={[0.13, 16, 16]} /><meshStandardMaterial color="#F48FB1" transparent opacity={0.7} /></mesh>)}
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * 0.5, 0.75, 0.32]} rotation={[0.35, 0, side * -0.4]} scale={[1, 1, 0.5]} castShadow><coneGeometry args={[0.23, 0.42, 24]} /><Clay color="#EE8FB3" /></mesh>
        ))}
        <mesh position={[0, 0.12, -1]} rotation={[0, Math.PI / 2, 0.4]}><torusGeometry args={[0.13, 0.045, 10, 24, 5]} /><Clay color="#EE8FB3" /></mesh>
      </group>
    </group>
  )
}

export function Coin({ spin = 0, bob = 0, phase = 0, radius = 0.3, ...props }: GroupProps & { spin?: number; bob?: number; phase?: number; radius?: number }) {
  const ref = useRef<Group>(null)
  useFrame(({ clock }) => {
    if (reducedMotion() || (!spin && !bob)) return
    const t = clock.elapsedTime + phase
    ref.current!.rotation.y = t * spin
    ref.current!.position.y = Math.sin(t * 1.4) * bob
  })
  return (
    <group {...props}>
      <group ref={ref}>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[radius, radius, radius * 0.24, 36]} /><Clay color="#FFD3A6" gloss={0.9} /></mesh>
        <mesh><torusGeometry args={[radius * 0.86, radius * 0.13, 12, 40]} /><Clay color="#F8B988" gloss={0.9} /></mesh>
        {[1, -1].map((side) => <mesh key={side} position={[0, 0, side * radius * 0.13]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[radius * 0.36, radius * 0.36, 0.02, 24]} /><Clay color="#F8B988" /></mesh>)}
      </group>
    </group>
  )
}

export function Cloud({ drift = 0.25, phase = 0, ...props }: GroupProps & { drift?: number; phase?: number }) {
  const ref = useRef<Group>(null)
  useFrame(({ clock }) => { if (!reducedMotion()) ref.current!.position.x = Math.sin(clock.elapsedTime * 0.35 + phase) * drift })
  return (
    <group {...props}>
      <group ref={ref}>
        {[[0, 0, 0, 0.42], [0.42, -0.06, 0, 0.32], [-0.42, -0.08, 0.04, 0.3], [0.16, 0.2, -0.05, 0.3], [0.74, -0.14, 0, 0.19]].map(([x, y, z, r], i) => (
          <mesh key={i} position={[x, y, z]}><sphereGeometry args={[r, 24, 20]} /><meshStandardMaterial color="#FFF9FC" roughness={1} /></mesh>
        ))}
      </group>
    </group>
  )
}

/** A block whose height eases to its value, standing on y = 0. */
export function Tower({ height, color, active, size = 0.5, position, onPick }: {
  height: number; color: string; active: boolean; size?: number; position: [number, number, number]; onPick?: () => void
}) {
  const ref = useRef<Mesh>(null)
  useFrame((_, delta) => {
    const mesh = ref.current!
    const next = reducedMotion() ? height : MathUtils.damp(mesh.scale.y, height, 4.5, delta)
    const lift = MathUtils.damp(mesh.userData.lift ?? 0, active ? 0.12 : 0, 10, delta)
    mesh.userData.lift = lift
    mesh.scale.y = next
    mesh.position.y = next / 2 + lift
  })
  return (
    <group position={position}>
      <RoundedBox
        ref={ref} args={[size, 1, size]} radius={size * 0.16} smoothness={3} scale={[1, 0.02, 1]} castShadow receiveShadow
        onPointerOver={(e) => { e.stopPropagation(); onPick?.() }} onClick={(e) => { e.stopPropagation(); onPick?.() }}
      >
        <meshPhysicalMaterial color={color} roughness={0.5} clearcoat={0.5} clearcoatRoughness={0.3} emissive={color} emissiveIntensity={active ? 0.35 : 0} />
      </RoundedBox>
    </group>
  )
}

/** A glass jar holding `fill` (0 to 1) worth of coins. */
const JAR_COINS = 84
export function CoinJar({ fill, color, active = false, onPick, ...props }: GroupProps & { fill: number; color: string; active?: boolean; onPick?: () => void }) {
  const coins = useRef<InstancedMesh>(null), jar = useRef<Group>(null)
  const count = fill > 0 ? Math.max(1, Math.round(fill * JAR_COINS)) : 0
  const spots = useMemo(() => {
    // Six coins to a layer, each layer turned a little. Looks poured in, but fills evenly.
    return Array.from({ length: JAR_COINS }, (_, i) => {
      const layer = Math.floor(i / 6), angle = (i % 6) * (Math.PI / 3) + layer * 0.7
      const r = i % 6 === 5 ? 0.06 : 0.3 + ((i * 37) % 10) * 0.007
      return { x: Math.cos(angle) * r, z: Math.sin(angle) * r, y: 0.1 + layer * 0.098, tilt: (((i * 53) % 10) - 5) * 0.04 }
    })
  }, [])
  useLayoutEffect(() => {
    const dummy = new Object3D()
    spots.forEach((s, i) => {
      dummy.position.set(s.x, s.y, s.z)
      dummy.rotation.set(s.tilt, i, s.tilt)
      dummy.updateMatrix()
      coins.current!.setMatrixAt(i, dummy.matrix)
    })
    coins.current!.count = count
    coins.current!.instanceMatrix.needsUpdate = true
  }, [spots, count])
  useFrame((_, delta) => { jar.current!.position.y = MathUtils.damp(jar.current!.position.y, active ? 0.16 : 0, 8, delta) })
  return (
    <group {...props}>
      <group ref={jar} onPointerOver={(e) => { e.stopPropagation(); onPick?.() }} onClick={(e) => { e.stopPropagation(); onPick?.() }}>
        <instancedMesh ref={coins} args={[undefined, undefined, JAR_COINS]} castShadow frustumCulled={false}>
          <cylinderGeometry args={[0.2, 0.2, 0.07, 24]} /><Clay color={color} gloss={0.9} />
        </instancedMesh>
        <mesh position={[0, 0.76, 0]}><cylinderGeometry args={[0.6, 0.56, 1.5, 40, 1, true]} /><meshPhysicalMaterial color="#F4ECFF" transparent opacity={0.26} roughness={0.05} clearcoat={1} depthWrite={false} side={2} /></mesh>
        <mesh position={[0, 0.02, 0]} receiveShadow><cylinderGeometry args={[0.56, 0.54, 0.05, 40]} /><Clay color="#EDE3FB" /></mesh>
        <mesh position={[0, 1.52, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.6, 0.045, 12, 48]} /><Clay color="#FFFFFF" gloss={1} /></mesh>
        <mesh position={[0, 1.66, 0]} castShadow><cylinderGeometry args={[0.56, 0.6, 0.18, 40]} /><Clay color={color} gloss={0.8} /></mesh>
        <mesh position={[0, 1.76, 0]}><boxGeometry args={[0.34, 0.02, 0.08]} /><meshStandardMaterial color="#6B5A82" /></mesh>
      </group>
    </group>
  )
}
