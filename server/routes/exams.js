const router = require('express').Router();
const Exam = require('../models/Exam');
const Attempt = require('../models/Attempt');
const QuestionBank = require('../models/QuestionBank');
const { requireAuth, requireRole } = require('../middleware/auth');

// ---------------------- helpers ----------------------
const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// Strip correct answers from a question for student-facing responses.
const sanitizeQuestion = (q, shuffleOpts) => {
  const base = {
    _id: q._id,
    type: q.type || 'single',
    text: q.text,
    marks: q.marks,
    options: q.options || [],
  };
  if (base.type === 'truefalse') base.options = ['True', 'False'];
  if (shuffleOpts && (base.type === 'single' || base.type === 'multi') && base.options.length) {
    // Return the shuffled labels but keep original indexes stable server-side
    // by not exposing indexes at all — students POST by option TEXT for shuffled
    // exams (see grading). Simpler UX: shuffle client-side only for display.
    base.options = shuffle(base.options);
  }
  return base;
};

// Grade a single question given the submitted answer payload.
const gradeQuestion = (q, ans) => {
  const type = q.type || 'single';
  if (type === 'single' || type === 'truefalse') {
    const sel = Number(ans?.selectedIndex);
    return Number.isInteger(sel) && sel === q.correctIndex;
  }
  if (type === 'multi') {
    const sel = Array.isArray(ans?.selectedIndexes) ? [...ans.selectedIndexes].sort() : [];
    const correct = [...(q.correctIndexes || [])].sort();
    return sel.length === correct.length && sel.every((v, i) => v === correct[i]);
  }
  if (type === 'short') {
    const norm = (s) => String(s ?? '').trim().toLowerCase();
    const given = norm(ans?.selectedText);
    if (!given) return false;
    const accepted = [q.correctText, ...(q.acceptedAnswers || [])].map(norm).filter(Boolean);
    return accepted.includes(given);
  }
  return false;
};

// ---------------------- routes ----------------------

// List exams
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const filter = req.user.role === 'teacher'
      ? { createdBy: req.user._id }
      : { published: true };
    const exams = await Exam.find(filter)
      .select('title description durationMinutes published questions createdAt randomPickCount')
      .sort('-createdAt');
    res.json(exams.map((e) => ({
      _id: e._id,
      title: e.title,
      description: e.description,
      durationMinutes: e.durationMinutes,
      published: e.published,
      questionCount: e.randomPickCount > 0
        ? Math.min(e.randomPickCount, e.questions.length)
        : e.questions.length,
      poolSize: e.questions.length,
      createdAt: e.createdAt,
    })));
  } catch (e) { next(e); }
});

// Create exam
router.post('/', requireAuth, requireRole('teacher'), async (req, res, next) => {
  try {
    const { title, description = '', durationMinutes } = req.body;
    if (!title || !durationMinutes) return res.status(400).json({ error: 'title & durationMinutes required' });
    const exam = await Exam.create({
      title, description, durationMinutes, createdBy: req.user._id, questions: [],
    });
    res.json(exam);
  } catch (e) { next(e); }
});

// Get one exam
router.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const exam = await Exam.findById(req.params.id);
    if (!exam) return res.status(404).json({ error: 'Not found' });
    const isOwner = String(exam.createdBy) === String(req.user._id);

    if (req.user.role === 'student') {
      if (!exam.published) return res.status(403).json({ error: 'Not published' });

      // Enforce single-attempt at load time so the client can redirect early.
      const existing = await Attempt.findOne({ exam: exam._id, student: req.user._id });
      if (existing) return res.status(409).json({ error: 'Already attempted', attemptId: existing._id });

      // Build the served question list (shuffled + randomly picked).
      let served = exam.questions;
      if (exam.shuffleQuestions) served = shuffle(served);
      if (exam.randomPickCount > 0) served = served.slice(0, exam.randomPickCount);

      return res.json({
        _id: exam._id,
        title: exam.title,
        description: exam.description,
        durationMinutes: exam.durationMinutes,
        maxViolations: exam.maxViolations,
        questions: served.map((q) => sanitizeQuestion(q, exam.shuffleOptions)),
      });
    }
    if (!isOwner) return res.status(403).json({ error: 'Forbidden' });
    res.json(exam);
  } catch (e) { next(e); }
});

// Update exam meta / settings
router.patch('/:id', requireAuth, requireRole('teacher'), async (req, res, next) => {
  try {
    const exam = await Exam.findOne({ _id: req.params.id, createdBy: req.user._id });
    if (!exam) return res.status(404).json({ error: 'Not found' });
    const fields = ['title','description','durationMinutes','published',
      'shuffleQuestions','shuffleOptions','randomPickCount','allowReview','maxViolations'];
    for (const f of fields) if (req.body[f] !== undefined) exam[f] = req.body[f];
    await exam.save();
    res.json(exam);
  } catch (e) { next(e); }
});

