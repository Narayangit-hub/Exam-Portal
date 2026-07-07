import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../api/axios';

const pct = (v) => `${Math.round(v * 100)}%`;

export default function Analytics() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  useEffect(() => { api.get(`/exams/${id}/analytics`).then(r => setData(r.data)); }, [id]);
  if (!data) return <p>Loading…</p>;

  const { summary, distribution, questions } = data;
  const maxBucket = Math.max(1, ...distribution);

  return (
    <div>
      <Link to="/dashboard">← Back</Link>
      <h2>Analytics · {data.exam.title}</h2>

      <div className="row">
        <Stat label="Attempts" value={summary.totalAttempts} />
        <Stat label="Avg score" value={pct(summary.avgPct)} />
        <Stat label="Pass rate (≥50%)" value={pct(summary.passRate)} />
        <Stat label="High / Low" value={`${pct(summary.highPct)} / ${pct(summary.lowPct)}`} />
      </div>

      <div className="card">
        <h3>Score distribution</h3>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height: 160, marginTop: 12 }}>
          {distribution.map((n, i) => (
            <div key={i} style={{ flex: 1, textAlign: 'center' }}>
              <div title={`${n} attempts`} style={{
                height: `${(n / maxBucket) * 100}%`, minHeight: n ? 4 : 0,
                background: '#3b5bdb', borderRadius: 4, transition: 'height .3s',
              }} />
              <div className="muted" style={{ fontSize: 11, marginTop: 4 }}>{i * 10}-{i * 10 + 10}%</div>
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <h3>Per-question difficulty</h3>
        {questions.length === 0 && <p className="muted">No attempts yet.</p>}
        {questions.map((q, i) => (
          <div key={q._id} style={{ borderTop: i ? '1px solid #eee' : 'none', padding: '10px 0' }}>
            <div style={{ display:'flex', justifyContent:'space-between', gap: 8 }}>
              <div><strong>Q{i+1}.</strong> {q.text}</div>
              <span className="badge" style={{
                background: q.difficulty === 'easy' ? '#d3f9d8' : q.difficulty === 'medium' ? '#fff3bf' : '#ffe3e3',
                color: q.difficulty === 'easy' ? '#2b8a3e' : q.difficulty === 'medium' ? '#b08900' : '#c92a2a',
              }}>{q.difficulty}</span>
            </div>
            <div style={{ marginTop: 6, height: 8, background: '#eef1f5', borderRadius: 4, overflow: 'hidden' }}>
              <div style={{ width: pct(q.correctPct), height: '100%', background: '#3b5bdb' }} />
            </div>
            <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>{q.correct}/{q.served} correct ({pct(q.correctPct)})</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div className="card" style={{ textAlign: 'center' }}>
      <div className="muted" style={{ fontSize: 12 }}>{label}</div>
      <div style={{ fontSize: 24, fontWeight: 700, marginTop: 4 }}>{value}</div>
    </div>
  );
}
