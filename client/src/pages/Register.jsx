import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'student' });
  const [err, setErr] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    try {
      await register(form.name, form.email, form.password, form.role);
      navigate('/dashboard');
    } catch (e2) {
      setErr(e2.response?.data?.error || 'Registration failed');
    }
  };

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <div className="auth-wrap"><div className="auth-card">
      <h2>Register</h2>
      <form onSubmit={submit}>
        <label>Name<input value={form.name} onChange={set('name')} required /></label>
        <label>Email<input value={form.email} onChange={set('email')} type="email" required /></label>
        <label>Password<input value={form.password} onChange={set('password')} type="password" minLength={6} required /></label>
        <label>Role
          <select value={form.role} onChange={set('role')}>
            <option value="student">Student</option>
            <option value="teacher">Teacher</option>
          </select>
        </label>
        {err && <div className="err">{err}</div>}
        <button className="btn" style={{ marginTop: 14 }}>Create account</button>
      </form>
      <p className="muted" style={{ marginTop: 12 }}>Have an account? <Link to="/login">Login</Link></p>
    </div></div>
  );
}
