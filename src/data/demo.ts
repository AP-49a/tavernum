export const people = [
  { name: 'Aarav Mehta', role: 'Operations Lead', department: 'Operations', initials: 'AM', color: 'mint', time: '08:54 AM', status: 'On time' },
  { name: 'Priya Sharma', role: 'Store Manager', department: 'Retail', initials: 'PS', color: 'peach', time: '09:02 AM', status: 'On time' },
  { name: 'Nikhil Rao', role: 'Team Associate', department: 'Retail', initials: 'NR', color: 'lilac', time: '09:18 AM', status: 'Late' },
  { name: 'Isha Kapoor', role: 'People Coordinator', department: 'People', initials: 'IK', color: 'yellow', time: '—', status: 'On leave' },
  { name: 'Diya Patel', role: 'Finance Lead', department: 'Finance', initials: 'DP', color: 'mint', time: '08:58 AM', status: 'On time' },
]

export const attendance = [
  { day: 'Mon', present: 38, scheduled: 45 },
  { day: 'Tue', present: 42, scheduled: 48 },
  { day: 'Wed', present: 39, scheduled: 46 },
  { day: 'Thu', present: 45, scheduled: 48 },
  { day: 'Fri', present: 43, scheduled: 47 },
  { day: 'Sat', present: 32, scheduled: 40 },
  { day: 'Sun', present: 29, scheduled: 36 },
]

export const payroll = [
  ['Basic salary', '₹32,000'], ['Allowances', '₹12,500'], ['Deductions', '−₹2,500'], ['Net pay', '₹42,000'],
]

export const schedule = [
  { day: 'Mon', date: 10, shifts: ['Opening', 'Closing'] },
  { day: 'Tue', date: 11, shifts: ['Day shift', 'Closing'] },
  { day: 'Wed', date: 12, shifts: ['Opening'] },
  { day: 'Thu', date: 13, shifts: ['Day shift', 'Closing'] },
  { day: 'Fri', date: 14, shifts: ['Opening', 'Day shift'] },
]

export const metrics = [
  { label: 'Total employees', value: '48', detail: '+4 this month' },
  { label: 'Present today', value: '42', detail: '88% of the team' },
  { label: 'On leave', value: '3', detail: 'Approved today' },
  { label: 'Shifts today', value: '6', detail: '2 still upcoming' },
]
