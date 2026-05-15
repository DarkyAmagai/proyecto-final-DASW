const express = require("express");
const Course = require("../models/Course");
const User = require("../models/User");
const { auth, allowRoles } = require("../middleware/auth");
const router = express.Router();
router.use(auth);
router.get("/", async (req, res) => {
  const { q, page = 1, limit = 10 } = req.query;
  const filter = {};
  if (q) {
    filter.$or = [
      { name: { $regex: q, $options: "i" } },
      { code: { $regex: q, $options: "i" } },
      { faculty: { $regex: q, $options: "i" } }
    ];
  }
  if (req.user.role === "profesor") filter.teacher = req.user.id;
  const skip = (page - 1) * limit;
  const courses = await Course.find(filter)
    .populate("teacher", "name email role")
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(Number(limit));
  const total = await Course.countDocuments(filter);
  res.json({
    courses,
    total,
    pages: Math.ceil(total / limit),
    currentPage: Number(page)
  });
});
router.get("/:id", async (req, res) => {
  const course = await Course.findById(req.params.id).populate("teacher", "name email role");
  if (!course) return res.status(404).json({ error: "Curso no encontrado" });
  res.json(course);
});
router.post("/", allowRoles("administrador"), async (req, res) => {
  const { name, code, faculty, teacher } = req.body;
  if (!name || !code || !faculty || !teacher) {
    return res.status(400).json({ error: "name, code, faculty y teacher requeridos" });
  }
  const teacherUser = await User.findById(teacher);
  if (!teacherUser || teacherUser.role !== "profesor") {
    return res.status(400).json({ error: "teacher debe ser usuario con rol profesor" });
  }
  const created = await Course.create({ name, code, faculty, teacher });
  const course = await Course.findById(created._id).populate("teacher", "name email role");
  res.status(201).json(course);
});
router.put("/:id", allowRoles("administrador"), async (req, res) => {
  const { name, code, faculty, teacher } = req.body;
  const update = {};
  if (name) update.name = name;
  if (code) update.code = code;
  if (faculty) update.faculty = faculty;
  if (teacher) {
    const teacherUser = await User.findById(teacher);
    if (!teacherUser || teacherUser.role !== "profesor") {
      return res.status(400).json({ error: "teacher debe ser usuario con rol profesor" });
    }
    update.teacher = teacher;
  }
  const course = await Course.findByIdAndUpdate(req.params.id, update, {
    new: true,
    runValidators: true
  }).populate("teacher", "name email role");
  if (!course) return res.status(404).json({ error: "Curso no encontrado" });
  res.json(course);
});
router.delete("/:id", allowRoles("administrador"), async (req, res) => {
  const deleted = await Course.findByIdAndDelete(req.params.id);
  if (!deleted) return res.status(404).json({ error: "Curso no encontrado" });
  res.json({ ok: true });
});
module.exports = router;