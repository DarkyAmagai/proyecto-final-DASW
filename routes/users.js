const express = require("express");
const crypto = require("crypto");
const User = require("../models/User");
const { auth, allowRoles } = require("../middleware/auth");
const router = express.Router();
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, "sha512").toString("hex");
  return `${salt}:${hash}`;
}
router.use(auth);
router.get("/", allowRoles("administrador", "encargado"), async (req, res) => {
  const { role, q, page = 1, limit = 10 } = req.query;
  const filter = {};
  if (role) filter.role = role;
  if (q) {
    filter.$or = [
      { name: { $regex: q, $options: "i" } },
      { email: { $regex: q, $options: "i" } }
    ];
  }
  const skip = (page - 1) * limit;
  const users = await User.find(filter)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(Number(limit))
    .select("-passwordHash");
  const total = await User.countDocuments(filter);
  res.json({
    users,
    total,
    pages: Math.ceil(total / limit),
    currentPage: Number(page)
  });
});
router.get("/:id", allowRoles("administrador", "encargado"), async (req, res) => {
  const user = await User.findById(req.params.id).select("-passwordHash");
  if (!user) return res.status(404).json({ error: "Usuario no encontrado" });
  res.json(user);
});
router.post("/", allowRoles("administrador"), async (req, res) => {
  const { name, email, password, role, matricula, department } = req.body;
  if (!name || !email || !password || !role) {
    return res.status(400).json({ error: "name, email, password, role requeridos" });
  }
  const exists = await User.findOne({ email: email.toLowerCase().trim() });
  if (exists) return res.status(409).json({ error: "Email ya existe" });
  const passwordHash = hashPassword(password);
  const user = await User.create({
    name: name.trim(),
    email: email.toLowerCase().trim(),
    passwordHash,
    role,
    matricula: (matricula || "").trim().toUpperCase(),
    department: (department || "").trim()
  });
  res.status(201).json({
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    matricula: user.matricula || "",
    department: user.department || ""
  });
});
router.put("/:id", allowRoles("administrador"), async (req, res) => {
  const { name, email, role, password, matricula, department } = req.body;
  const update = {};
  if (name) update.name = name.trim();
  if (email) update.email = email.toLowerCase().trim();
  if (role) update.role = role;
  if (matricula !== undefined) update.matricula = String(matricula).trim().toUpperCase();
  if (department !== undefined) update.department = String(department).trim();
  if (password) update.passwordHash = hashPassword(password);
  const user = await User.findByIdAndUpdate(req.params.id, update, {
    new: true,
    runValidators: true
  }).select("-passwordHash");
  if (!user) return res.status(404).json({ error: "Usuario no encontrado" });
  res.json(user);
});
router.delete("/:id", allowRoles("administrador"), async (req, res) => {
  const deleted = await User.findByIdAndDelete(req.params.id);
  if (!deleted) return res.status(404).json({ error: "Usuario no encontrado" });
  res.json({ ok: true });
});
module.exports = router;