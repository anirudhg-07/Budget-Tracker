import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import { MathUtils, type Group, type Mesh } from 'three'
import { CATEGORIES, GOAL_COLORS, SOURCES } from '../lib/categories'
import { weekday } from '../lib/format'
import { reducedMotion } from '../lib/motion'
import type { CategoryAmount, Day, Goal, Status } from '../lib/types'
import { Clay, Cloud, Coin, CoinJar, Piggy, Tower } from './objects'
import Stage from './Stage'

export type Pick = (key: string) => void

export function LoginScene({ sleepy }: { sleepy: boolean }) {
  return (
    <Stage label="A pink piggy bank on a floating island with coins around it" camera={[0, 2.9, 12]} lookAt={[0, 1.15, 0]}>
      <Float>
        <Island radius={2.3} />
        <Piggy position={[0, 0, 0.15]} scale={1.15} sleepy={sleepy} />
        <Tower position={[-1.5, 0, -0.75]} height={1.5} size={0.52} color="#C9B6F2" active={false} />
        <Tower position={[1.45, 0, -0.85]} height={2.1} size={0.52} color="#B5E6D3" active={false} />
        <Tower position={[0.75, 0, -1.45]} height={1.2} size={0.52} color="#FFCDA8" active={false} />
      </Float>
      <Coin position={[0, 3.3, 0]} spin={1.4} bob={0.16} radius={0.34} />
      <Coin position={[-2.15, 2.4, 0.2]} spin={-1} bob={0.2} phase={2} radius={0.26} />
      <Coin position={[2.4, 1.6, 0.9]} spin={1.2} bob={0.18} phase={4} radius={0.22} />
      <Cloud position={[-2, 3.6, -1.5]} scale={0.85} />
      <Cloud position={[2, 3.35, -1.6]} scale={0.7} phase={2} />
    </Stage>
  )
}

/** Each category is a tower on the island. The taller it stands, the more was spent on it this month. */
export function MoneyIsland({ categories, picked, onPick, worried }: { categories: CategoryAmount[]; picked: string | null; onPick: Pick; worried: boolean }) {
  const most = Math.max(...categories.map((c) => c.amount), 1)
  return (
    <Stage label="An island where each tower is a spending category. Taller towers mean more spending." camera={[0, 4.3, 10.4]} lookAt={[0, 0.75, 0]} fov={30}>
      <Float amount={0.05}>
        <Island radius={3.25} />
        <Piggy position={[0, 0, 1.05]} scale={0.92} sad={worried} />
        {categories.map(({ category, amount }, i) => {
          const angle = Math.PI * (1.09 - (i / (categories.length - 1)) * 1.18)
          return (
            <Tower
              key={category} size={0.66} color={CATEGORIES[i].soft} active={picked === category} onPick={() => onPick(category)}
              height={amount ? 0.22 + (amount / most) * 2.2 : 0.07} position={[Math.cos(angle) * 2.45, 0, 0.25 - Math.sin(angle) * 2.1]}
            />
          )
        })}
        <Coin position={[1.25, 0.24, 1.75]} radius={0.24} rotation={[-0.35, 0.5, 0]} />
        <Coin position={[-1.3, 0.24, 1.7]} radius={0.24} rotation={[-0.35, -0.6, 0]} />
      </Float>
      <Coin position={[0, 2.95, 1]} spin={1.3} bob={0.14} radius={0.26} />
      <Cloud position={[-3.6, 2.7, -1.6]} scale={0.8} />
      <Cloud position={[3.4, 3.1, -1.8]} scale={0.7} phase={3} />
    </Stage>
  )
}

