import { format, addDays, parseISO } from 'date-fns';

export default function WeekTable({ days, weekStart }) {
  // Build a full 7-day grid so we show absent days too
  const grid = Array.from({ length: 7 }, (_, i) => {
    const date   = format(addDays(parseISO(weekStart), i), 'yyyy-MM-dd');
    const dayName = format(addDays(parseISO(weekStart), i), 'EEE');
    const record = days.find(d => d.date === date);
    return { date, dayName, record };
  });

  return (
    <div className="card" style={{ overflow:'hidden' }}>
      <table className="table">
        <thead>
          <tr>
            <th>Day</th>
            <th>Date</th>
            <th>Punch In</th>
            <th>Punch Out</th>
            <th>Regular</th>
            <th>OT</th>
            <th>Night Diff.</th>
            <th>Late</th>
            <th>Undertime</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {grid.map(({ date, dayName, record }) => (
            <tr key={date} style={isWeekend(date) ? { opacity: 0.45 } : {}}>
              <td style={{ fontWeight:500 }}>{dayName}</td>
              <td style={{ color:'var(--text-3)' }}>{format(parseISO(date), 'MMM d')}</td>
              <td>{record ? format(new Date(record.punchIn), 'h:mm a') : '—'}</td>
              <td>{record ? format(new Date(record.punchOut), 'h:mm a') : '—'}</td>
              <td>{record ? <strong>{record.regularHours}h</strong> : '—'}</td>
              <td>
                {record && record.otHours > 0
                  ? <span className="badge badge-ot">{record.otHours}h</span>
                  : '—'}
              </td>
              <td>
                {record && record.ndHours > 0
                  ? <span className="badge badge-night">{record.ndHours}h</span>
                  : '—'}
              </td>
              <td>
                {record && record.lateMinutes > 0
                  ? <span className="badge badge-warning">{record.lateMinutes}m</span>
                  : record ? <span style={{ color:'var(--success)' }}>On time</span> : '—'}
              </td>
              <td>
                {record && record.undertimeMinutes > 0
                  ? <span className="badge badge-danger">{record.undertimeMinutes}m</span>
                  : record ? '—' : '—'}
              </td>
              <td>
                {!record && !isWeekend(date)
                  ? <span className="badge badge-neutral">Absent</span>
                  : !record && isWeekend(date)
                  ? <span style={{ color:'var(--text-3)', fontSize:12 }}>Day off</span>
                  : <span className="badge badge-success">Present</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function isWeekend(dateStr) {
  const day = parseISO(dateStr).getDay();
  return day === 0 || day === 6;
}
