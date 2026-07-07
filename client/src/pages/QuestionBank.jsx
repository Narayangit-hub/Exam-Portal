import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';

const BLANK = {
  tag: '', type: 'single', text: '', options: ['',''],
  correctIndex: 0, correctIndexes: [], correctText: '',
  acceptedAnswers: '', explanation: '', marks: 1, isPublic: true,
};

export default function QuestionBank() {
  const [items, setItems] = useState([]);
  const [filter, setFilter] = useState('');
  const [q, setQ] = useState(BLANK);
  const [err, setErr] = useState('');

  const load = async () => {
    const { data } = await api.get('/bank' + (filter ? `?tag=${encodeURIComponent(filter)}` : ''));
    setItems(data);
  };
  useEffect(() => { load(); }, [filter]); // eslint-disable-line

  const save = async (e) => {
    e.preventDefault(); setErr('');
    try {
      const body = { ...q, marks: Number(q.marks) };
      if (q.type === 'short') body.acceptedAnswers = q.acceptedAnswers.split(',').map(s => s.trim()).filter(Boolean);
      if (q.type === 'truefalse') body.options = ['True','False'];
      await api.post('/bank', body);
      setQ(BLANK);
      load();
    } catch (e2) { setErr(e2.response?.data?.error || 'Failed'); }
  };

  const del = async (id) => {
    if (!confirm('Delete question?')) return;
    await api.delete(`/bank/${id}`);
    load();
  };

  // Toggle whether a question shows up in the student practice bank
  const togglePublic = async (it) => {
    await api.patch(`/bank/${it._id}`, { isPublic: !(it.isPublic !== false) });
    load();
  };

  return (
    <div>
      <Link to="/dashboard">← Back</Link>
      <h2>Question Bank</h2>
      <p className="muted">Reusable questions. Tag them, then import a whole tag into any exam from the exam editor.</p>

      <div className="card">
        <h3>Add to bank</h3>
        <form onSubmit={save}>
          <div className="row">
            <label>Tag<input value={q.tag} onChange={(e) => setQ({ ...q, tag: e.target.value })} placeholder="math-basics" required /></label>
            <label>Type
              <select value={q.type} onChange={(e) => setQ({ ...q, type: e.target.value, options: e.target.value === 'truefalse' ? ['True','False'] : ['',''] })}>
                <option value="single">Single</option>
                <option value="multi">Multi</option>
                <option value="truefalse">True/False</option>
                <option value="short">Short answer</option>
              </select>
            </label>
            <label>Marks<input type="number" min="1" value={q.marks} onChange={(e) => setQ({ ...q, marks: e.target.value })} /></label>
          </div>
          <label>Question<textarea value={q.text} onChange={(e) => setQ({ ...q, text: e.target.value })} required /></label>

          {(q.type === 'single' || q.type === 'multi') && q.options.map((opt, i) => (
            <div key={i} style={{ display:'flex', gap:8, alignItems:'center', marginTop:6 }}>
              {q.type === 'single'
                ? <input type="radio" checked={q.correctIndex === i} onChange={() => setQ({ ...q, correctIndex: i })} />
                : <input type="checkbox" checked={q.correctIndexes.includes(i)} onChange={(e) => setQ({ ...q, correctIndexes: e.target.checked ? [...q.correctIndexes, i] : q.correctIndexes.filter(x=>x!==i) })} />
              }
              <input value={opt} onChange={(e) => { const next=[...q.options]; next[i]=e.target.value; setQ({ ...q, options: next }); }} placeholder={`Option ${i+1}`} required />
            </div>
          ))}
          {(q.type === 'single' || q.type === 'multi') && (
            <button type="button" className="btn secondary" style={{ marginTop: 8 }} onClick={() => setQ({ ...q, options: [...q.options, ''] })} disabled={q.options.length >= 6}>+ Option</button>
          )}

          {q.type === 'truefalse' && (
            <label>Correct
              <select value={q.correctIndex} onChange={(e) => setQ({ ...q, correctIndex: Number(e.target.value) })}>
                <option value={0}>True</option><option value={1}>False</option>
              </select>
            </label>
          )}

          {q.type === 'short' && (
            <>
              <label>Correct answer<input value={q.correctText} onChange={(e) => setQ({ ...q, correctText: e.target.value })} required /></label>
              <label>Also accept<input value={q.acceptedAnswers} onChange={(e) => setQ({ ...q, acceptedAnswers: e.target.value })} placeholder="comma-separated" /></label>
            </>
          )}

          <label>Explanation<textarea value={q.explanation} onChange={(e) => setQ({ ...q, explanation: e.target.value })} /></label>
          <label style={{ display:'flex', gap:8, alignItems:'center', marginTop: 8 }}>
            <input type="checkbox" checked={q.isPublic} onChange={(e) => setQ({ ...q, isPublic: e.target.checked })} />
            <span>Visible to students in Practice Bank</span>
          </label>
          {err && <div className="err">{err}</div>}
          <button className="btn" style={{ marginTop: 12 }}>Save to bank</button>
        </form>
      </div>

      <div className="card">
        <label>Filter by tag<input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Leave empty to show all" /></label>
      </div>

      {items.length === 0 && <p className="muted">No questions yet.</p>}
      {items.map((it) => (
        <div key={it._id} className="card">
          <div style={{ display:'flex', justifyContent:'space-between' }}>
            <div>
              <span className="badge">{it.tag || 'untagged'}</span>{' '}
              <span className="badge">{it.type}</span>{' '}
              <span className="badge" style={{ background: it.isPublic !== false ? '#d3f9d8' : '#ffe3e3', color: it.isPublic !== false ? '#2b8a3e' : '#c92a2a' }}>
                {it.isPublic !== false ? 'Public' : 'Private'}
              </span>
              <div style={{ marginTop: 4 }}><strong>{it.text}</strong></div>
            </div>
            <div style={{ display:'flex', gap: 8 }}>
              <button className="btn secondary" onClick={() => togglePublic(it)}>
                {it.isPublic !== false ? 'Hide from students' : 'Show to students'}
              </button>
              <button className="btn danger" onClick={() => del(it._id)}>Delete</button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
