const express = require("express");
const Course = require("../models/Course");
const Evaluation = require("../models/Evaluation");
const { auth, allowRoles } = require("../middleware/auth");
const router = express.Router();
router.use(auth);
router.get("/", async (req, res) => {
  const { page = 1, limit = 10, teacherId } = req.query;
  const filter = {};
  if (req.user.role === "alumno") filter.student = req.user.id;
  if (req.user.role === "profesor") filter.teacher = req.user.id;
  if (teacherId) filter.teacher = teacherId;
  const skip = (page - 1) * limit;
  const evaluations = await Evaluation.find(filter)
    .populate("course", "name code faculty")
    .populate("teacher", "name email")
    .populate("student", "name email")
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(Number(limit));
  const total = await Evaluation.countDocuments(filter);
  const data = evaluations.map((e) => {
    const avg = e.ratings.reduce((a, b) => a + b, 0) / e.ratings.length;
    return {
      id: e._id,
      course: e.course,
      teacher: e.teacher,
      student: e.student,
      ratings: e.ratings,
      average: Number(avg.toFixed(2)),
      comment: e.comment,
      createdAt: e.createdAt
    };
  });
  res.json({
    evaluations: data,
    total,
    pages: Math.ceil(total / limit),
    currentPage: Number(page)
  });
});
router.get("/:id", async (req, res) => {
  const e = await Evaluation.findById(req.params.id)
    .populate("course", "name code faculty")
    .populate("teacher", "name email")
    .populate("student", "name email");
  if (!e) return res.status(404).json({ error: "Evaluacion no encontrada" });
  const avg = e.ratings.reduce((a, b) => a + b, 0) / e.ratings.length;
  res.json({
    id: e._id,
    course: e.course,
    teacher: e.teacher,
    student: e.student,
    ratings: e.ratings,
    average: Number(avg.toFixed(2)),
    comment: e.comment,
    createdAt: e.createdAt
  });
});
router.post("/", allowRoles("alumno"), async (req, res) => {
  const { courseId, ratings, comment } = req.body;
  if (!courseId || !Array.isArray(ratings) || ratings.length !== 8) {
    return res.status(400).json({ error: "courseId y 8 ratings son requeridos" });
  }
  const course = await Course.findById(courseId);
  if (!course) return res.status(404).json({ error: "Curso no encontrado" });
  const created = await Evaluation.create({
    course: course._id,
    teacher: course.teacher,
    student: req.user.id,
    ratings,
    comment: comment || ""
  });
  const evaluation = await Evaluation.findById(created._id)
    .populate("course", "name code faculty")
    .populate("teacher", "name email")
    .populate("student", "name email");
  const avg = evaluation.ratings.reduce((a, b) => a + b, 0) / evaluation.ratings.length;
  res.status(201).json({
    id: evaluation._id,
    course: evaluation.course,
    teacher: evaluation.teacher,
    student: evaluation.student,
    ratings: evaluation.ratings,
    average: Number(avg.toFixed(2)),
    comment: evaluation.comment,
    createdAt: evaluation.createdAt
  });
});
module.exports = router;