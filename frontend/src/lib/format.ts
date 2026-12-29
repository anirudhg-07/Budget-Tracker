export const CURRENCIES: Record<string, string> = {
  INR: '₹ Indian rupee', USD: '$ US dollar', EUR: '€ Euro', GBP: '£ British pound',
  AED: 'AED UAE dirham', SGD: 'S$ Singapore dollar', AUD: 'A$ Australian dollar', CAD: 'C$ Canadian dollar',
}

const locale = (currency: string) => (currency === 'INR' ? 'en-IN' : 'en')

export function money(value: number, currency: string): string {
  return new Intl.NumberFormat(locale(currency), {
    style: 'currency', currency, minimumFractionDigits: Number.isInteger(value) ? 0 : 2, maximumFractionDigits: 2,
  }).format(value)
}

/** ₹1.2L, $3.4K. For chart axes and tight spots. */
export function shortMoney(value: number, currency: string): string {
  return new Intl.NumberFormat(locale(currency), { style: 'currency', currency, notation: 'compact', maximumSignificantDigits: 3 }).format(value)
}

const pad = (n: number) => String(n).padStart(2, '0')
export const isoDate = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const thisMonth = () => isoDate().slice(0, 7)

export function shiftMonth(month: string, by: number): string {
  const [year, m] = month.split('-').map(Number)
  return isoDate(new Date(year, m - 1 + by, 1)).slice(0, 7)
}

/** Dates are parsed as local days, so they never slip to the day before. */
const parse = (iso: string) => new Date(`${iso.length === 7 ? `${iso}-01` : iso}T00:00:00`)
export const monthName = (month: string) => parse(month).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
export const shortMonth = (month: string) => parse(month).toLocaleDateString('en-GB', { month: 'short' })
export const dayName = (iso: string) => parse(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
export const weekday = (iso: string) => parse(iso).getDay()

export function relativeDay(iso: string): string {
  const days = Math.round((parse(isoDate()).getTime() - parse(iso).getTime()) / 86400000)
  return days === 0 ? 'Today' : days === 1 ? 'Yesterday' : dayName(iso)
}

export function lastDay(month: string): string {
  const [year, m] = month.split('-').map(Number)
  return isoDate(new Date(year, m, 0))
}
