const mongoose = require("mongoose");
const evaluationSchema = new mongoose.Schema(
  {
    course: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true },
    teacher: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    ratings: {
      type: [Number],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length === 8 && arr.every((n) => n >= 1 && n <= 5),
        message: "ratings must have 8 values from 1 to 5"
      },
      required: true
    },
    comment: { type: String, trim: true, maxlength: 700 }
  },
  { timestamps: true }
);
evaluationSchema.index({ course: 1, student: 1 }, { unique: true });
module.exports = mongoose.model("Evaluation", evaluationSchema);