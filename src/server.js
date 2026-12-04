import "dotenv/config";
import express from "express";
import cors from "cors";
import multer from "multer";
import { fileURLToPath } from "node:url";
import authRouter from "./routes/auth.routes.js";
import productosRouter from "./routes/productos.routes.js";

if (!process.env.JWT_SECRET) {
  throw new Error("Falta JWT_SECRET en el archivo .env");
}

const app = express();
const carpetaUploads = fileURLToPath(new URL("../uploads/", import.meta.url));
// Fotos de ejemplo que vienen con el front-end (los productos de ejemplo usan assets/img/...)
const carpetaFotos = fileURLToPath(
  new URL("../../front-end/assets/img/", import.meta.url)
);

app.set("json spaces", 2);

// CORS: permite que la página (otro puerto, por ejemplo :5500) llame a esta API (:3000)
app.use(cors());
app.use(express.json());
app.use(
  "/uploads",
  express.static(carpetaUploads, {
    dotfiles: "deny",
    index: false,
    setHeaders(res) {
      res.setHeader("X-Content-Type-Options", "nosniff");
    },
  })
);
app.use(
  "/assets/img",
  express.static(carpetaFotos, {
    dotfiles: "deny",
    index: false,
    setHeaders(res) {
      res.setHeader("X-Content-Type-Options", "nosniff");
    },
  })
);

app.get("/", (req, res) => {
  res.status(200).json({ mensaje: "API de la zapatería funcionando." });
});

app.use("/auth", authRouter);
app.use("/productos", productosRouter);

// Ruta que no existe
app.use((req, res) => {
  res.status(404).json({ error: "Ruta no encontrada." });
});

// JSON mal escrito en el cuerpo de la petición, u otro error inesperado
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    const mensaje =
      err.code === "LIMIT_FILE_SIZE"
        ? "La imagen no puede superar los 5 MB."
        : err.code === "LIMIT_UNEXPECTED_FILE"
          ? "La imagen debe enviarse en el campo \"foto\"."
          : "No se pudo procesar el archivo enviado.";

    // Mismo formato que las demás validaciones: el mensaje queda debajo del campo "foto"
    return res.status(400).json({ error: "Datos inválidos.", errores: { foto: mensaje } });
  }

  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "El JSON enviado no es válido." });
  }

  console.error(err.message);
  res.status(500).json({ error: "Error en el servidor." });
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Servidor listo en http://localhost:${PORT}`);
});
