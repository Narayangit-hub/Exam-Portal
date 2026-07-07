import { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../api/axios';

// Anti-cheat: watch tab visibility + fullscreen exits. Each violation increments
// a counter; exceeding exam.maxViolations force-submits the attempt.
function useAntiCheat({ active, onViolation }) {
  useEffect(() => {
    if (!active) return;
    const onVis = () => { if (document.hidden) onViolation('tab_switch'); };
    const onFs = () => { if (!document.fullscreenElement) onViolation('exit_fullscreen'); };
    document.addEventListener('visibilitychange', onVis);
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      document.removeEventListener('fullscreenchange', onFs);
    };
  }, [active, onViolation]);
}

export default function TakeExam() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [exam, setExam] = useState(null);
  const [answers, setAnswers] = useState({}); // { [qid]: index | number[] | string }
  const [remaining, setRemaining] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [err, setErr] = useState('');
  const [violations, setViolations] = useState(0);
  const [warning, setWarning] = useState('');
  const submittedRef = useRef(false);
  const violationsRef = useRef(0);

  // Load exam
  useEffect(() => {
    api.get(`/exams/${id}`)
      .then(({ data }) => { setExam(data); setRemaining(data.durationMinutes * 60); })
      .catch((e) => {
        // If they already attempted, jump straight to review.
        if (e.response?.status === 409 && e.response.data?.attemptId) {
          navigate(`/attempts/${e.response.data.attemptId}/review`, { replace: true });
        } else {
          setErr(e.response?.data?.error || 'Failed to load');
        }
      });
  }, [id, navigate]);

  // Countdown
  useEffect(() => {
    if (!exam || result) return;
    const t = setInterval(() => {
      setRemaining((r) => {
        if (r <= 1) { clearInterval(t); submit(true); return 0; }
        return r - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [exam, result]); // eslint-disable-line

  // Anti-cheat
  useAntiCheat({
    active: !!exam && !result,
    onViolation: (kind) => {
      violationsRef.current += 1;
      setViolations(violationsRef.current);
      setWarning(`Warning: ${kind.replace('_',' ')} detected (${violationsRef.current}/${exam?.maxViolations || '∞'})`);
      if (exam?.maxViolations && violationsRef.current >= exam.maxViolations) submit(true);
    },
  });

  const goFullscreen = () => {
    if (document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(() => {});
    }
  };

  const submit = async (auto = false) => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    setSubmitting(true);
    try {
      const payload = {
        answers: exam.questions.map((q) => {
          const a = answers[q._id];
          if (q.type === 'multi') return { questionId: q._id, selectedIndexes: Array.isArray(a) ? a : [] };
          if (q.type === 'short') return { questionId: q._id, selectedText: typeof a === 'string' ? a : '' };
          return { questionId: q._id, selectedIndex: typeof a === 'number' ? a : -1 };
        }),
        servedQuestionIds: exam.questions.map((q) => q._id),
        violations: violationsRef.current,
        autoSubmitted: auto,
      };
      const { data } = await api.post(`/exams/${id}/attempt`, payload);
      setResult({ ...data, auto });
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    } catch (e2) {
      setErr(e2.response?.data?.error || 'Submit failed');
      submittedRef.current = false;
    } finally { setSubmitting(false); }
  };

  if (err) return <div className="card"><p className="err">{err}</p><button className="btn" onClick={() => navigate('/dashboard')}>Back</button></div>;
  if (!exam) return <p>Loading…</p>;

  if (result) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: 32 }}>
        <h2>{result.auto ? 'Auto-submitted' : 'Submitted'}</h2>
        <h1 style={{ fontSize: 48, margin: '16px 0' }}>{result.score} / {result.total}</h1>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
          <button className="btn secondary" onClick={() => navigate('/dashboard')}>Dashboard</button>
          <button className="btn" onClick={() => navigate(`/attempts/${result.attemptId}/review`)}>Review answers</button>
        </div>
      </div>
    );
  }

  const mm = String(Math.floor(remaining / 60)).padStart(2, '0');
  const ss = String(remaining % 60).padStart(2, '0');

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <h2 style={{ margin: 0 }}>{exam.title}</h2>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <button className="btn secondary" onClick={goFullscreen}>Fullscreen</button>
          <div className="timer">⏱ {mm}:{ss}</div>
        </div>
      </div>

      {warning && <div className="card" style={{ background:'#fff5f5', borderColor:'#ffc9c9', color:'#c92a2a' }}>{warning}</div>}

      {exam.questions.map((q, idx) => (
        <div key={q._id} className="card">
          <div style={{ display:'flex', justifyContent:'space-between', gap: 8 }}>
            <strong>Q{idx + 1}. {q.text}</strong>
            <span className="badge">{q.type} · {q.marks}m</span>
          </div>

          {(q.type === 'single' || q.type === 'truefalse') && (
            <div style={{ marginTop: 8 }}>
              {q.options.map((opt, i) => (
                <label key={i} style={{ display: 'block', padding: '6px 0', cursor: 'pointer' }}>
                  <input type="radio" name={`q-${q._id}`}
                    checked={answers[q._id] === i}
                    onChange={() => setAnswers({ ...answers, [q._id]: i })}
                  /> {opt}
                </label>
              ))}
            </div>
          )}

          {q.type === 'multi' && (
            <div style={{ marginTop: 8 }}>
              <div className="muted" style={{ marginBottom: 4 }}>Select all that apply</div>
              {q.options.map((opt, i) => {
                const cur = Array.isArray(answers[q._id]) ? answers[q._id] : [];
                const checked = cur.includes(i);
                return (
                  <label key={i} style={{ display: 'block', padding: '6px 0', cursor: 'pointer' }}>
                    <input type="checkbox" checked={checked}
                      onChange={() => {
                        const next = checked ? cur.filter(x => x !== i) : [...cur, i];
                        setAnswers({ ...answers, [q._id]: next });
                      }}
                    /> {opt}
                  </label>
                );
              })}
            </div>
          )}

          {q.type === 'short' && (
            <input style={{ marginTop: 8 }} placeholder="Your answer"
              value={answers[q._id] || ''}
              onChange={(e) => setAnswers({ ...answers, [q._id]: e.target.value })}
            />
          )}
        </div>
      ))}

      <button className="btn" disabled={submitting} onClick={() => submit(false)}>
        {submitting ? 'Submitting…' : 'Submit exam'}
      </button>
    </div>
  );
}
