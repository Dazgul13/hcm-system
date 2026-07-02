import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';

const TIMEZONES = [
  'Asia/Manila', 'Asia/Singapore', 'Asia/Jakarta', 'Asia/Tokyo',
  'Asia/Kolkata', 'Asia/Dubai', 'Europe/London', 'Europe/Paris',
  'America/New_York', 'America/Chicago', 'America/Los_Angeles', 'UTC',
];

export default function RegisterPage() {
  const { register } = useAuth();
  const [form, setForm] = useState({
    name: '', email: '', password: '', confirmPassword: '',
    timezone: 'Asia/Manila',
    scheduleStart: '09:00',
    scheduleEnd: '18:00',
  });
  const [error, setError]     = useState('');
  const [loading, setLoading] = useState(false);

  function set(key, val) {
    setForm(f => ({ ...f, [key]: val }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (form.password !== form.confirmPassword) {
      return setError('Passwords do not match.');
    }
    if (form.password.length < 6) {
      return setError('Password must be at least 6 characters.');
    }
    setLoading(true);
    try {
      await register(form.email, form.password, {
        name: form.name,
        timezone: form.timezone,
        schedule: { start: form.scheduleStart, end: form.scheduleEnd },
        role: 'employee',
      });
    } catch (err) {
      const msg = err.message || '';
      if (msg.includes('email-already-in-use')) {
        setError('Email already exists. Please use a different email or sign in.');
      } else if (msg.includes('invalid-email')) {
        setError('Please enter a valid email address.');
      } else if (msg.includes('weak-password')) {
        setError('Password is too weak. Please choose a stronger password.');
      } else {
        setError(msg || 'Registration failed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={styles.page}>
      <div style={styles.card} className="card">
        <h2 style={styles.title}>Create your account</h2>
        <p style={styles.sub}>Set up your employee profile and work schedule</p>

        <form onSubmit={handleSubmit}>
          <div style={styles.section}>
            <p style={styles.sectionLabel}>Account details</p>
            <div style={styles.field}>
              <label style={styles.label}>Full name</label>
              <input className="input" value={form.name}
                onChange={e => set('name', e.target.value)}
                placeholder="Juan dela Cruz" required />
            </div>
            <div style={styles.field}>
              <label style={styles.label}>Email address</label>
              <input className="input" type="email" value={form.email}
                onChange={e => set('email', e.target.value)}
                placeholder="juan@company.com" required />
            </div>
            <div style={styles.row}>
              <div style={styles.field}>
                <label style={styles.label}>Password</label>
                <input className="input" type="password" value={form.password}
                  onChange={e => set('password', e.target.value)}
                  placeholder="Min. 6 characters" required />
              </div>
              <div style={styles.field}>
                <label style={styles.label}>Confirm password</label>
                <input className="input" type="password" value={form.confirmPassword}
                  onChange={e => set('confirmPassword', e.target.value)}
                  placeholder="Repeat password" required />
              </div>
            </div>
          </div>

          <div style={styles.section}>
            <p style={styles.sectionLabel}>Work schedule</p>
            <div style={styles.field}>
              <label style={styles.label}>Timezone</label>
              <select className="input" value={form.timezone}
                onChange={e => set('timezone', e.target.value)}>
                {TIMEZONES.map(tz => <option key={tz} value={tz}>{tz}</option>)}
              </select>
            </div>
            <div style={styles.row}>
              <div style={styles.field}>
                <label style={styles.label}>Shift start</label>
                <input className="input" type="time" value={form.scheduleStart}
                  onChange={e => set('scheduleStart', e.target.value)} required />
              </div>
              <div style={styles.field}>
                <label style={styles.label}>Shift end</label>
                <input className="input" type="time" value={form.scheduleEnd}
                  onChange={e => set('scheduleEnd', e.target.value)} required />
              </div>
            </div>
            <div style={styles.scheduleHint}>
              <span>⏰</span>
              <span>
                Schedule used to compute late arrivals, overtime, and undertime.
              </span>
            </div>
          </div>

          {error && <p style={styles.error}>{error}</p>}

          <button
            className="btn btn-primary"
            type="submit"
            disabled={loading}
            style={{ width:'100%', justifyContent:'center' }}
          >
            {loading ? <span className="spinner" style={{ borderTopColor:'#fff' }} /> : 'Create account'}
          </button>
        </form>

        <p style={styles.footer}>
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </div>
    </div>
  );
}

const styles = {
  page: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    paddingTop: 40,
    paddingBottom: 40,
  },
  card: {
    width: '100%',
    maxWidth: 500,
    padding: '32px 32px',
  },
  title: {
    fontSize: 20,
    fontWeight: 600,
    letterSpacing: '-0.02em',
    marginBottom: 4,
  },
  sub: { fontSize: 13, color: 'var(--text-3)', marginBottom: 24 },
  section: {
    marginBottom: 20,
    padding: '16px 0',
    borderTop: '1px solid var(--border)',
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: 600,
    textTransform: 'uppercase',
    letterSpacing: '0.08em',
    color: 'var(--text-3)',
    marginBottom: 14,
  },
  field: { flex: 1, marginBottom: 12 },
  row: { display: 'flex', gap: 12 },
  label: {
    display: 'block',
    fontSize: 13,
    fontWeight: 500,
    color: 'var(--text-2)',
    marginBottom: 5,
  },
  scheduleHint: {
    display: 'flex',
    gap: 8,
    background: 'var(--primary-light)',
    color: 'var(--primary-text)',
    fontSize: 12,
    padding: '8px 12px',
    borderRadius: 'var(--radius-sm)',
    marginTop: 4,
  },
  error: {
    background: 'var(--danger-light)',
    color: 'var(--danger-text)',
    padding: '10px 14px',
    borderRadius: 'var(--radius-sm)',
    fontSize: 13,
    marginBottom: 12,
  },
  footer: {
    textAlign: 'center',
    fontSize: 13,
    color: 'var(--text-3)',
    marginTop: 20,
  },
};
