import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext.jsx';

export default function Dashboard() {
  const { user } = useAuth();
  const [exams, setExams] = useState([]);
  const [myAttempts, setMyAttempts] = useState([]);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ title: '', description: '', durationMinutes: 30 });
  const [err, setErr] = useState('');

  const load = async () => {
    const { data } = await api.get('/exams');
    setExams(data);
    if (user.role === 'student') {
      const r = await api.get('/attempts/me');
      setMyAttempts(r.data);
    }
  };
  useEffect(() => { load(); }, []); // eslint-disable-line

  const create = async (e) => {
    e.preventDefault(); setErr('');
    try {
      await api.post('/exams', { ...form, durationMinutes: Number(form.durationMinutes) });
      setCreating(false);
      setForm({ title: '', description: '', durationMinutes: 30 });
      load();
    } catch (e2) { setErr(e2.response?.data?.error || 'Failed'); }
  };

  const togglePublish = async (exam) => {
    await api.patch(`/exams/${exam._id}`, { published: !exam.published });
    load();
  };
  const del = async (exam) => {
    if (!confirm('Delete exam?')) return;
    await api.delete(`/exams/${exam._id}`);
    load();
  };

  const attemptedById = new Map(myAttempts.map((a) => [String(a.exam?._id), a]));

  // -------- Student stats --------
  const stats = useMemo(() => {
    if (user.role !== 'student') return null;
    const attempts = myAttempts;
    const count = attempts.length;
    const pct = (a) => (a.total ? (a.score / a.total) * 100 : 0);
    const percents = attempts.map(pct);
    const avg = count ? percents.reduce((s, x) => s + x, 0) / count : 0;
    const best = count ? Math.max(...percents) : 0;
    const passing = attempts.filter((a) => {
      const p = a.exam?.passingPercent ?? 50;
      return pct(a) >= p;
    }).length;
    const pending = exams.filter((e) => !attemptedById.has(String(e._id))).length;
    return { count, avg, best, passing, pending };
  }, [myAttempts, exams, user.role]); // eslint-disable-line

  const StatCard = ({ label, value, sub }) => (
    <div className="card" style={{ flex: '1 1 160px', minWidth: 160 }}>
      <div className="muted" style={{ fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.5 }}>{label}</div>
      <div style={{ fontSize: 28, fontWeight: 700, marginTop: 4 }}>{value}</div>
      {sub && <div className="muted" style={{ fontSize: 12 }}>{sub}</div>}
    </div>
  );

  return (
    <div>
      <h1>Welcome, {user.name}</h1>

      {user.role === 'student' && stats && (
        <>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, margin: '12px 0' }}>
            <StatCard label="Exams taken" value={stats.count} sub={`${stats.pending} still available`} />
            <StatCard label="Average score" value={`${stats.avg.toFixed(0)}%`} />
            <StatCard label="Best score" value={`${stats.best.toFixed(0)}%`} />
            <StatCard label="Passed" value={`${stats.passing}/${stats.count}`} />
          </div>

          <div className="card" style={{ display:'flex', justifyContent:'space-between', alignItems:'center', gap:12, flexWrap:'wrap' }}>
            <div>
              <h3 style={{ margin: 0 }}>Practice Question Bank</h3>
              <div className="muted" style={{ marginTop: 4 }}>Ungraded practice across all published topics — instant feedback + explanations.</div>
            </div>
            <Link className="btn" to="/practice">Open practice →</Link>
          </div>

          {myAttempts.length > 0 && (
            <div className="card">
              <h3 style={{ marginTop: 0 }}>Recent activity</h3>
              {myAttempts.slice(0, 5).map((a) => {
                const p = a.total ? Math.round((a.score / a.total) * 100) : 0;
                return (
                  <div key={a._id} style={{ display:'flex', justifyContent:'space-between', padding:'6px 0', borderBottom:'1px solid #eee' }}>
                    <div>
                      <strong>{a.exam?.title || 'Exam'}</strong>
                      <div className="muted" style={{ fontSize: 12 }}>{new Date(a.createdAt || a.submittedAt || Date.now()).toLocaleString()}</div>
                    </div>
                    <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                      <span className="badge">{a.score}/{a.total} · {p}%</span>
                      {a.exam?.allowReview && <Link className="btn secondary" to={`/attempts/${a._id}/review`}>Review</Link>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {user.role === 'teacher' && (
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3>My Exams</h3>
            <div style={{ display:'flex', gap: 8 }}>
              <Link className="btn secondary" to="/bank">Question Bank</Link>
              <button className="btn" onClick={() => setCreating((v) => !v)}>{creating ? 'Cancel' : '+ New exam'}</button>
            </div>
          </div>
          {creating && (
            <form onSubmit={create} style={{ marginTop: 12 }}>
              <label>Title<input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required /></label>
              <label>Description<textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
              <label>Duration (minutes)<input type="number" min="1" value={form.durationMinutes} onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })} required /></label>
              {err && <div className="err">{err}</div>}
              <button className="btn" style={{ marginTop: 10 }}>Create</button>
            </form>
          )}
        </div>
      )}

      {user.role === 'student' && <h3>Available Exams</h3>}
      {exams.length === 0 && <p className="muted">No exams yet.</p>}

      {exams.map((e) => {
        const attempt = attemptedById.get(String(e._id));
        return (
          <div key={e._id} className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
              <div>
                <h3 style={{ marginBottom: 4 }}>
                  {e.title}{' '}
                  {user.role === 'teacher' && (e.published
                    ? <span className="badge">Published</span>
                    : <span className="badge" style={{ background:'#fff3bf', color:'#b08900' }}>Draft</span>)}
                </h3>
                <div className="muted">
                  {e.questionCount ?? 0} questions
                  {e.poolSize > e.questionCount ? ` (from pool of ${e.poolSize})` : ''}
                  · {e.durationMinutes} min
                </div>
                {e.description && <p style={{ marginTop: 8 }}>{e.description}</p>}
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {user.role === 'teacher' && (
                  <>
                    <Link className="btn secondary" to={`/exams/${e._id}/edit`}>Edit</Link>
                    <Link className="btn secondary" to={`/exams/${e._id}/results`}>Results</Link>
                    <Link className="btn secondary" to={`/exams/${e._id}/analytics`}>Analytics</Link>
                    <button className="btn secondary" onClick={() => togglePublish(e)}>{e.published ? 'Unpublish' : 'Publish'}</button>
                    <button className="btn danger" onClick={() => del(e)}>Delete</button>
                  </>
                )}
                {user.role === 'student' && (
                  attempt ? (
                    <>
                      <span className="badge">Score: {attempt.score}/{attempt.total}</span>
                      {attempt.exam?.allowReview && (
                        <Link className="btn secondary" to={`/attempts/${attempt._id}/review`}>Review</Link>
                      )}
                    </>
                  ) : (
                    <Link className="btn" to={`/exams/${e._id}/take`}>Start</Link>
                  )
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