/** The month as a calendar of blocks. Taller, deeper pink days cost more. */
export function DaySkyline({ days, picked, onPick }: { days: Day[]; picked: string | null; onPick: Pick }) {
  const most = Math.max(...days.map((d) => d.amount), 1)
  const first = days.length ? weekday(days[0].date) : 0
  const rows = Math.ceil((first + days.length) / 7)
  const shades = ['#F6ECFB', '#FBD3E0', '#F6A9C4', '#EB7DA6', '#D14D86']
  return (
    <Stage label="A calendar of blocks, one for each day. Taller blocks mean more spending." camera={[4.6, 5.6, 7]} lookAt={[0, 0.25, 0]} fov={30} turn={0.7}>
      <mesh position={[0, -0.16, 0]} receiveShadow><boxGeometry args={[5.5, 0.3, rows * 0.72 + 0.4]} /><Clay color="#FFF9F2" /></mesh>
      {days.map((day, i) => {
        const slot = first + i, share = day.amount / most
        return (
          <Tower
            key={i} size={0.6} active={picked === day.date} onPick={() => onPick(day.date)}
            color={shades[day.amount ? Math.min(1 + Math.floor(share * 3.999), 4) : 0]} height={day.amount ? 0.18 + share * 1.9 : 0.08}
            position={[((slot % 7) - 3) * 0.72, 0, (Math.floor(slot / 7) - (rows - 1) / 2) * 0.72]}
          />
        )
      })}
    </Stage>
  )
}

/** One stack of coins for each source of income. */
export function CoinStacks({ amounts, picked, onPick }: { amounts: Record<string, number>; picked: string | null; onPick: Pick }) {
  const most = Math.max(...Object.values(amounts), 1)
  return (
    <Stage label="Four stacks of coins, one for each income source. Taller stacks mean more income." camera={[0, 2.9, 9]} lookAt={[0, 0.95, 0]} fov={30}>
      <mesh position={[0, -0.14, 0]} receiveShadow><cylinderGeometry args={[3.2, 3.35, 0.26, 64]} /><Clay color="#FFF9F2" /></mesh>
      {SOURCES.map((source, i) => {
        const amount = amounts[source.name] ?? 0
        const coins = amount ? 1 + Math.round((amount / most) * 13) : 0
        return (
          <group key={source.name} position={[(i - 1.5) * 1.42, picked === source.name ? 0.1 : 0, i % 3 ? 0.35 : -0.2]} onPointerOver={(e) => { e.stopPropagation(); onPick(source.name) }} onClick={(e) => { e.stopPropagation(); onPick(source.name) }}>
            <mesh position={[0, 0.02, 0]} receiveShadow><cylinderGeometry args={[0.6, 0.6, 0.05, 40]} /><Clay color={source.soft} /></mesh>
            {Array.from({ length: coins }, (_, n) => <StackCoin key={n} n={n} color={n % 2 ? source.soft : '#FFFDFB'} />)}
          </group>
        )
      })}
    </Stage>
  )
}

function StackCoin({ n, color }: { n: number; color: string }) {
  const ref = useRef<Mesh>(null)
  const rest = 0.13 + n * 0.165
  useFrame((_, delta) => { ref.current!.position.y = reducedMotion() ? rest : MathUtils.damp(ref.current!.position.y, rest, 5 - n * 0.12, delta) })
  return <mesh ref={ref} position={[Math.sin(n * 2.3) * 0.035, 3.5 + n * 0.5, Math.cos(n * 1.7) * 0.035]} castShadow receiveShadow><cylinderGeometry args={[0.5, 0.5, 0.15, 40]} /><Clay color={color} gloss={0.8} /></mesh>
}

