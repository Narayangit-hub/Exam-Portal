import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    try {
      await login(email, password);
      navigate('/dashboard');
    } catch (e2) {
      setErr(e2.response?.data?.error || 'Login failed');
    }
  };

  return (
    <div className="auth-wrap"><div className="auth-card">
      <h2>Login</h2>
      <form onSubmit={submit}>
        <label>Email<input value={email} onChange={(e) => setEmail(e.target.value)} type="email" required /></label>
        <label>Password<input value={password} onChange={(e) => setPassword(e.target.value)} type="password" required /></label>
        {err && <div className="err">{err}</div>}
        <button className="btn" style={{ marginTop: 14 }}>Login</button>
      </form>
      <p className="muted" style={{ marginTop: 12 }}>No account? <Link to="/register">Register</Link></p>
    </div></div>
  );
}
