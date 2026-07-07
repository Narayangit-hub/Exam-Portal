import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../api/axios';

export default function ReviewAttempt() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    api.get(`/attempts/${id}/review`)
      .then((r) => setData(r.data))
      .catch((e) => setErr(e.response?.data?.error || 'Failed'));
  }, [id]);

  if (err) return <div className="card"><p className="err">{err}</p><Link to="/dashboard">Back</Link></div>;
  if (!data) return <p>Loading…</p>;

  const answerFor = (qid) => data.attempt.answers.find((a) => String(a.questionId) === String(qid)) || {};

  return (
    <div>
      <Link to="/dashboard">← Back</Link>
      <h2>Review · {data.exam.title}</h2>
      <div className="card">
        <h3 style={{ margin: 0 }}>Score: {data.attempt.score} / {data.attempt.total}</h3>
        <div className="muted" style={{ marginTop: 4 }}>
          {data.attempt.autoSubmitted && '⚠ Auto-submitted. '}
          {data.attempt.violations > 0 && `${data.attempt.violations} anti-cheat violation(s). `}
          Submitted {new Date(data.attempt.submittedAt).toLocaleString()}
        </div>
      </div>

      {data.questions.map((q, i) => {
        const a = answerFor(q._id);
        return (
          <div key={q._id} className="card" style={{ borderLeft: `4px solid ${a.correct ? '#2b8a3e' : '#e03131'}` }}>
            <div style={{ display:'flex', justifyContent:'space-between' }}>
              <strong>Q{i+1}. {q.text}</strong>
              <span className="badge" style={{ background: a.correct ? '#d3f9d8' : '#ffe3e3', color: a.correct ? '#2b8a3e' : '#c92a2a' }}>
                {a.correct ? '✓ Correct' : '✗ Incorrect'} · {a.marks || 0}/{q.marks}
              </span>
            </div>

            {(q.type === 'single' || q.type === 'truefalse' || !q.type) && (
              <ul>
                {q.options.map((opt, idx) => {
                  const isCorrect = idx === q.correctIndex;
                  const isYours = idx === a.selectedIndex;
                  return (
                    <li key={idx} style={{
                      color: isCorrect ? '#2b8a3e' : (isYours ? '#c92a2a' : 'inherit'),
                      fontWeight: isCorrect || isYours ? 700 : 400,
                    }}>
                      {opt} {isCorrect && '✓'} {isYours && !isCorrect && '← your answer'}
                    </li>
                  );
                })}
              </ul>
            )}

            {q.type === 'multi' && (
              <ul>
                {q.options.map((opt, idx) => {
                  const isCorrect = q.correctIndexes.includes(idx);
                  const isYours = (a.selectedIndexes || []).includes(idx);
                  return (
                    <li key={idx} style={{
                      color: isCorrect ? '#2b8a3e' : (isYours ? '#c92a2a' : 'inherit'),
                      fontWeight: isCorrect || isYours ? 700 : 400,
                    }}>
                      {opt} {isCorrect && '✓'} {isYours && !isCorrect && '← your pick'}
                    </li>
                  );
                })}
              </ul>
            )}

            {q.type === 'short' && (
              <div style={{ marginTop: 8 }}>
                <div>Your answer: <strong style={{ color: a.correct ? '#2b8a3e' : '#c92a2a' }}>{a.selectedText || '—'}</strong></div>
                {!a.correct && <div>Correct: <strong style={{ color: '#2b8a3e' }}>{q.correctText}</strong></div>}
              </div>
            )}

            {q.explanation && (
              <div style={{ marginTop: 10, padding: 10, background: '#f8f9fa', borderRadius: 8 }}>
                💡 <strong>Explanation:</strong> {q.explanation}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
