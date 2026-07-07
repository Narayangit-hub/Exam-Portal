import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../api/axios';

const BLANK = {
  type: 'single', text: '', options: ['', ''], correctIndex: 0,
  correctIndexes: [], correctText: '', acceptedAnswers: '',
  explanation: '', marks: 1,
};

export default function ExamEditor() {
  const { id } = useParams();
  const [exam, setExam] = useState(null);
  const [q, setQ] = useState(BLANK);
  const [err, setErr] = useState('');
  const [importTag, setImportTag] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);

  const load = async () => {
    const { data } = await api.get(`/exams/${id}`);
    setExam(data);
  };
  useEffect(() => { load(); }, [id]);

  const setOpt = (i, v) => {
    const next = [...q.options]; next[i] = v;
    setQ({ ...q, options: next });
  };
  const addOption = () => setQ({ ...q, options: [...q.options, ''] });
  const removeOption = (i) => {
    if (q.options.length <= 2) return;
    const next = q.options.filter((_, idx) => idx !== i);
    setQ({
      ...q, options: next,
      correctIndex: Math.min(q.correctIndex, next.length - 1),
      correctIndexes: q.correctIndexes.filter((x) => x !== i).map((x) => x > i ? x - 1 : x),
    });
  };

  // When switching type, reset the answer-related fields cleanly.
  const setType = (type) => {
    if (type === 'truefalse') setQ({ ...q, type, options: ['True','False'], correctIndex: 0, correctIndexes: [] });
    else if (type === 'short') setQ({ ...q, type, options: [], correctIndex: 0, correctIndexes: [] });
    else setQ({ ...q, type, options: q.options.length ? q.options : ['',''], correctIndexes: [] });
  };

  const addQuestion = async (e) => {
    e.preventDefault(); setErr('');
    try {
      const body = { ...q, marks: Number(q.marks) };
      if (q.type === 'short') body.acceptedAnswers = q.acceptedAnswers.split(',').map(s => s.trim()).filter(Boolean);
      await api.post(`/exams/${id}/questions`, body);
      setQ(BLANK);
      load();
    } catch (e2) { setErr(e2.response?.data?.error || 'Failed'); }
  };

  const delQ = async (qid) => {
    if (!confirm('Delete question?')) return;
    await api.delete(`/exams/${id}/questions/${qid}`);
    load();
  };

  const importFromBank = async () => {
    if (!importTag.trim()) return;
    const { data } = await api.post(`/exams/${id}/import-bank`, { tag: importTag.trim() });
    alert(`Imported ${data.imported} questions`);
    setImportTag(''); load();
  };

  const saveSettings = async (patch) => {
    const { data } = await api.patch(`/exams/${id}`, patch);
    setExam(data);
  };

  if (!exam) return <p>Loading…</p>;

  return (
    <div>
      <Link to="/dashboard">← Back</Link>
      <h2>{exam.title}</h2>
      <p className="muted">{exam.questions.length} questions · {exam.durationMinutes} min</p>

      {/* --------- Exam settings --------- */}
      <div className="card">
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
          <h3 style={{ margin: 0 }}>Settings</h3>
          <button className="btn secondary" onClick={() => setSettingsOpen(v => !v)}>{settingsOpen ? 'Hide' : 'Show'}</button>
        </div>
        {settingsOpen && (
          <div className="row" style={{ marginTop: 12 }}>
            <label><input type="checkbox" checked={!!exam.shuffleQuestions} onChange={(e) => saveSettings({ shuffleQuestions: e.target.checked })} /> Shuffle questions</label>
            <label><input type="checkbox" checked={!!exam.shuffleOptions} onChange={(e) => saveSettings({ shuffleOptions: e.target.checked })} /> Shuffle options</label>
            <label><input type="checkbox" checked={!!exam.allowReview} onChange={(e) => saveSettings({ allowReview: e.target.checked })} /> Allow student review</label>
            <label>Random pick (0 = all)
              <input type="number" min="0" defaultValue={exam.randomPickCount || 0}
                onBlur={(e) => saveSettings({ randomPickCount: Number(e.target.value) || 0 })} />
            </label>
            <label>Max anti-cheat violations (0 = unlimited)
              <input type="number" min="0" defaultValue={exam.maxViolations ?? 3}
                onBlur={(e) => saveSettings({ maxViolations: Number(e.target.value) || 0 })} />
            </label>
          </div>
        )}
      </div>

      {/* --------- Import from question bank --------- */}
      <div className="card">
        <h3>Import from Question Bank</h3>
        <div className="row">
          <input placeholder="Tag (e.g. math-basics)" value={importTag} onChange={(e) => setImportTag(e.target.value)} />
          <button className="btn secondary" type="button" onClick={importFromBank}>Import by tag</button>
        </div>
        <div className="muted" style={{ marginTop: 6 }}>Add reusable questions in <Link to="/bank">Question Bank</Link>, tag them, then import them into any exam.</div>
      </div>

      {/* --------- Add question --------- */}
      <div className="card">
        <h3>Add question</h3>
        <form onSubmit={addQuestion}>
          <label>Type
            <select value={q.type} onChange={(e) => setType(e.target.value)}>
              <option value="single">Single choice</option>
              <option value="multi">Multiple choice</option>
              <option value="truefalse">True / False</option>
              <option value="short">Short answer</option>
            </select>
          </label>

          <label>Question text<textarea value={q.text} onChange={(e) => setQ({ ...q, text: e.target.value })} required /></label>

          {q.type === 'single' && (
            <>
              <label>Options (select the correct one)</label>
              {q.options.map((opt, i) => (
                <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 6 }}>
                  <input type="radio" checked={q.correctIndex === i} onChange={() => setQ({ ...q, correctIndex: i })} />
                  <input value={opt} onChange={(e) => setOpt(i, e.target.value)} placeholder={`Option ${i + 1}`} required />
                  <button type="button" className="btn secondary" onClick={() => removeOption(i)} disabled={q.options.length <= 2}>×</button>
                </div>
              ))}
              <button type="button" className="btn secondary" style={{ marginTop: 8 }} onClick={addOption} disabled={q.options.length >= 6}>+ Add option</button>
            </>
          )}

          {q.type === 'multi' && (
            <>
              <label>Options (tick every correct answer)</label>
              {q.options.map((opt, i) => (
                <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 6 }}>
                  <input type="checkbox" checked={q.correctIndexes.includes(i)} onChange={(e) => {
                    const next = e.target.checked ? [...q.correctIndexes, i] : q.correctIndexes.filter((x) => x !== i);
                    setQ({ ...q, correctIndexes: next });
                  }} />
                  <input value={opt} onChange={(e) => setOpt(i, e.target.value)} placeholder={`Option ${i + 1}`} required />
                  <button type="button" className="btn secondary" onClick={() => removeOption(i)} disabled={q.options.length <= 2}>×</button>
                </div>
              ))}
              <button type="button" className="btn secondary" style={{ marginTop: 8 }} onClick={addOption} disabled={q.options.length >= 6}>+ Add option</button>
            </>
          )}

          {q.type === 'truefalse' && (
            <label>Correct answer
              <select value={q.correctIndex} onChange={(e) => setQ({ ...q, correctIndex: Number(e.target.value) })}>
                <option value={0}>True</option>
                <option value={1}>False</option>
              </select>
            </label>
          )}

          {q.type === 'short' && (
            <>
              <label>Correct answer<input value={q.correctText} onChange={(e) => setQ({ ...q, correctText: e.target.value })} required /></label>
              <label>Also accept (comma-separated)<input value={q.acceptedAnswers} onChange={(e) => setQ({ ...q, acceptedAnswers: e.target.value })} placeholder="e.g. 42, forty two, forty-two" /></label>
            </>
          )}

          <label>Explanation (shown in review)<textarea value={q.explanation} onChange={(e) => setQ({ ...q, explanation: e.target.value })} /></label>
          <label>Marks<input type="number" min="1" value={q.marks} onChange={(e) => setQ({ ...q, marks: e.target.value })} /></label>

          {err && <div className="err">{err}</div>}
          <button className="btn" style={{ marginTop: 12 }}>Add question</button>
        </form>
      </div>

      {/* --------- Existing questions --------- */}
      <h3>Questions</h3>
      {exam.questions.map((qq, idx) => (
        <div key={qq._id} className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <strong>Q{idx + 1}. {qq.text}</strong>
            <div style={{ display:'flex', gap: 6 }}>
              <span className="badge">{qq.type || 'single'}</span>
              <button className="btn danger" onClick={() => delQ(qq._id)}>Delete</button>
            </div>
          </div>
          {(qq.type === 'single' || qq.type === 'truefalse' || !qq.type) && (
            <ul>
              {qq.options.map((o, i) => (
                <li key={i} style={{ color: i === qq.correctIndex ? '#2b8a3e' : 'inherit', fontWeight: i === qq.correctIndex ? 700 : 400 }}>
                  {o} {i === qq.correctIndex && '✓'}
                </li>
              ))}
            </ul>
          )}
          {qq.type === 'multi' && (
            <ul>
              {qq.options.map((o, i) => (
                <li key={i} style={{ color: qq.correctIndexes?.includes(i) ? '#2b8a3e' : 'inherit', fontWeight: qq.correctIndexes?.includes(i) ? 700 : 400 }}>
                  {o} {qq.correctIndexes?.includes(i) && '✓'}
                </li>
              ))}
            </ul>
          )}
          {qq.type === 'short' && (
            <div className="muted">Answer: <strong style={{ color:'#2b8a3e' }}>{qq.correctText}</strong>{qq.acceptedAnswers?.length ? ` (also: ${qq.acceptedAnswers.join(', ')})` : ''}</div>
          )}
          {qq.explanation && <div className="muted" style={{ marginTop: 6 }}>💡 {qq.explanation}</div>}
          <div className="muted">{qq.marks} mark(s)</div>
        </div>
      ))}
    </div>
  );
}
