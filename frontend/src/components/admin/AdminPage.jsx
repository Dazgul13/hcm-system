import { useState, useEffect, useCallback } from 'react';
import { format, startOfWeek, subWeeks } from 'date-fns';
import { useAuth } from '../../contexts/AuthContext';
import { apiGet, apiPatch } from '../../utils/api';

const TABS = ['Daily Report', 'Weekly Report', 'Employees', 'Edit Punches'];

export default function AdminPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState(0);

  return (
    <div>
      <h1 style={styles.title}>Admin Panel</h1>
      <div style={styles.tabs}>
        {TABS.map((t, i) => (
          <button
            key={t}
            className={`btn ${i === tab ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setTab(i)}
            style={{ fontSize: 13 }}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 0 && <DailyReport user={user} />}
      {tab === 1 && <WeeklyReport user={user} />}
      {tab === 2 && <EmployeeList user={user} />}
      {tab === 3 && <EditPunches user={user} />}
    </div>
  );
}

/* ── Daily Report ──────────────────────────────────────────── */
function DailyReport({ user }) {
  const [date, setDate]     = useState(format(new Date(), 'yyyy-MM-dd'));
  const [data, setData]     = useState([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await apiGet(`/api/admin/report/daily?date=${date}`, user);
      setData(result);
    } catch { setData([]); } finally { setLoading(false); }
  }, [date, user]);

  useEffect(() => { load(); }, [load]);

  return (
    <div style={styles.panel}>
      <div style={styles.controls}>
        <input className="input" type="date" value={date}
          onChange={e => setDate(e.target.value)} style={{ width:180 }} />
        <button className="btn btn-outline" onClick={load} style={{ fontSize:13 }}>Refresh</button>
      </div>
      {loading ? <Spinner /> : data.length === 0 ? (
        <EmptyState msg="No attendance records for this date." />
      ) : (
        <div className="card" style={{ overflow:'hidden' }}>
          <table className="table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Punch In</th>
                <th>Punch Out</th>
                <th>Regular</th>
                <th>OT</th>
                <th>Night Diff.</th>
                <th>Late</th>
                <th>Undertime</th>
              </tr>
            </thead>
            <tbody>
              {data.map(r => (
                <tr key={r.uid}>
                  <td style={{ fontWeight:500 }}>{r.employeeName}</td>
                  <td>{format(new Date(r.punchIn), 'h:mm a')}</td>
                  <td>{format(new Date(r.punchOut), 'h:mm a')}</td>
                  <td><strong>{r.regularHours}h</strong></td>
                  <td>{r.otHours > 0 ? <span className="badge badge-ot">{r.otHours}h</span> : '—'}</td>
                  <td>{r.ndHours > 0 ? <span className="badge badge-night">{r.ndHours}h</span> : '—'}</td>
                  <td>{r.lateMinutes > 0 ? <span className="badge badge-warning">{r.lateMinutes}m</span> : <span style={{ color:'var(--success)' }}>✓</span>}</td>
                  <td>{r.undertimeMinutes > 0 ? <span className="badge badge-danger">{r.undertimeMinutes}m</span> : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/* ── Weekly Report ─────────────────────────────────────────── */
function WeeklyReport({ user }) {
  const defaultWeek = format(startOfWeek(new Date(), { weekStartsOn: 1 }), 'yyyy-MM-dd');
  const [weekStart, setWeekStart] = useState(defaultWeek);
  const [data, setData]           = useState(null);
  const [loading, setLoading]     = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await apiGet(`/api/admin/report/weekly?weekStart=${weekStart}`, user);
      setData(result);
    } catch { setData(null); } finally { setLoading(false); }
  }, [weekStart, user]);

  useEffect(() => { load(); }, [load]);

  return (
    <div style={styles.panel}>
      <div style={styles.controls}>
        <label style={{ fontSize:13, color:'var(--text-2)' }}>Week starting:</label>
        <input className="input" type="date" value={weekStart}
          onChange={e => setWeekStart(e.target.value)} style={{ width:180 }} />
        <button className="btn btn-outline" onClick={load} style={{ fontSize:13 }}>Refresh</button>
      </div>
      {loading ? <Spinner /> : !data || data.employees.length === 0 ? (
        <EmptyState msg="No data for this week." />
      ) : (
        <div className="card" style={{ overflow:'hidden' }}>
          <table className="table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Days present</th>
                <th>Total worked</th>
                <th>Regular</th>
                <th>OT</th>
                <th>Night Diff.</th>
                <th>Late (total)</th>
                <th>Undertime</th>
              </tr>
            </thead>
            <tbody>
              {data.employees.map(e => (
                <tr key={e.uid}>
                  <td style={{ fontWeight:500 }}>{e.name}</td>
                  <td>{e.totals.daysPresent}</td>
                  <td><strong>{e.totals.totalWorkedHours}h</strong></td>
                  <td>{e.totals.regularHours}h</td>
                  <td>{e.totals.otHours > 0 ? <span className="badge badge-ot">{e.totals.otHours}h</span> : '—'}</td>
                  <td>{e.totals.ndHours > 0 ? <span className="badge badge-night">{e.totals.ndHours}h</span> : '—'}</td>
                  <td>{e.totals.lateMinutes > 0 ? <span className="badge badge-warning">{e.totals.lateMinutes}m</span> : <span style={{ color:'var(--success)' }}>✓</span>}</td>
                  <td>{e.totals.undertimeMinutes > 0 ? <span className="badge badge-danger">{e.totals.undertimeMinutes}m</span> : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/* ── Employee List ─────────────────────────────────────────── */
function EmployeeList({ user }) {
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading]     = useState(true);
  const [editing, setEditing]     = useState(null);
  const [saving, setSaving]       = useState(false);

  useEffect(() => {
    apiGet('/api/admin/employees', user).then(setEmployees).finally(() => setLoading(false));
  }, [user]);

  async function save(uid, updates) {
    setSaving(true);
    try {
      await apiPatch(`/api/admin/employees/${uid}`, updates, user);
      setEmployees(emps => emps.map(e => e.uid === uid ? { ...e, ...updates } : e));
      setEditing(null);
    } finally { setSaving(false); }
  }

  if (loading) return <Spinner />;

  return (
    <div style={styles.panel}>
      {editing ? (
        <EditEmployeeForm
          employee={editing}
          onSave={(u) => save(editing.uid, u)}
          onCancel={() => setEditing(null)}
          saving={saving}
        />
      ) : (
        <div className="card" style={{ overflow:'hidden' }}>
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Timezone</th>
                <th>Schedule</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {employees.map(e => (
                <tr key={e.uid}>
                  <td style={{ fontWeight:500 }}>{e.name}</td>
                  <td style={{ color:'var(--text-3)', fontSize:12 }}>{e.email}</td>
                  <td>
                    <span className={`badge ${e.role === 'admin' ? 'badge-ot' : 'badge-neutral'}`}>
                      {e.role}
                    </span>
                  </td>
                  <td style={{ fontSize:12 }}>{e.timezone}</td>
                  <td style={{ fontSize:12, fontFamily:'var(--font-mono)' }}>
                    {e.schedule?.start} – {e.schedule?.end}
                  </td>
                  <td>
                    <button className="btn btn-outline" onClick={() => setEditing(e)} style={{ fontSize:12, padding:'5px 12px' }}>
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function EditEmployeeForm({ employee, onSave, onCancel, saving }) {
  const [form, setForm] = useState({
    name: employee.name,
    role: employee.role,
    timezone: employee.timezone,
    scheduleStart: employee.schedule?.start || '09:00',
    scheduleEnd:   employee.schedule?.end   || '18:00',
  });
  function set(k, v) { setForm(f => ({ ...f, [k]: v })); }

  return (
    <div className="card" style={{ padding:24, maxWidth:460 }}>
      <h3 style={{ marginBottom:16, fontSize:15, fontWeight:600 }}>Edit: {employee.name}</h3>
      <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
        <label style={styles.label}>Name</label>
        <input className="input" value={form.name} onChange={e => set('name', e.target.value)} />
        <label style={styles.label}>Role</label>
        <select className="input" value={form.role} onChange={e => set('role', e.target.value)}>
          <option value="employee">employee</option>
          <option value="admin">admin</option>
        </select>
        <label style={styles.label}>Timezone</label>
        <input className="input" value={form.timezone} onChange={e => set('timezone', e.target.value)} />
        <label style={styles.label}>Shift</label>
        <div style={{ display:'flex', gap:8 }}>
          <input className="input" type="time" value={form.scheduleStart} onChange={e => set('scheduleStart', e.target.value)} />
          <span style={{ alignSelf:'center', color:'var(--text-3)' }}>to</span>
          <input className="input" type="time" value={form.scheduleEnd} onChange={e => set('scheduleEnd', e.target.value)} />
        </div>
        <div style={{ display:'flex', gap:8, marginTop:8 }}>
          <button className="btn btn-primary" onClick={() => onSave({
            name: form.name, role: form.role, timezone: form.timezone,
            schedule: { start: form.scheduleStart, end: form.scheduleEnd }
          })} disabled={saving}>
            {saving ? 'Saving…' : 'Save changes'}
          </button>
          <button className="btn btn-outline" onClick={onCancel}>Cancel</button>
        </div>
      </div>
    </div>
  );
}

/* ── Edit Punches ──────────────────────────────────────────── */
function EditPunches({ user }) {
  const [employees, setEmployees] = useState([]);
  const [uid, setUid]             = useState('');
  const [date, setDate]           = useState(format(new Date(), 'yyyy-MM-dd'));
  const [punches, setPunches]     = useState([]);
  const [loading, setLoading]     = useState(false);
  const [saving, setSaving]       = useState('');
  const [editTs, setEditTs]       = useState({});

  useEffect(() => {
    apiGet('/api/admin/employees', user).then(setEmployees);
  }, [user]);

  async function loadPunches() {
    if (!uid) return;
    setLoading(true);
    try {
      const result = await apiGet(`/api/admin/attendance?uid=${uid}&date=${date}`, user);
      setPunches(result);
      const map = {};
      result.forEach(p => { map[p.id] = p.timestamp.slice(0, 16); });
      setEditTs(map);
    } catch { setPunches([]); } finally { setLoading(false); }
  }

  async function savePunch(punchId) {
    setSaving(punchId);
    try {
      await apiPatch(`/api/admin/attendance/${punchId}`, { timestamp: new Date(editTs[punchId]).toISOString() }, user);
      await loadPunches();
    } finally { setSaving(''); }
  }

  return (
    <div style={styles.panel}>
      <div style={styles.controls}>
        <select className="input" value={uid} onChange={e => setUid(e.target.value)} style={{ width:200 }}>
          <option value="">Select employee…</option>
          {employees.map(e => <option key={e.uid} value={e.uid}>{e.name}</option>)}
        </select>
        <input className="input" type="date" value={date} onChange={e => setDate(e.target.value)} style={{ width:180 }} />
        <button className="btn btn-primary" onClick={loadPunches} style={{ fontSize:13 }}>Load punches</button>
      </div>
      {loading ? <Spinner /> : punches.length === 0 ? (
        <EmptyState msg="Select an employee and date, then click Load punches." />
      ) : (
        <div className="card" style={{ overflow:'hidden' }}>
          <table className="table">
            <thead>
              <tr><th>Type</th><th>Original timestamp</th><th>Edit timestamp</th><th></th></tr>
            </thead>
            <tbody>
              {punches.map(p => (
                <tr key={p.id}>
                  <td>
                    <span className={`badge ${p.type === 'in' ? 'badge-success' : 'badge-neutral'}`}>
                      {p.type === 'in' ? '▶ In' : '⏹ Out'}
                    </span>
                  </td>
                  <td style={{ fontFamily:'var(--font-mono)', fontSize:12 }}>
                    {format(new Date(p.timestamp), 'yyyy-MM-dd HH:mm:ss')}
                  </td>
                  <td>
                    <input
                      className="input"
                      type="datetime-local"
                      value={editTs[p.id] || ''}
                      onChange={e => setEditTs(t => ({ ...t, [p.id]: e.target.value }))}
                      style={{ width:200 }}
                    />
                  </td>
                  <td>
                    <button
                      className="btn btn-primary"
                      onClick={() => savePunch(p.id)}
                      disabled={saving === p.id}
                      style={{ fontSize:12, padding:'5px 12px' }}
                    >
                      {saving === p.id ? 'Saving…' : 'Save'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Spinner() {
  return (
    <div style={{ display:'flex', justifyContent:'center', padding:40 }}>
      <div className="spinner" style={{ width:24, height:24 }} />
    </div>
  );
}

function EmptyState({ msg }) {
  return (
    <div style={{ textAlign:'center', padding:40, color:'var(--text-3)', fontSize:14 }}>
      {msg}
    </div>
  );
}

const styles = {
  title: { fontSize:22, fontWeight:600, letterSpacing:'-0.02em', marginBottom:20 },
  tabs: { display:'flex', gap:8, marginBottom:24, flexWrap:'wrap' },
  panel: { display:'flex', flexDirection:'column', gap:16 },
  controls: { display:'flex', gap:10, alignItems:'center', flexWrap:'wrap' },
  label: { fontSize:13, fontWeight:500, color:'var(--text-2)' },
};
