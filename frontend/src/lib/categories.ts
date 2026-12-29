import {
  Award, Briefcase, Bus, Clapperboard, Gift, GraduationCap, Package, ShoppingBag, Sparkles, Utensils, Wallet, type LucideIcon,
} from 'lucide-react'
import type { GoalColor } from './types'

/** `color` marks data in charts (checked for colour-blind safety). `soft` is the pastel used for tiles and 3D objects. */
export type Kind = { name: string; icon: LucideIcon; color: string; soft: string }

export const CATEGORIES: Kind[] = [
  { name: 'Food & Dining', icon: Utensils, color: '#D14D86', soft: '#F9BBD0' },
  { name: 'Transportation', icon: Bus, color: '#4DB896', soft: '#B5E6D3' },
  { name: 'Shopping', icon: ShoppingBag, color: '#7A55C7', soft: '#C9B6F2' },
  { name: 'Education', icon: GraduationCap, color: '#E89558', soft: '#FFCDA8' },
  { name: 'Entertainment', icon: Clapperboard, color: '#4C7FD0', soft: '#BCD2F7' },
  { name: 'Personal Care', icon: Sparkles, color: '#C7A130', soft: '#F6E3A1' },
  { name: 'Other Expenses', icon: Package, color: '#A3528F', soft: '#E9C0E0' },
]
export const SOURCES: Kind[] = [
  { name: 'Pocket Money', icon: Wallet, color: '#D14D86', soft: '#F9BBD0' },
  { name: 'Part-time Job', icon: Briefcase, color: '#4DB896', soft: '#B5E6D3' },
  { name: 'Scholarship', icon: Award, color: '#7A55C7', soft: '#C9B6F2' },
  { name: 'Other Income', icon: Gift, color: '#E89558', soft: '#FFCDA8' },
]
const all = new Map([...CATEGORIES, ...SOURCES].map((k) => [k.name, k]))
export const kindOf = (name: string): Kind => all.get(name) ?? CATEGORIES[6]

export const SERIES = { income: '#4DB896', expenses: '#C9447C', savings: '#9B7BE0' }

export const GOAL_COLORS: Record<GoalColor, { soft: string; deep: string }> = {
  pink: { soft: '#F9BBD0', deep: '#D14D86' },
  lavender: { soft: '#D6C8F8', deep: '#8A6BD6' },
  purple: { soft: '#B79BEB', deep: '#6F48C0' },
  peach: { soft: '#FFCDA8', deep: '#D97F3D' },
  mint: { soft: '#B5E6D3', deep: '#33987A' },
}
