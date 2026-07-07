const router = require('express').Router();
const QuestionBank = require('../models/QuestionBank');
const { requireAuth, requireRole } = require('../middleware/auth');

// -------- Student-facing practice endpoints (any authenticated user) --------
// A question is "public" unless a teacher explicitly marks it private
// (isPublic === false). This treats legacy rows (field missing) as public,
// so questions saved before the isPublic field existed still show up.
const publicFilter = { isPublic: { $ne: false } };

// Distinct tag list from public questions
router.get('/practice/tags', requireAuth, async (_req, res, next) => {
  try {
    const tags = await QuestionBank.distinct('tag', publicFilter);
    res.json(tags.filter(Boolean).sort());
  } catch (e) { next(e); }
});

// Public questions, optional ?tag=, optional ?limit=
router.get('/practice', requireAuth, async (req, res, next) => {
  try {
    const filter = { ...publicFilter };
    if (req.query.tag) filter.tag = req.query.tag;
    const limit = Math.min(Number(req.query.limit) || 50, 100);
    const items = await QuestionBank.find(filter).sort('-createdAt').limit(limit);
    res.json(items);
  } catch (e) { next(e); }
});

// -------- Teacher-owned bank management --------

router.get('/', requireAuth, requireRole('teacher'), async (req, res, next) => {
  try {
    const filter = { owner: req.user._id };
    if (req.query.tag) filter.tag = req.query.tag;
    const items = await QuestionBank.find(filter).sort('-createdAt');
    res.json(items);
  } catch (e) { next(e); }
});

router.post('/', requireAuth, requireRole('teacher'), async (req, res, next) => {
  try {
    const doc = await QuestionBank.create({ ...req.body, owner: req.user._id });
    res.json(doc);
  } catch (e) { next(e); }
});

router.patch('/:id', requireAuth, requireRole('teacher'), async (req, res, next) => {
  try {
    const doc = await QuestionBank.findOneAndUpdate(
      { _id: req.params.id, owner: req.user._id },
      { $set: req.body },
      { new: true }
    );
    if (!doc) return res.status(404).json({ error: 'Not found' });
    res.json(doc);
  } catch (e) { next(e); }
});

router.delete('/:id', requireAuth, requireRole('teacher'), async (req, res, next) => {
  try {
    const r = await QuestionBank.deleteOne({ _id: req.params.id, owner: req.user._id });
    if (!r.deletedCount) return res.status(404).json({ error: 'Not found' });
    res.json({ ok: true });
  } catch (e) { next(e); }
});

module.exports = router;
