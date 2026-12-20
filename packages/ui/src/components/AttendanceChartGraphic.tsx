import { useId } from 'react'
import {
  Area, AreaChart, CartesianGrid, ResponsiveContainer, XAxis,
} from 'recharts'
import { attendance } from '../data/demo'

export default function AttendanceChartGraphic({ compact = false, insight = false }: { compact?: boolean; insight?: boolean }) {
  const id = useId()
  const tick = { fill: 'var(--muted)', fontSize: 'var(--type-small)', fontWeight: 550 }
  if (!insight) return <div className={'chart preview-bars ' + (compact ? 'chart-compact' : '')} role="img" aria-label="Weekly attendance, showing present employees and scheduled employees by day">
    {!compact && <div className="preview-bars-axis" aria-hidden="true"><span>50</span><span>25</span><span>0</span></div>}
    <div className="preview-bars-days" aria-hidden="true">
      {attendance.map(({ day, scheduled, present }) => <div className="preview-bars-day" key={day}>
        <div className="preview-bars-pair"><i style={{ height: scheduled * 2 + '%' }} /><i style={{ height: present * 2 + '%' }} /></div>
        <span>{day}</span>
      </div>)}
    </div>
  </div>
  return <div className={'chart ' + (compact ? 'chart-compact' : '')} role="img" aria-label="Weekly attendance trend peaks on Thursday">
    <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height: 128 }}>
      <AreaChart accessibilityLayer={false} data={attendance} margin={{ top: 5, left: 0, bottom: 0, right: 4 }}>
        <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#a1bd96" stopOpacity={0.5} />
          <stop offset="18%" stopColor="#a1bd96" stopOpacity={0.47} />
          <stop offset="42%" stopColor="#a1bd96" stopOpacity={0.32} />
          <stop offset="65%" stopColor="#a1bd96" stopOpacity={0.13} />
          <stop offset="84%" stopColor="#a1bd96" stopOpacity={0.03} />
          <stop offset="100%" stopColor="#a1bd96" stopOpacity={0} />
        </linearGradient></defs>
        <CartesianGrid vertical={false} stroke="#e5ebe1" strokeDasharray="3 3" />
        <XAxis dataKey="day" axisLine={false} tickLine={false} tick={tick} />
        <Area dataKey="present" type="monotone" stroke="#34725b" strokeWidth={2.5} fill={'url(#' + id + ')'} isAnimationActive={false} />
      </AreaChart>
    </ResponsiveContainer>
  </div>
}

