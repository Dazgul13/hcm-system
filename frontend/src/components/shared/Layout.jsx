import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';

export default function Layout() {
  const { profile, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  const isAdmin = profile?.role === 'admin';

  return (
    <div style={styles.shell}>
      <aside style={styles.sidebar}>
        <div style={styles.brand}>
          <span style={styles.brandIcon}>⏱</span>
          <span style={styles.brandName}>HCM Time</span>
        </div>

        <nav style={styles.nav}>
          <NavLink to="/" end style={navStyle}>
            <span>📊</span> Dashboard
          </NavLink>
          {isAdmin && (
            <NavLink to="/admin" style={navStyle}>
              <span>🛠️</span> Admin Panel
            </NavLink>
          )}
        </nav>

        <div style={styles.sidebarBottom}>
          {profile && (
            <div style={styles.userInfo}>
              <div style={styles.avatar}>
                {profile.name?.charAt(0).toUpperCase()}
              </div>
              <div>
                <div style={styles.userName}>{profile.name}</div>
                <div style={styles.userRole}>
                  {profile.role === 'admin' ? '👑 Admin' : 'Employee'}
                </div>
              </div>
            </div>
          )}
          <button
            className="btn btn-outline"
            onClick={handleLogout}
            style={{ width:'100%', justifyContent:'center', fontSize:13 }}
          >
            Sign out
          </button>
        </div>
      </aside>

      <main style={styles.main}>
        <Outlet />
      </main>
    </div>
  );
}

const navStyle = ({ isActive }) => ({
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  padding: '10px 14px',
  borderRadius: 'var(--radius)',
  fontSize: 14,
  fontWeight: 500,
  color: isActive ? 'var(--primary)' : 'var(--text-2)',
  background: isActive ? 'var(--primary-light)' : 'transparent',
  textDecoration: 'none',
  transition: 'all 0.12s',
});

const styles = {
  shell: {
    display: 'flex',
    minHeight: '100vh',
  },
  sidebar: {
    width: 220,
    flexShrink: 0,
    background: 'var(--surface)',
    borderRight: '1px solid var(--border)',
    display: 'flex',
    flexDirection: 'column',
    padding: '20px 12px',
    position: 'sticky',
    top: 0,
    height: '100vh',
  },
  brand: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '4px 8px',
    marginBottom: 24,
  },
  brandIcon: { fontSize: 22 },
  brandName: {
    fontSize: 17,
    fontWeight: 600,
    letterSpacing: '-0.02em',
    color: 'var(--text)',
  },
  nav: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },
  sidebarBottom: {
    borderTop: '1px solid var(--border)',
    paddingTop: 16,
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
  },
  userInfo: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '4px 6px',
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: '50%',
    background: 'var(--primary-light)',
    color: 'var(--primary)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 14,
    fontWeight: 600,
    flexShrink: 0,
  },
  userName: { fontSize: 13, fontWeight: 500, color: 'var(--text)' },
  userRole: { fontSize: 11, color: 'var(--text-3)' },
  main: {
    flex: 1,
    overflow: 'auto',
    padding: 28,
  },
};
