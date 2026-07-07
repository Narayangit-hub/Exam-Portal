import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';

// Case-insensitive answer match for short questions
const norm = (s) => String(s || '').trim().toLowerCase();

function QuestionCard({ q }) {
  const [answer, setAnswer] = useState(q.type === 'multi' ? [] : '');
  const [checked, setChecked] = useState(false);

  const reset = () => { setAnswer(q.type === 'multi' ? [] : ''); setChecked(false); };

  const correct = useMemo(() => {
    if (!checked) return null;
    if (q.type === 'single' || q.type === 'truefalse') return Number(answer) === q.correctIndex;
    if (q.type === 'multi') {
      const a = [...answer].sort().join(',');
      const b = [...(q.correctIndexes || [])].sort().join(',');
      return a === b && answer.length > 0;
    }
    if (q.type === 'short') {
      const acc = [q.correctText, ...(q.acceptedAnswers || [])].map(norm);
      return acc.includes(norm(answer));
    }
    return false;
  }, [checked, answer, q]);

  const disabled = checked;

  return (
    <div className="card">
      <div style={{ display:'flex', gap:8, marginBottom: 6 }}>
        <span className="badge">{q.tag || 'untagged'}</span>
        <span className="badge">{q.type}</span>
      </div>
      <div style={{ fontWeight: 600, marginBottom: 10 }}>{q.text}</div>

      {(q.type === 'single' || q.type === 'truefalse') && (q.options || []).map((opt, i) => (
        <label key={i} style={{ display:'flex', gap:8, alignItems:'center', marginTop: 4 }}>
          <input type="radio" name={q._id} disabled={disabled}
            checked={Number(answer) === i}
            onChange={() => setAnswer(i)} />
          <span style={{
            color: checked ? (i === q.correctIndex ? 'green' : (Number(answer) === i ? 'crimson' : undefined)) : undefined
          }}>{opt}</span>
        </label>
      ))}

      {q.type === 'multi' && (q.options || []).map((opt, i) => {
        const isChecked = answer.includes(i);
        const isRight = (q.correctIndexes || []).includes(i);
        return (
          <label key={i} style={{ display:'flex', gap:8, alignItems:'center', marginTop: 4 }}>
            <input type="checkbox" disabled={disabled} checked={isChecked}
              onChange={(e) => setAnswer(e.target.checked ? [...answer, i] : answer.filter(x => x !== i))} />
            <span style={{
              color: checked ? (isRight ? 'green' : (isChecked ? 'crimson' : undefined)) : undefined
            }}>{opt}</span>
          </label>
        );
      })}

      {q.type === 'short' && (
        <input value={answer} disabled={disabled}
          onChange={(e) => setAnswer(e.target.value)}
          placeholder="Type your answer" />
      )}

      <div style={{ display:'flex', gap: 8, marginTop: 12 }}>
        {!checked
          ? <button className="btn" onClick={() => setChecked(true)}>Check answer</button>
          : <button className="btn secondary" onClick={reset}>Try again</button>}
      </div>

      {checked && (
        <div style={{ marginTop: 10 }}>
          <div className="badge" style={{
            background: correct ? '#d3f9d8' : '#ffe3e3',
            color: correct ? '#2b8a3e' : '#c92a2a'
          }}>{correct ? '✓ Correct' : '✗ Incorrect'}</div>
          {q.type === 'short' && !correct && (
            <div className="muted" style={{ marginTop: 6 }}>Answer: <strong>{q.correctText}</strong></div>
          )}
          {q.explanation && <p style={{ marginTop: 8 }}>{q.explanation}</p>}
        </div>
      )}
    </div>
  );
}

export default function StudentBank() {
  const [tags, setTags] = useState([]);
  const [tag, setTag] = useState('');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => { api.get('/bank/practice/tags').then(r => setTags(r.data)).catch(()=>{}); }, []);

  useEffect(() => {
    setLoading(true);
    api.get('/bank/practice' + (tag ? `?tag=${encodeURIComponent(tag)}` : ''))
      .then(r => setItems(r.data))
      .finally(() => setLoading(false));
  }, [tag]);

  const stats = useMemo(() => ({
    total: items.length,
    byType: items.reduce((acc, q) => { acc[q.type] = (acc[q.type]||0)+1; return acc; }, {})
  }), [items]);

  return (
    <div>
      <Link to="/dashboard">← Back</Link>
      <h2>Practice Question Bank</h2>
      <p className="muted">Sharpen your skills. Answers stay private — nothing is graded or saved.</p>

      <div className="card">
        <div style={{ display:'flex', flexWrap:'wrap', gap: 8, alignItems:'center' }}>
          <strong>Topics:</strong>
          <button className={`btn ${tag === '' ? '' : 'secondary'}`} onClick={() => setTag('')}>All</button>
          {tags.map(t => (
            <button key={t} className={`btn ${tag === t ? '' : 'secondary'}`} onClick={() => setTag(t)}>{t}</button>
          ))}
          {tags.length === 0 && <span className="muted">No tags yet.</span>}
        </div>
        <div className="muted" style={{ marginTop: 10 }}>
          {loading ? 'Loading…' : `${stats.total} question${stats.total === 1 ? '' : 's'}`}
          {stats.total > 0 && Object.entries(stats.byType).map(([k,v]) => ` · ${v} ${k}`)}
        </div>
      </div>

      {!loading && items.length === 0 && <p className="muted">No practice questions yet. Ask a teacher to add some.</p>}
      {items.map(q => <QuestionCard key={q._id} q={q} />)}
    </div>
  );
}
