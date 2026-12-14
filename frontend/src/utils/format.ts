export const demoDate = '2026-12-14'

export function currentWorkDate(timeZone = 'Asia/Kolkata') {
  if (import.meta.env.DEV && import.meta.env.VITE_ENABLE_MOCKS === 'true') return demoDate
  const parts = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone,
  }).formatToParts(new Date())
  const fields = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  return fields.year + '-' + fields.month + '-' + fields.day
}

export function startOfWorkWeek(date: string) {
  return addDays(date, -((new Date(date + 'T00:00:00Z').getUTCDay() + 6) % 7))
}

export function addDays(date: string, offset: number) {
  const next = new Date(date + 'T00:00:00Z')
  next.setUTCDate(next.getUTCDate() + offset)
  return next.toISOString().slice(0, 10)
}

export function formatDate(
  date: string,
  options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' },
) {
  if (!date) return '—'
  return new Intl.DateTimeFormat('en-IN', { ...options, timeZone: 'UTC' }).format(
    new Date(date + 'T00:00:00Z'),
  )
}

export function formatPeriod(value: string) {
  return formatDate(value + '-01', { month: 'long', year: 'numeric' })
}

export function formatTime(value: string, timezone = 'Asia/Kolkata') {
  if (!value) return '—'
  if (!value.includes('T')) return value
  return new Intl.DateTimeFormat('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: timezone,
  }).format(new Date(value))
}

export function workingTime(checkIn: string, checkOut: string, breakMinutes: number) {
  if (!checkIn || !checkOut) return '—'
  const minutes = Math.max(
    0,
    Math.floor((Date.parse(checkOut) - Date.parse(checkIn)) / 60_000) - breakMinutes,
  )
  return Math.floor(minutes / 60) + 'h ' + (minutes % 60).toString().padStart(2, '0') + 'm'
}

export function money(paise: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
    minimumFractionDigits: paise % 100 ? 2 : 0,
  }).format(paise / 100)
}

export function uniqueId(prefix: string) {
  return prefix + '-' + globalThis.crypto.randomUUID().slice(0, 8)
}
export function localClock(value: string, timeZone: string) {
  return value
    ? new Intl.DateTimeFormat('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
        timeZone,
      }).format(new Date(value))
    : ''
}

export function localTimestamp(date: string, clock: string, timeZone: string) {
  if (!clock) return ''
  const desired = Date.parse(date + 'T' + clock + ':00Z')
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })
  let instant = desired
  for (let pass = 0; pass < 2; pass++) {
    const fields = Object.fromEntries(
      formatter.formatToParts(new Date(instant)).map((part) => [part.type, part.value]),
    )
    instant +=
      desired -
      Date.parse(
        fields.year +
          '-' +
          fields.month +
          '-' +
          fields.day +
          'T' +
          fields.hour +
          ':' +
          fields.minute +
          ':00Z',
      )
  }
  return new Date(instant).toISOString()
}
