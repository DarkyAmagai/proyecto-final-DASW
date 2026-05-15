const express = require("express");
const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const router = express.Router();
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, "sha512").toString("hex");
  return `${salt}:${hash}`;
}
function verifyPassword(password, storedPassword) {
  const [salt, originalHash] = storedPassword.split(":");
  if (!salt || !originalHash) return false;
  const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, "sha512").toString("hex");
  return hash === originalHash;
}
function issueToken(user) {
  return jwt.sign(
    {
      id: user._id.toString(),
      role: user.role,
      name: user.name,
      email: user.email,
      matricula: user.matricula || ""
    },
    process.env.JWT_SECRET,
    { expiresIn: "8h" }
  );
}
function generateCode(role) {
  const prefixes = {
    alumno: "A",
    profesor: "P",
    encargado: "E",
    administrador: "ADMIN"
  };
  return `${prefixes[role] || "U"}${Math.floor(10000 + Math.random() * 89999)}`;
}
router.post("/register", async (req, res) => {
  const { name, email, password, matricula, department } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ error: "name, email y password son requeridos" });
  }
  if (password.length < 6) return res.status(400).json({ error: "Password minimo 6 caracteres" });

  const exists = await User.findOne({ email: email.toLowerCase().trim() });
  if (exists) return res.status(409).json({ error: "Email ya registrado" });

  const role = "alumno";
  const passwordHash = hashPassword(password);
  const user = await User.create({
    name: name.trim(),
    email: email.toLowerCase().trim(),
    passwordHash,
    role,
    matricula: (matricula || generateCode(role)).trim().toUpperCase(),
    department: (department || "").trim()
  });
  const token = issueToken(user);
  res.cookie("token", token, { httpOnly: false, maxAge: 86400000 });
  res.json({
    token,
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      matricula: user.matricula || "",
      department: user.department || ""
    }
  });
});
router.post("/login", async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: "Email y password requeridos" });
  const user = await User.findOne({ email: email.toLowerCase().trim() });
  if (!user) {
    console.log(`Login failed: user not found (${email})`);
    return res.status(401).json({ error: "Credenciales invalidas" });
  }
  const ok = verifyPassword(password, user.passwordHash);
  if (!ok) {
    console.log(`Login failed: password mismatch for ${email}. Hash format: ${user.passwordHash.includes(":") ? "new" : "legacy"}`);
    return res.status(401).json({ error: "Credenciales invalidas" });
  }
  const token = issueToken(user);
  res.cookie("token", token, { httpOnly: false, maxAge: 86400000 });
  res.json({
    token,
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      matricula: user.matricula || "",
      department: user.department || ""
    }
  });
});
module.exports = router;