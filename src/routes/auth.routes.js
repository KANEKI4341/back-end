import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { db } from "../db.js";
import { validarRegistro, validarLogin, hayErrores } from "../validaciones.js";

const router = Router();

// POST /auth/registro - Registrar un usuario nuevo
router.post("/registro", async (req, res) => {
  try {
    const errores = validarRegistro(req.body ?? {});
    if (hayErrores(errores)) {
      return res.status(400).json({ error: "Datos inválidos.", errores });
    }

    const email = req.body.email.trim().toLowerCase();
    const hash = await bcrypt.hash(req.body.password, 10);

    // El primer usuario que se registra queda como administrador
    const [conteo] = await db.query("SELECT COUNT(*) AS total FROM usuarios");
    const rol = conteo[0].total === 0 ? "admin" : "usuario";

    const [resultado] = await db.query(
      "INSERT INTO usuarios (email, password, rol) VALUES (?, ?, ?)",
      [email, hash, rol]
    );

    res.status(201).json({
      mensaje: "Usuario registrado correctamente.",
      id: resultado.insertId,
      email,
      rol,
    });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(400).json({
        error: "Datos inválidos.",
        errores: { email: "Este correo ya está registrado." },
      });
    }

    console.error(error.message);
    res.status(500).json({ error: "Error en el servidor." });
  }
});

// POST /auth/login - Iniciar sesión y recibir un token JWT
router.post("/login", async (req, res) => {
  try {
    const errores = validarLogin(req.body ?? {});
    if (hayErrores(errores)) {
      return res.status(400).json({ error: "Datos inválidos.", errores });
    }

    const email = req.body.email.trim().toLowerCase();
    const [filas] = await db.query("SELECT * FROM usuarios WHERE email = ?", [
      email,
    ]);

    if (filas.length === 0) {
      return res.status(401).json({ error: "Correo o contraseña incorrectos." });
    }

    const usuario = filas[0];
    const coincide = await bcrypt.compare(req.body.password, usuario.password);

    if (!coincide) {
      return res.status(401).json({ error: "Correo o contraseña incorrectos." });
    }

    const token = jwt.sign(
      { id: usuario.id, email: usuario.email, rol: usuario.rol },
      process.env.JWT_SECRET,
      { expiresIn: "1h" }
    );

    res.status(200).json({
      token,
      usuario: { id: usuario.id, email: usuario.email, rol: usuario.rol },
    });
  } catch (error) {
    console.error(error.message);
    res.status(500).json({ error: "Error en el servidor." });
  }
});

export default router;
