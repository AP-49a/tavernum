import { useId } from 'react'
import { useReducedMotion } from 'framer-motion'
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, XAxis, YAxis,
} from 'recharts'
import { attendance } from '../data/demo'

export default function AttendanceChartGraphic({ compact = false, insight = false }: { compact?: boolean; insight?: boolean }) {
  const reduced = useReducedMotion()
  const id = useId()
  return <div className={'chart ' + (compact ? 'chart-compact' : '')} role="img" aria-label={insight ? 'Weekly attendance trend peaks on Thursday' : 'Weekly attendance, showing present employees and scheduled employees by day'}>
    <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height: 128 }}>
      {insight ? <AreaChart accessibilityLayer={false} data={attendance} margin={{ top: 5, left: 0, bottom: 0, right: 4 }}>
        <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#a1bd96" stopOpacity={0.5} /><stop offset="100%" stopColor="#a1bd96" stopOpacity={0.03} /></linearGradient></defs>
        <CartesianGrid vertical={false} stroke="#e5ebe1" strokeDasharray="3 3" />
        <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#5a6961', fontSize: 10 }} />
        <Area dataKey="present" type="monotone" stroke="#34725b" strokeWidth={2.5} fill={'url(#' + id + ')'} isAnimationActive={!reduced} />
      </AreaChart> : <BarChart accessibilityLayer={false} data={attendance} barGap={3} barCategoryGap="26%" margin={{ top: 1, right: 3, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="#e5ebe1" strokeDasharray="3 3" />
        <XAxis dataKey="day" axisLine={false} tickLine={false} tickMargin={6} tick={{ fill: '#5a6961', fontSize: 9 }} />
        {!compact && <YAxis width={26} axisLine={false} tickLine={false} tick={{ fill: '#5a6961', fontSize: 9 }} />}
        <Bar dataKey="scheduled" fill="#dce7d8" maxBarSize={26} radius={[3, 3, 0, 0]} isAnimationActive={!reduced} />
        <Bar dataKey="present" fill="#39765e" maxBarSize={26} radius={[3, 3, 0, 0]} isAnimationActive={!reduced} />
      </BarChart>}
    </ResponsiveContainer>
  </div>
}

