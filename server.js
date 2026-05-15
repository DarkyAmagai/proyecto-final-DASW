const path = require("path");
const express = require("express");
const mongoose = require("mongoose");
const crypto = require("crypto");
require("dotenv").config();
const { auth, allowRoles } = require("./middleware/auth");
const authRoutes = require("./routes/auth");
const userRoutes = require("./routes/users");
const courseRoutes = require("./routes/courses");
const evaluationRoutes = require("./routes/evaluations");
const dashboardRoutes = require("./routes/dashboard");
const User = require("./models/User");
const Course = require("./models/Course");
const Evaluation = require("./models/Evaluation");
const app = express();
const PORT = process.env.PORT || 3000;
const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/teacher_eval_db";
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));
app.get("/api/health", (req, res) => {
  res.json({ ok: true, message: "API running" });
});
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/courses", courseRoutes);
app.use("/api/evaluations", evaluationRoutes);
app.use("/api/dashboard", dashboardRoutes);
if (process.env.NODE_ENV !== "production") {
  app.get("/api/dev/reset-admin", async (req, res) => {
    try {
      const hash = hashPassword("123456");
      await User.findOneAndUpdate(
        { email: "admin@sistema.edu" },
        { passwordHash: hash, role: "administrador", name: "Administrador Sistema" },
        { upsert: true }
      );
      res.json({ ok: true, message: "Admin reset to 123456" });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });
  app.get("/api/dev/mock-users", (req, res) => {
    res.json([
      { role: "alumno", email: "juan.perez@alumno.edu", pass: "123456" },
      { role: "profesor", email: "roberto.martinez@profesor.edu", pass: "123456" },
      { role: "encargado", email: "carlos.ramirez@encargado.edu", pass: "123456" },
      { role: "administrador", email: "admin@sistema.edu", pass: "123456" }
    ]);
  });
}
app.get("/logout", (req, res) => {
  res.clearCookie("token");
  res.redirect("/login.html");
});
app.get("/alumno/dashboard.html", auth, allowRoles("alumno"), (req, res) => {
  res.sendFile(path.join(__dirname, "views/alumno/dashboard.html"));
});
app.get("/alumno/evaluacion.html", auth, allowRoles("alumno"), (req, res) => {
  res.sendFile(path.join(__dirname, "views/alumno/evaluacion.html"));
});
app.get("/profesor/dashboard.html", auth, allowRoles("profesor"), (req, res) => {
  res.sendFile(path.join(__dirname, "views/profesor/dashboard.html"));
});
app.get("/encargado/dashboard.html", auth, allowRoles("encargado", "administrador"), (req, res) => {
  res.sendFile(path.join(__dirname, "views/encargado/dashboard.html"));
});
app.get("/admin/dashboard.html", auth, allowRoles("administrador"), (req, res) => {
  res.sendFile(path.join(__dirname, "views/admin/dashboard.html"));
});
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public/index.html"));
});
app.use((req, res) => {
  if (req.path.startsWith("/api")) return res.status(404).json({ error: "API route no encontrada" });
  res.redirect("/");
});
app.use((err, req, res, next) => {
  if (err?.name === "ValidationError") {
    return res.status(400).json({ error: err.message });
  }
  if (err?.code === 11000) {
    return res.status(409).json({ error: "Valor duplicado, revise campos unicos" });
  }
  console.error("Global Error Handler:", err);
  return res.status(500).json({ error: "Error interno del servidor" });
});
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, "sha512").toString("hex");
  return `${salt}:${hash}`;
}
async function seedIfEmpty() {
  try {
    const allUsers = await User.find({});
    for (const u of allUsers) {
      if (!u.passwordHash || !u.passwordHash.includes(":")) {
        console.log(`Updating legacy hash for: ${u.email}`);
        u.passwordHash = hashPassword("123456");
        await u.save();
      }
    }
    const adminExists = await User.findOne({ email: "admin@sistema.edu" });
    if (adminExists) {
      console.log("Admin user exists and hash is valid. Skipping full seed.");
      return;
    }
    console.log("No admin found. Seeding initial data...");
    const hash = hashPassword("123456");
    const users = await User.insertMany([
      {
        name: "Juan Pérez",
        email: "juan.perez@alumno.edu",
        passwordHash: hash,
        role: "alumno",
        matricula: "A00123456",
        department: "Ingeniería"
      },
      {
        name: "María González",
        email: "maria.gonzalez@alumno.edu",
        passwordHash: hash,
        role: "alumno",
        matricula: "A00123457",
        department: "Ciencias"
      },
      {
        name: "Dr. Roberto Martínez",
        email: "roberto.martinez@profesor.edu",
        passwordHash: hash,
        role: "profesor",
        matricula: "P00111",
        department: "Ingeniería"
      },
      {
        name: "Dra. Ana López",
        email: "ana.lopez@profesor.edu",
        passwordHash: hash,
        role: "profesor",
        matricula: "P00112",
        department: "Matemáticas"
      },
      {
        name: "Mtro. Luis Hernández",
        email: "luis.hernandez@profesor.edu",
        passwordHash: hash,
        role: "profesor",
        matricula: "P00113",
        department: "Humanidades"
      },
      {
        name: "Dra. Patricia Flores",
        email: "patricia.flores@profesor.edu",
        passwordHash: hash,
        role: "profesor",
        matricula: "P00114",
        department: "Ciencias"
      },
      {
        name: "Ing. Carlos Ramírez",
        email: "carlos.ramirez@encargado.edu",
        passwordHash: hash,
        role: "encargado",
        matricula: "E00001",
        department: "Coordinación"
      },
      {
        name: "Administrador Sistema",
        email: "admin@sistema.edu",
        passwordHash: hash,
        role: "administrador",
        matricula: "ADMIN",
        department: "Administración"
      }
    ]);
    const byEmail = new Map(users.map((u) => [u.email, u]));
    const courses = await Course.insertMany([
      {
        name: "Programación I",
        code: "ING-101",
        faculty: "Ingeniería",
        teacher: byEmail.get("roberto.martinez@profesor.edu")._id
      },
      {
        name: "Cálculo Diferencial",
        code: "MAT-201",
        faculty: "Matemáticas",
        teacher: byEmail.get("ana.lopez@profesor.edu")._id
      },
      {
        name: "Ética y Valores",
        code: "HUM-101",
        faculty: "Humanidades",
        teacher: byEmail.get("luis.hernandez@profesor.edu")._id
      },
      {
        name: "Estructuras de Datos",
        code: "ING-202",
        faculty: "Ingeniería",
        teacher: byEmail.get("roberto.martinez@profesor.edu")._id
      },
      {
        name: "Física I",
        code: "CIE-101",
        faculty: "Ciencias",
        teacher: byEmail.get("patricia.flores@profesor.edu")._id
      }
    ]);
    const byCode = new Map(courses.map((c) => [c.code, c]));
    const juan = byEmail.get("juan.perez@alumno.edu");
    await Evaluation.insertMany([
      {
        course: byCode.get("ING-101")._id,
        teacher: byEmail.get("roberto.martinez@profesor.edu")._id,
        student: juan._id,
        ratings: [5, 5, 4, 5, 5, 4, 5, 4],
        comment: "Excelente profesor, explica muy bien los conceptos y siempre está dispuesto a ayudar."
      },
      {
        course: byCode.get("MAT-201")._id,
        teacher: byEmail.get("ana.lopez@profesor.edu")._id,
        student: juan._id,
        ratings: [4, 4, 3, 4, 4, 4, 4, 3],
        comment: "Buen dominio del tema, pero las explicaciones podrían ser más claras."
      },
      {
        course: byCode.get("HUM-101")._id,
        teacher: byEmail.get("luis.hernandez@profesor.edu")._id,
        student: juan._id,
        ratings: [5, 5, 4, 5, 5, 5, 4, 4],
        comment: "Excelente clase, muy interesante y enriquecedora."
      }
    ]);
    console.log("Initial seed data created. Default password: 123456");
  } catch (err) {
    console.error("Seed error:", err.message);
  }
}
async function start() {
  try {
    console.log("Connecting to MongoDB:", MONGO_URI.split("@").pop());
    await mongoose.connect(MONGO_URI);
    console.log("MongoDB connected");
    await seedIfEmpty();
    app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error("Failed to start server:", err.message);
    process.exit(1);
  }
}
start();