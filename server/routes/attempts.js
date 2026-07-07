const router = require('express').Router();
const Attempt = require('../models/Attempt');
const Exam = require('../models/Exam');
const { requireAuth } = require('../middleware/auth');

// Student: my attempts
router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const attempts = await Attempt.find({ student: req.user._id })
      .populate('exam', 'title durationMinutes allowReview')
      .sort('-createdAt');
    res.json(attempts);
  } catch (e) { next(e); }
});

// Review a single attempt — student sees own, teacher sees own exam's attempts.
router.get('/:id/review', requireAuth, async (req, res, next) => {
  try {
    const attempt = await Attempt.findById(req.params.id).populate('exam');
    if (!attempt) return res.status(404).json({ error: 'Not found' });
    const exam = attempt.exam;

    const isStudent = String(attempt.student) === String(req.user._id);
    const isOwner = String(exam.createdBy) === String(req.user._id);
    if (!isStudent && !isOwner) return res.status(403).json({ error: 'Forbidden' });
    if (isStudent && !exam.allowReview) return res.status(403).json({ error: 'Review disabled' });

    // Only include questions that were served in this attempt.
    const servedIds = new Set(attempt.servedQuestionIds.map(String));
    const questions = exam.questions
      .filter((q) => !servedIds.size || servedIds.has(String(q._id)))
      .map((q) => ({
        _id: q._id,
        type: q.type,
        text: q.text,
        options: q.type === 'truefalse' ? ['True','False'] : q.options,
        correctIndex: q.correctIndex,
        correctIndexes: q.correctIndexes,
        correctText: q.correctText,
        explanation: q.explanation,
        marks: q.marks,
      }));

    res.json({
      exam: { _id: exam._id, title: exam.title },
      attempt: {
        _id: attempt._id, score: attempt.score, total: attempt.total,
        violations: attempt.violations, autoSubmitted: attempt.autoSubmitted,
        answers: attempt.answers, submittedAt: attempt.submittedAt,
      },
      questions,
    });
  } catch (e) { next(e); }
});

module.exports = router;