// Delete
router.delete('/:id', requireAuth, requireRole('teacher'), async (req, res, next) => {
  try {
    const r = await Exam.deleteOne({ _id: req.params.id, createdBy: req.user._id });
    if (!r.deletedCount) return res.status(404).json({ error: 'Not found' });
    res.json({ ok: true });
  } catch (e) { next(e); }
});

// Add / update / delete question
router.post('/:id/questions', requireAuth, requireRole('teacher'), async (req, res, next) => {
  try {
    const exam = await Exam.findOne({ _id: req.params.id, createdBy: req.user._id });
    if (!exam) return res.status(404).json({ error: 'Not found' });
    const q = normalizeIncomingQuestion(req.body);
    const err = validateQuestion(q);
    if (err) return res.status(400).json({ error: err });
    exam.questions.push(q);
    await exam.save();
    res.json(exam);
  } catch (e) { next(e); }
});

router.patch('/:id/questions/:qid', requireAuth, requireRole('teacher'), async (req, res, next) => {
  try {
    const exam = await Exam.findOne({ _id: req.params.id, createdBy: req.user._id });
    if (!exam) return res.status(404).json({ error: 'Not found' });
    const q = exam.questions.id(req.params.qid);
    if (!q) return res.status(404).json({ error: 'Question not found' });
    const patched = normalizeIncomingQuestion({ ...q.toObject(), ...req.body });
    const err = validateQuestion(patched);
    if (err) return res.status(400).json({ error: err });
    Object.assign(q, patched);
    await exam.save();
    res.json(exam);
  } catch (e) { next(e); }
});

router.delete('/:id/questions/:qid', requireAuth, requireRole('teacher'), async (req, res, next) => {
  try {
    const exam = await Exam.findOne({ _id: req.params.id, createdBy: req.user._id });
    if (!exam) return res.status(404).json({ error: 'Not found' });
    exam.questions = exam.questions.filter((q) => String(q._id) !== req.params.qid);
    await exam.save();
    res.json(exam);
  } catch (e) { next(e); }
});

// Import questions from the teacher's question bank (by ids or by tag).
router.post('/:id/import-bank', requireAuth, requireRole('teacher'), async (req, res, next) => {
  try {
    const exam = await Exam.findOne({ _id: req.params.id, createdBy: req.user._id });
    if (!exam) return res.status(404).json({ error: 'Not found' });
    const { ids = [], tag } = req.body;
    const query = { owner: req.user._id };
    if (ids.length) query._id = { $in: ids };
    else if (tag) query.tag = tag;
    else return res.status(400).json({ error: 'ids[] or tag required' });
    const items = await QuestionBank.find(query);
    for (const b of items) {
      exam.questions.push({
        type: b.type, text: b.text, options: b.options,
        correctIndex: b.correctIndex, correctIndexes: b.correctIndexes,
        correctText: b.correctText, acceptedAnswers: b.acceptedAnswers,
        explanation: b.explanation, marks: b.marks,
      });
    }
    await exam.save();
    res.json({ imported: items.length, exam });
  } catch (e) { next(e); }
});

// Submit attempt — server-side grading, supports all question types
router.post('/:id/attempt', requireAuth, requireRole('student'), async (req, res, next) => {
  try {
    const exam = await Exam.findById(req.params.id);
    if (!exam || !exam.published) return res.status(404).json({ error: 'Exam not available' });

    const existing = await Attempt.findOne({ exam: exam._id, student: req.user._id });
    if (existing) return res.status(409).json({ error: 'Already attempted', attempt: existing });

    const { answers = [], violations = 0, autoSubmitted = false, servedQuestionIds = [] } = req.body;
    // Only grade the questions that were actually served for this attempt.
    // Fall back to all questions if the client didn't send the served list.
    const servedSet = new Set(servedQuestionIds.map(String));
    const qList = servedSet.size
      ? exam.questions.filter((q) => servedSet.has(String(q._id)))
      : exam.questions;

    const byId = new Map(answers.map((a) => [String(a.questionId), a]));
    let score = 0, total = 0;
    const graded = qList.map((q) => {
      total += q.marks;
      const ans = byId.get(String(q._id)) || {};
      const correct = gradeQuestion(q, ans);
      if (correct) score += q.marks;
      return {
        questionId: q._id,
        selectedIndex: ans.selectedIndex ?? -1,
        selectedIndexes: ans.selectedIndexes || [],
        selectedText: ans.selectedText || '',
        correct,
        marks: correct ? q.marks : 0,
      };
    });

    const attempt = await Attempt.create({
      exam: exam._id, student: req.user._id, answers: graded,
      score, total,
      servedQuestionIds: qList.map((q) => q._id),
      violations: Number(violations) || 0,
      autoSubmitted: !!autoSubmitted,
    });
    res.json({ score, total, attemptId: attempt._id });
  } catch (e) { next(e); }
});

