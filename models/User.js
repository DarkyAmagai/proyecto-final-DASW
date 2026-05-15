const mongoose = require("mongoose");
const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    matricula: { type: String, trim: true, uppercase: true },
    department: { type: String, trim: true },
    role: {
      type: String,
      enum: ["alumno", "profesor", "encargado", "administrador"],
      required: true
    }
  },
  { timestamps: true }
);
module.exports = mongoose.model("User", userSchema);