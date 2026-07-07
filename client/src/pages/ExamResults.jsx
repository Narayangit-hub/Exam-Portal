import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../api/axios';

export default function ExamResults() {
  const { id } = useParams();
  const [data, setData] = useState(null);

  useEffect(() => { api.get(`/exams/${id}/results`).then((r) => setData(r.data)); }, [id]);
  if (!data) return <p>Loading…</p>;

  return (
    <div>
      <Link to="/dashboard">← Back</Link>
      <h2>Results · {data.exam.title}</h2>
      <div style={{ marginBottom: 12 }}>
        <Link className="btn secondary" to={`/exams/${id}/analytics`}>View analytics →</Link>
      </div>
      {data.attempts.length === 0 && <p className="muted">No attempts yet.</p>}
      <table style={{ width: '100%', borderCollapse: 'collapse', background:'#fff', borderRadius: 12, overflow: 'hidden' }}>
        <thead style={{ background: '#f1f3f5' }}>
          <tr>
            <th style={{ padding: 10, textAlign:'left' }}>Student</th>
            <th style={{ padding: 10, textAlign:'left' }}>Email</th>
            <th style={{ padding: 10 }}>Score</th>
            <th style={{ padding: 10 }}>Flags</th>
            <th style={{ padding: 10 }}>Submitted</th>
            <th style={{ padding: 10 }}></th>
          </tr>
        </thead>
        <tbody>
          {data.attempts.map((a) => (
            <tr key={a._id} style={{ borderTop: '1px solid #e9ecef' }}>
              <td style={{ padding: 10 }}>{a.student?.name}</td>
              <td style={{ padding: 10 }}>{a.student?.email}</td>
              <td style={{ padding: 10, textAlign:'center' }}>{a.score}/{a.total}</td>
              <td style={{ padding: 10, textAlign:'center' }}>
                {a.autoSubmitted && <span className="badge" style={{ background:'#ffe3e3', color:'#c92a2a' }}>auto</span>}{' '}
                {a.violations > 0 && <span className="badge" style={{ background:'#fff3bf', color:'#b08900' }}>{a.violations} ⚠</span>}
              </td>
              <td style={{ padding: 10, textAlign:'center' }}>{new Date(a.submittedAt).toLocaleString()}</td>
              <td style={{ padding: 10 }}><Link className="btn secondary" to={`/attempts/${a._id}/review`}>Review</Link></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