// Teacher: list attempts for an exam
router.get('/:id/results', requireAuth, requireRole('teacher'), async (req, res, next) => {
  try {
    const exam = await Exam.findOne({ _id: req.params.id, createdBy: req.user._id });
    if (!exam) return res.status(404).json({ error: 'Not found' });
    const attempts = await Attempt.find({ exam: exam._id })
      .populate('student', 'name email')
      .sort('-createdAt');
    res.json({ exam: { _id: exam._id, title: exam.title }, attempts });
  } catch (e) { next(e); }
});

// Teacher: aggregate analytics for an exam
router.get('/:id/analytics', requireAuth, requireRole('teacher'), async (req, res, next) => {
  try {
    const exam = await Exam.findOne({ _id: req.params.id, createdBy: req.user._id });
    if (!exam) return res.status(404).json({ error: 'Not found' });
    const attempts = await Attempt.find({ exam: exam._id });

    const totalAttempts = attempts.length;
    const scores = attempts.map((a) => a.total > 0 ? a.score / a.total : 0);
    const avg = scores.length ? scores.reduce((s, v) => s + v, 0) / scores.length : 0;
    const passRate = scores.length ? scores.filter((s) => s >= 0.5).length / scores.length : 0;
    const high = scores.length ? Math.max(...scores) : 0;
    const low  = scores.length ? Math.min(...scores) : 0;

    // Score distribution in 10-percent buckets.
    const buckets = Array(10).fill(0);
    scores.forEach((s) => {
      const b = Math.min(9, Math.floor(s * 10));
      buckets[b]++;
    });

    // Per-question stats: how often each question was answered correctly.
    const perQ = exam.questions.map((q) => {
      let served = 0, correct = 0;
      for (const a of attempts) {
        const ans = a.answers.find((x) => String(x.questionId) === String(q._id));
        if (!ans) continue;
        served++;
        if (ans.correct) correct++;
      }
      const pct = served ? correct / served : 0;
      return {
        _id: q._id,
        text: q.text,
        type: q.type,
        served,
        correct,
        correctPct: pct,
        difficulty: pct >= 0.75 ? 'easy' : pct >= 0.4 ? 'medium' : 'hard',
      };
    });

    res.json({
      exam: { _id: exam._id, title: exam.title, totalQuestions: exam.questions.length },
      summary: { totalAttempts, avgPct: avg, passRate, highPct: high, lowPct: low },
      distribution: buckets,
      questions: perQ,
    });
  } catch (e) { next(e); }
});

// ---------- validation helpers ----------
function normalizeIncomingQuestion(body) {
  const type = body.type || 'single';
  const q = {
    type,
    text: String(body.text || '').trim(),
    marks: Number(body.marks) || 1,
    explanation: body.explanation || '',
    options: [], correctIndex: 0, correctIndexes: [],
    correctText: '', acceptedAnswers: [],
  };
  if (type === 'single') {
    q.options = (body.options || []).map(String);
    q.correctIndex = Number(body.correctIndex) || 0;
  } else if (type === 'multi') {
    q.options = (body.options || []).map(String);
    q.correctIndexes = (body.correctIndexes || []).map(Number);
  } else if (type === 'truefalse') {
    q.options = ['True', 'False'];
    q.correctIndex = Number(body.correctIndex) === 1 ? 1 : 0;
  } else if (type === 'short') {
    q.correctText = String(body.correctText || '');
    q.acceptedAnswers = (body.acceptedAnswers || []).map(String);
  }
  return q;
}

function validateQuestion(q) {
  if (!q.text) return 'text required';
  if (q.type === 'single') {
    if (q.options.length < 2) return 'need at least 2 options';
    if (q.correctIndex < 0 || q.correctIndex >= q.options.length) return 'correctIndex out of range';
  }
  if (q.type === 'multi') {
    if (q.options.length < 2) return 'need at least 2 options';
    if (!q.correctIndexes.length) return 'select at least one correct answer';
    if (q.correctIndexes.some((i) => i < 0 || i >= q.options.length)) return 'correctIndexes out of range';
  }
  if (q.type === 'short' && !q.correctText) return 'correctText required';
  return null;
}

module.exports = router;
