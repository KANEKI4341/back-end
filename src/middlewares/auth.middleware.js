import jwt from "jsonwebtoken";
import { db } from "../db.js";

// 1. Verifica que llegue un token válido en el encabezado Authorization: Bearer <token>
// 2. Consulta el usuario en la base de datos EN CADA PETICIÓN (Reto 1):
//    el rol que se usa es el actual de la base de datos, no el que dice el token.
export async function verificarToken(req, res, next) {
  const header = req.headers.authorization ?? "";
  const [tipo, token] = header.split(" ");

  if (tipo !== "Bearer" || !token) {
    return res.status(401).json({ error: "Falta el token de acceso." });
  }

  let datosToken;
  try {
    datosToken = jwt.verify(token, process.env.JWT_SECRET);
  } catch (error) {
    return res.status(401).json({ error: "Token inválido o vencido." });
  }

  try {
    const [filas] = await db.query(
      "SELECT id, email, rol FROM usuarios WHERE id = ?",
      [datosToken.id]
    );

    if (filas.length === 0) {
      return res.status(401).json({ error: "El usuario del token ya no existe." });
    }

    req.usuario = filas[0]; // { id, email, rol } tomados de la base de datos
    next();
  } catch (error) {
    console.error(error.message);
    res.status(500).json({ error: "Error en la base de datos." });
  }
}

// Solo deja pasar a los administradores (se usa después de verificarToken)
export function soloAdmin(req, res, next) {
  if (req.usuario?.rol !== "admin") {
    return res
      .status(403)
      .json({ error: "Solo un administrador puede hacer esto." });
  }
  next();
}
