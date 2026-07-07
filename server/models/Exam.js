const mongoose = require('mongoose');

// Question types:
//   'single'    - one correct option (correctIndex)
//   'multi'     - multiple correct (correctIndexes[])
//   'truefalse' - options auto = ['True','False'], correctIndex 0|1
//   'short'     - free text; compared case-insensitively to correctText (+acceptedAnswers)
const questionSchema = new mongoose.Schema({
  type: { type: String, enum: ['single', 'multi', 'truefalse', 'short'], default: 'single' },
  text: { type: String, required: true },
  options: { type: [String], default: [] },
  correctIndex: { type: Number, default: 0 },        // single / truefalse
  correctIndexes: { type: [Number], default: [] },   // multi
  correctText: { type: String, default: '' },        // short
  acceptedAnswers: { type: [String], default: [] },  // short (extra accepted strings)
  explanation: { type: String, default: '' },        // shown in review mode
  marks: { type: Number, default: 1 },
});

const examSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    durationMinutes: { type: Number, required: true, min: 1 },
    published: { type: Boolean, default: false },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    questions: [questionSchema],

    // ---- Randomization ----
    shuffleQuestions: { type: Boolean, default: false },
    shuffleOptions: { type: Boolean, default: false },
    randomPickCount: { type: Number, default: 0 }, // 0 = use all questions

    // ---- Anti-cheat / review ----
    allowReview: { type: Boolean, default: true },
    maxViolations: { type: Number, default: 3 }, // 0 = unlimited
  },
  { timestamps: true }
);

module.exports = mongoose.model('Exam', examSchema);
