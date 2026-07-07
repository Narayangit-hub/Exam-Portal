const mongoose = require('mongoose');

// Teacher-owned pool of reusable questions. Shape mirrors an exam question.
const bankSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tag: { type: String, default: '', index: true },
    type: { type: String, enum: ['single', 'multi', 'truefalse', 'short'], default: 'single' },
    text: { type: String, required: true },
    options: { type: [String], default: [] },
    correctIndex: { type: Number, default: 0 },
    correctIndexes: { type: [Number], default: [] },
    correctText: { type: String, default: '' },
    acceptedAnswers: { type: [String], default: [] },
    explanation: { type: String, default: '' },
    marks: { type: Number, default: 1 },
    isPublic: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('QuestionBank', bankSchema);
