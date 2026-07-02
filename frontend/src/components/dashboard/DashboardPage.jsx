import { useState, useEffect, useCallback } from 'react';
import { format, startOfWeek, subWeeks } from 'date-fns';
import { useAuth } from '../../contexts/AuthContext';
import { apiPost, apiGet } from '../../utils/api';
import MetricCard from './MetricCard';
import WeekTable  from './WeekTable';

export default function DashboardPage() {
  const { user, profile } = useAuth();

  const [todayPunches, setTodayPunches] = useState([]);
  const [todaySummary, setTodaySummary] = useState(null);
  const [weekData, setWeekData]         = useState(null);
  const [punchLoading, setPunchLoading] = useState(false);
  const [punchError, setPunchError]     = useState('');
  const [loading, setLoading]           = useState(true);

  const today     = format(new Date(), 'yyyy-MM-dd');
  const weekStart = format(startOfWeek(new Date(), { weekStartsOn: 1 }), 'yyyy-MM-dd');

  const loadData = useCallback(async () => {
    if (!user) return;
    try {
      const [punches, week] = await Promise.all([
        apiGet(`/api/attendance/today`, user),
        apiGet(`/api/summary/week?weekStart=${weekStart}`, user),
      ]);
      setTodayPunches(punches);
      setWeekData(week);
      const todaySumDoc = week.days.find(d => d.date === today);
      setTodaySummary(todaySumDoc || null);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [user, today, weekStart]);

  useEffect(() => { loadData(); }, [loadData]);

  const hasPunchedIn  = todayPunches.some(p => p.type === 'in');
  const hasPunchedOut = todayPunches.some(p => p.type === 'out');

  async function handlePunch(type) {
    setPunchError('');
    setPunchLoading(true);
    try {
      await apiPost('/api/attendance/punch', { type }, user);
      await loadData();
    } catch (err) {
      // Humanise server error for duplicate punch
      const msg = err.message.includes('Already punched')
        ? `You've already punched ${type} today. Contact admin to correct.`
        : err.message;
      setPunchError(msg);
    } finally {
      setPunchLoading(false);
    }
  }

  const now         = new Date();
  const timeDisplay = format(now, 'h:mm a');
  const dateDisplay = format(now, 'EEEE, MMMM d, yyyy');

  const punchIn  = todayPunches.find(p => p.type === 'in');
  const punchOut = todayPunches.find(p => p.type === 'out');

  return (
    <div>
      {/* Header */}
      <div style={styles.header}>
        <div>
          <h1 style={styles.greeting}>
            Good {getGreeting()}, {profile?.name?.split(' ')[0]} 👋
          </h1>
          <p style={styles.date}>{dateDisplay}</p>
        </div>
        <div style={styles.schedule}>
          <span style={styles.scheduleLabel}>Shift</span>
          <span style={styles.scheduleTime}>
            {profile?.schedule?.start} – {profile?.schedule?.end}
          </span>
        </div>
      </div>

      {/* Punch Clock Card */}
      <div className="card" style={styles.clockCard}>
        <div style={styles.clockLeft}>
          <div style={styles.clockTime}>{timeDisplay}</div>
          <div style={styles.clockStatus}>
            {!hasPunchedIn && !hasPunchedOut && (
              <span className="badge badge-neutral">Not clocked in</span>
            )}
            {hasPunchedIn && !hasPunchedOut && (
              <span className="badge badge-success">● Currently working</span>
            )}
            {hasPunchedIn && hasPunchedOut && (
              <span className="badge badge-neutral">Shift complete</span>
            )}
          </div>

          <div style={styles.punchLog}>
            {punchIn && (
              <div style={styles.punchRow}>
                <span style={{ color:'var(--success)' }}>▶ Clocked in</span>
                <span style={{ color:'var(--text-3)', fontSize:12 }}>
                  {format(new Date(punchIn.timestamp), 'h:mm:ss a')}
                </span>
              </div>
            )}
            {punchOut && (
              <div style={styles.punchRow}>
                <span style={{ color:'var(--text-2)' }}>⏹ Clocked out</span>
                <span style={{ color:'var(--text-3)', fontSize:12 }}>
                  {format(new Date(punchOut.timestamp), 'h:mm:ss a')}
                </span>
              </div>
            )}
          </div>
        </div>

        <div style={styles.clockRight}>
          {!hasPunchedIn && (
            <button
              className="btn btn-primary"
              onClick={() => handlePunch('in')}
              disabled={punchLoading}
              style={styles.punchBtn}
            >
              {punchLoading ? <span className="spinner" style={{ borderTopColor:'#fff', width:16, height:16 }} /> : '▶ Punch In'}
            </button>
          )}
          {hasPunchedIn && !hasPunchedOut && (
            <button
              className="btn btn-danger"
              onClick={() => handlePunch('out')}
              disabled={punchLoading}
              style={styles.punchBtn}
            >
              {punchLoading ? <span className="spinner" style={{ width:16, height:16 }} /> : '⏹ Punch Out'}
            </button>
          )}
          {hasPunchedIn && hasPunchedOut && (
            <div style={styles.doneMsg}>
              <div style={{ fontSize:32 }}>✅</div>
              <div style={{ fontSize:13, color:'var(--text-2)' }}>Attendance recorded</div>
            </div>
          )}
          {punchError && (
            <p style={{ fontSize:12, color:'var(--danger)', marginTop:8, textAlign:'center' }}>{punchError}</p>
          )}
        </div>
      </div>

      {/* Today KPIs */}
      {todaySummary && (
        <div style={styles.kpiSection}>
          <h2 style={styles.sectionTitle}>Today's summary</h2>
          <div style={styles.kpiGrid}>
            <MetricCard label="Regular hours"   value={todaySummary.regularHours}   unit="h" color="primary" />
            <MetricCard label="Overtime"         value={todaySummary.otHours}         unit="h" color="ot"      />
            <MetricCard label="Night diff."      value={todaySummary.ndHours}         unit="h" color="night"   />
            <MetricCard label="Late"             value={todaySummary.lateMinutes}     unit="m" color="warning" />
            <MetricCard label="Undertime"        value={todaySummary.undertimeMinutes} unit="m" color="danger" />
            <MetricCard label="Total worked"     value={todaySummary.totalWorkedHours} unit="h" color="success" />
          </div>
        </div>
      )}

      {/* Weekly summary */}
      {loading ? (
        <div style={{ display:'flex', justifyContent:'center', padding:40 }}>
          <div className="spinner" style={{ width:28, height:28 }} />
        </div>
      ) : weekData ? (
        <div style={styles.weekSection}>
          <div style={styles.weekHeader}>
            <h2 style={styles.sectionTitle}>This week</h2>
            <div style={styles.weekTotals}>
              <span style={styles.weekTotal}>
                <strong>{weekData.totals.regularHours}h</strong> regular
              </span>
              <span style={styles.weekTotal}>
                <strong style={{ color:'var(--ot)' }}>{weekData.totals.otHours}h</strong> OT
              </span>
              <span style={styles.weekTotal}>
                <strong style={{ color:'var(--night)' }}>{weekData.totals.ndHours}h</strong> ND
              </span>
              <span style={styles.weekTotal}>
                <strong style={{ color:'var(--warning-text)' }}>{weekData.totals.lateMinutes}m</strong> late
              </span>
            </div>
          </div>
          <WeekTable days={weekData.days} weekStart={weekStart} />
        </div>
      ) : null}
    </div>
  );
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'morning';
  if (h < 18) return 'afternoon';
  return 'evening';
}

const styles = {
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 24,
  },
  greeting: {
    fontSize: 22,
    fontWeight: 600,
    letterSpacing: '-0.02em',
    marginBottom: 4,
  },
  date: { fontSize: 13, color: 'var(--text-3)' },
  schedule: {
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    borderRadius: 'var(--radius)',
    padding: '8px 14px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-end',
  },
  scheduleLabel: { fontSize: 11, color: 'var(--text-3)', marginBottom: 2 },
  scheduleTime: { fontSize: 15, fontWeight: 600, letterSpacing: '-0.01em' },
  clockCard: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '28px 32px',
    marginBottom: 28,
  },
  clockLeft: { flex: 1 },
  clockTime: { fontSize: 42, fontWeight: 600, letterSpacing: '-0.03em', lineHeight: 1 },
  clockStatus: { marginTop: 10, marginBottom: 16 },
  punchLog: { display: 'flex', flexDirection: 'column', gap: 6 },
  punchRow: {
    display: 'flex',
    gap: 12,
    fontSize: 13,
    fontWeight: 500,
    alignItems: 'center',
  },
  clockRight: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 8,
    minWidth: 140,
  },
  punchBtn: {
    width: '100%',
    justifyContent: 'center',
    fontSize: 15,
    padding: '12px 24px',
    borderRadius: 'var(--radius)',
  },
  doneMsg: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 6,
  },
  kpiSection: { marginBottom: 32 },
  sectionTitle: {
    fontSize: 15,
    fontWeight: 600,
    marginBottom: 14,
    color: 'var(--text)',
  },
  kpiGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
    gap: 12,
  },
  weekSection: { marginBottom: 32 },
  weekHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  weekTotals: {
    display: 'flex',
    gap: 16,
    fontSize: 13,
    color: 'var(--text-2)',
  },
  weekTotal: { whiteSpace: 'nowrap' },
};