/** The pig floats on what is left of the budget. */
export function BudgetTank({ left, status }: { left: number; status: Status }) {
  return (
    <Stage label={`A tank that is ${Math.round(MathUtils.clamp(left, 0, 1) * 100)}% full, showing how much of the budget is left`} camera={[0, 2.7, 8.8]} lookAt={[0, 1.5, 0]} fov={30}>
      <mesh receiveShadow><cylinderGeometry args={[1.65, 1.75, 0.2, 64]} /><Clay color="#E4D8F9" /></mesh>
      <Water left={left} status={status} />
      <mesh position={[0, 1.5, 0]} renderOrder={2}><cylinderGeometry args={[1.44, 1.44, 2.8, 64, 1, true]} /><meshPhysicalMaterial color="#F7F0FF" transparent opacity={0.2} roughness={0.03} clearcoat={1} depthWrite={false} side={2} /></mesh>
      <mesh position={[0, 2.9, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[1.44, 0.06, 12, 64]} /><Clay color="#FFFFFF" gloss={1} /></mesh>
    </Stage>
  )
}

function Water({ left, status }: { left: number; status: Status }) {
  const water = useRef<Mesh>(null), pig = useRef<Group>(null)
  const color = { ok: '#9ADFC6', warning: '#FFC397', over: '#F59DBB' }[status]
  const height = 0.06 + MathUtils.clamp(left, 0, 1) * 2
  useFrame(({ clock }, delta) => {
    const level = reducedMotion() ? height : MathUtils.damp(water.current!.scale.y, height, 2.6, delta)
    const t = reducedMotion() ? 0 : clock.elapsedTime
    water.current!.scale.y = level
    water.current!.position.y = 0.1 + level / 2
    pig.current!.position.y = level - 0.04 + Math.sin(t * 1.5) * 0.035
    pig.current!.rotation.z = Math.sin(t * 1.1) * 0.06
  })
  return (
    <>
      <mesh ref={water} scale={[1, 0.06, 1]}><cylinderGeometry args={[1.36, 1.36, 1, 64]} /><meshPhysicalMaterial color={color} transparent opacity={0.82} roughness={0.12} clearcoat={1} /></mesh>
      <group ref={pig}><Piggy scale={0.62} sad={status === 'over'} /></group>
    </>
  )
}

/** Every goal is a jar that fills with coins as money is saved. */
export function GoalShelf({ goals, picked, onPick }: { goals: Goal[]; picked: string | null; onPick: Pick }) {
  const gap = 1.55, width = Math.max(goals.length * gap + 0.5, 3)
  return (
    <Stage label="Savings goals as glass jars. Each jar is filled to match the goal's progress." camera={[0, 2, 6.2 + goals.length * 1.1]} lookAt={[0, 0.8, 0]} fov={30} turn={0.45}>
      <mesh position={[0, -0.12, 0]} receiveShadow><boxGeometry args={[width, 0.2, 1.7]} /><Clay color="#FFF3E9" /></mesh>
      <mesh position={[0, -0.27, 0]}><boxGeometry args={[width - 0.3, 0.1, 1.4]} /><Clay color="#F3CDB4" /></mesh>
      {goals.map((goal, i) => (
        <CoinJar
          key={goal.id} position={[(i - (goals.length - 1) / 2) * gap, 0, 0]} fill={goal.percent / 100}
          color={GOAL_COLORS[goal.color].soft} active={picked === String(goal.id)} onPick={() => onPick(String(goal.id))}
        />
      ))}
    </Stage>
  )
}

export function PigPortrait() {
  return (
    <Stage label="A piggy bank" camera={[0, 1.7, 6.2]} lookAt={[0, 1, 0]} fov={28} turn={3}>
      <mesh position={[0, -0.1, 0]} receiveShadow><cylinderGeometry args={[1.35, 1.45, 0.2, 64]} /><Clay color="#E4D8F9" /></mesh>
      <Piggy />
    </Stage>
  )
}

function Island({ radius }: { radius: number }) {
  return (
    <group>
      <mesh position={[0, -0.16, 0]} receiveShadow><cylinderGeometry args={[radius, radius * 0.97, 0.32, 72]} /><Clay color="#C4ECDC" gloss={0.15} /></mesh>
      <mesh position={[0, -0.5, 0]}><cylinderGeometry args={[radius * 0.95, radius * 0.78, 0.4, 72]} /><Clay color="#FFE2CD" gloss={0.15} /></mesh>
      <mesh position={[0, -0.94, 0]}><cylinderGeometry args={[radius * 0.77, radius * 0.36, 0.52, 72]} /><Clay color="#E3D3F8" gloss={0.15} /></mesh>
    </group>
  )
}

function Float({ amount = 0.09, children }: { amount?: number; children: React.ReactNode }) {
  const ref = useRef<Group>(null)
  useFrame(({ clock }) => { if (!reducedMotion()) ref.current!.position.y = Math.sin(clock.elapsedTime * 0.9) * amount })
  return <group ref={ref}>{children}</group>
}
