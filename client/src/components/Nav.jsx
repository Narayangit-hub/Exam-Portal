import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Nav() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  return (
    <nav>
      <Link to="/"><span className="brand-dot" /><strong>ExamHub</strong></Link>
      {user && <Link to="/dashboard">Dashboard</Link>}
      {user?.role === 'teacher' && <Link to="/bank">Question Bank</Link>}
      {user?.role === 'student' && <Link to="/practice">Practice</Link>}
      <div style={{ flex: 1 }} />
      {user ? (
        <>
          <span style={{ fontSize: 13, opacity: .9 }}>
            {user.name} · <span style={{ textTransform:'capitalize', opacity:.8 }}>{user.role}</span>
          </span>
          <button onClick={() => { logout(); navigate('/login'); }}>Logout</button>
        </>
      ) : (
        <>
          <Link to="/login">Login</Link>
          <Link to="/register">Register</Link>
        </>
      )}
    </nav>
  );
}
