const COLOR_MAP = {
  primary: { bg: 'var(--primary-light)',  text: 'var(--primary-text)' },
  success: { bg: 'var(--success-light)',  text: 'var(--success-text)' },
  warning: { bg: 'var(--warning-light)',  text: 'var(--warning-text)' },
  danger:  { bg: 'var(--danger-light)',   text: 'var(--danger-text)'  },
  ot:      { bg: 'var(--ot-light)',       text: 'var(--ot-text)'      },
  night:   { bg: 'var(--night-light)',    text: 'var(--night-text)'   },
};

export default function MetricCard({ label, value, unit, color = 'primary', subtext }) {
  const { bg, text } = COLOR_MAP[color] || COLOR_MAP.primary;
  const display = value != null ? (Number(value) % 1 === 0 ? value : Number(value).toFixed(2)) : '—';
  const isEmpty = !value || Number(value) === 0;

  return (
    <div style={{ ...styles.card, opacity: isEmpty ? 0.6 : 1 }}>
      <div style={styles.label}>{label}</div>
      <div style={{ ...styles.value, color: isEmpty ? 'var(--text-3)' : text }}>
        {display}
        {value != null && <span style={styles.unit}>{unit}</span>}
      </div>
      {subtext && <div style={styles.sub}>{subtext}</div>}
      {!isEmpty && <div style={{ ...styles.dot, background: text }} />}
    </div>
  );
}

const styles = {
  card: {
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    borderRadius: 'var(--radius)',
    padding: '14px 16px',
    position: 'relative',
    overflow: 'hidden',
  },
  label: {
    fontSize: 11,
    fontWeight: 500,
    textTransform: 'uppercase',
    letterSpacing: '0.06em',
    color: 'var(--text-3)',
    marginBottom: 8,
  },
  value: {
    fontSize: 26,
    fontWeight: 600,
    letterSpacing: '-0.03em',
    lineHeight: 1,
  },
  unit: {
    fontSize: 13,
    fontWeight: 400,
    marginLeft: 3,
    opacity: 0.7,
  },
  sub: {
    fontSize: 11,
    color: 'var(--text-3)',
    marginTop: 4,
  },
  dot: {
    position: 'absolute',
    top: 14,
    right: 14,
    width: 6,
    height: 6,
    borderRadius: '50%',
    opacity: 0.5,
  },
};
