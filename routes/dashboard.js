const express = require("express");
const Evaluation = require("../models/Evaluation");
const User = require("../models/User");
const Course = require("../models/Course");
const { auth, allowRoles } = require("../middleware/auth");
const router = express.Router();
router.use(auth);
router.get("/me", async (req, res) => {
  if (req.user.role === "profesor") {
    const [evals, courses] = await Promise.all([
      Evaluation.find({ teacher: req.user.id }).populate("course", "name code"),
      Course.find({ teacher: req.user.id })
    ]);
    const total = evals.length;
    const avg = total
      ? evals.reduce((sum, e) => sum + e.ratings.reduce((a, b) => a + b, 0) / e.ratings.length, 0) / total
      : 0;
    const courseScores = courses.map((course) => {
      const courseEvals = evals.filter((e) => String(e.course?._id) === String(course._id));
      const cAvg = courseEvals.length
        ? courseEvals.reduce((sum, e) => sum + e.ratings.reduce((a, b) => a + b, 0) / e.ratings.length, 0) / courseEvals.length
        : 0;
      return {
        courseId: course._id,
        name: course.name,
        code: course.code,
        evaluations: courseEvals.length,
        average: Number(cAvg.toFixed(2))
      };
    });
    return res.json({
      totalEvaluations: total,
      averageScore: Number(avg.toFixed(2)),
      totalCourses: courses.length,
      satisfaction: Number(((avg / 5) * 100).toFixed(0)),
      courseScores
    });
  }
  if (req.user.role === "alumno") {
    const [courses, evaluations] = await Promise.all([
      Course.find().populate("teacher", "name"),
      Evaluation.find({ student: req.user.id }).populate("course", "name code")
    ]);
    const doneIds = new Set(evaluations.map((e) => String(e.course?._id || e.course)));
    return res.json({
      submittedEvaluations: evaluations.length,
      totalCourses: courses.length,
      pendingEvaluations: Math.max(courses.length - evaluations.length, 0),
      evaluatedCourseIds: [...doneIds]
    });
  }
  const [users, courses, evals] = await Promise.all([
    User.find().select("-passwordHash"),
    Course.find().populate("teacher", "name"),
    Evaluation.find().populate("teacher", "name").populate("course", "name code")
  ]);
  const totalUsers = users.length;
  const totalTeachers = users.filter((u) => u.role === "profesor").length;
  const totalCourses = courses.length;
  const distribution = {
    administradores: users.filter((u) => u.role === "administrador").length,
    encargados: users.filter((u) => u.role === "encargado").length,
    profesores: users.filter((u) => u.role === "profesor").length,
    alumnos: users.filter((u) => u.role === "alumno").length
  };
  const teacherCourseCount = new Map();
  for (const c of courses) {
    const key = String(c.teacher?._id || "");
    teacherCourseCount.set(key, (teacherCourseCount.get(key) || 0) + 1);
  }
  const teacherMap = new Map();
  for (const u of users.filter((u) => u.role === "profesor")) {
    teacherMap.set(String(u._id), {
      teacherId: String(u._id),
      teacherName: u.name,
      matricula: u.matricula || "",
      department: u.department || "",
      total: 0,
      sum: 0,
      courses: teacherCourseCount.get(String(u._id)) || 0
    });
  }
  for (const e of evals) {
    const tId = e.teacher?._id?.toString();
    if (!tId) continue;
    if (!teacherMap.has(tId)) {
      teacherMap.set(tId, {
        teacherId: tId,
        teacherName: e.teacher.name,
        matricula: "",
        department: "",
        total: 0,
        sum: 0,
        courses: teacherCourseCount.get(tId) || 0
      });
    }
    const avg = e.ratings.reduce((a, b) => a + b, 0) / e.ratings.length;
    const entry = teacherMap.get(tId);
    entry.total += 1;
    entry.sum += avg;
  }
  const teacherDetails = [...teacherMap.values()]
    .map((x) => {
      const average = x.total ? Number((x.sum / x.total).toFixed(2)) : 0;
      let status = "Requiere Atención";
      if (average >= 4.5) status = "Excelente";
      else if (average >= 3.5) status = "Bueno";
      return {
        teacherId: x.teacherId,
        teacherName: x.teacherName,
        matricula: x.matricula,
        department: x.department,
        courses: x.courses,
        evaluations: x.total,
        average,
        status
      };
    })
    .sort((a, b) => b.average - a.average);
  const topTeachers = teacherDetails.slice(0, 5).map((x) => ({
    teacherId: x.teacherId,
    teacherName: x.teacherName,
    total: x.evaluations,
    average: x.average
  }));
  const now = new Date();
  const latest = evals[0]?.createdAt || null;
  const todayCount = evals.filter((e) => {
    const d = new Date(e.createdAt);
    return d.getUTCFullYear() === now.getUTCFullYear() &&
      d.getUTCMonth() === now.getUTCMonth() &&
      d.getUTCDate() === now.getUTCDate();
  }).length;
  const rangeDist = { "1-2.4": 0, "2.5-3.4": 0, "3.5-4.4": 0, "4.5-5": 0 };
  for (const e of evals) {
    const avg = e.ratings.reduce((a, b) => a + b, 0) / e.ratings.length;
    if (avg < 2.5) rangeDist["1-2.4"] += 1;
    else if (avg < 3.5) rangeDist["2.5-3.4"] += 1;
    else if (avg < 4.5) rangeDist["3.5-4.4"] += 1;
    else rangeDist["4.5-5"] += 1;
  }
  const overallAvg = evals.length
    ? evals.reduce((s, e) => s + e.ratings.reduce((a, b) => a + b, 0) / e.ratings.length, 0) / evals.length
    : 0;
  const comments = evals
    .filter((e) => e.comment)
    .map((e) => ({
      id: e._id,
      teacherId: e.teacher?._id?.toString() || "",
      teacherName: e.teacher?.name || "N/A",
      courseName: e.course?.name || "N/A",
      average: Number((e.ratings.reduce((a, b) => a + b, 0) / e.ratings.length).toFixed(2)),
      comment: e.comment,
      createdAt: e.createdAt
    }))
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  return res.json({
    totalUsers,
    totalTeachers,
    totalCourses,
    totalEvaluations: evals.length,
    averageScore: Number(overallAvg.toFixed(2)),
    satisfaction: Number(((overallAvg / 5) * 100).toFixed(0)),
    topTeachers,
    teacherDetails,
    distribution,
    activity: {
      latestEvaluationDate: latest,
      evaluationsToday: todayCount,
      systemAverage: Number(overallAvg.toFixed(2))
    },
    rangeDistribution: rangeDist,
    comments
  });
});
router.get("/teacher/:id", allowRoles("encargado", "administrador"), async (req, res) => {
  const evals = await Evaluation.find({ teacher: req.params.id })
    .populate("student", "name")
    .populate("course", "name code");
  const total = evals.length;
  const avg = total
    ? evals.reduce((sum, e) => sum + e.ratings.reduce((a, b) => a + b, 0) / e.ratings.length, 0) / total
    : 0;
  res.json({
    totalEvaluations: total,
    averageScore: Number(avg.toFixed(2)),
    comments: evals.map((e) => ({
      id: e._id,
      student: e.student?.name || "N/A",
      course: e.course?.name || "N/A",
      average: Number((e.ratings.reduce((a, b) => a + b, 0) / e.ratings.length).toFixed(2)),
      comment: e.comment || "",
      createdAt: e.createdAt
    }))
  });
});
module.exports = router;