const mongoose = require('mongoose');

const answerSchema = new mongoose.Schema({
  questionId: { type: mongoose.Schema.Types.ObjectId, required: true },
  // one of these will be populated depending on question type:
  selectedIndex: { type: Number, default: -1 },       // single / truefalse
  selectedIndexes: { type: [Number], default: [] },   // multi
  selectedText: { type: String, default: '' },        // short
  correct: { type: Boolean, required: true },
  marks: { type: Number, default: 0 },
});

const attemptSchema = new mongoose.Schema(
  {
    exam: { type: mongoose.Schema.Types.ObjectId, ref: 'Exam', required: true, index: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    answers: [answerSchema],
    score: { type: Number, required: true },
    total: { type: Number, required: true },
    // Which question ids (in what order) were served for this attempt — needed
    // for review mode when the exam uses shuffle/randomPickCount.
    servedQuestionIds: { type: [mongoose.Schema.Types.ObjectId], default: [] },
    violations: { type: Number, default: 0 }, // tab-switch / fullscreen exits
    autoSubmitted: { type: Boolean, default: false },
    submittedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

attemptSchema.index({ exam: 1, student: 1 }, { unique: true });

module.exports = mongoose.model('Attempt', attemptSchema);
