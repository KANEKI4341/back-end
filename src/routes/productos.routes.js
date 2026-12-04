import { Router } from "express";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import multer from "multer";
import { db } from "../db.js";
import { verificarToken, soloAdmin } from "../middlewares/auth.middleware.js";
import {
  validarProducto,
  validarProductoParcial,
  normalizarProducto,
  hayErrores,
} from "../validaciones.js";

const router = Router();

// Las fotos nuevas se guardan en back-end/uploads/productos (FUERA de la carpeta del front-end,
// para que Live Server no recargue la página al guardar una imagen) y se sirven en /uploads/productos/...
const carpetaFotos = fileURLToPath(
  new URL("../../uploads/productos/", import.meta.url)
);
const RUTA_PUBLICA = "/uploads/productos/";

// Solo se borran del disco archivos con esta forma (los que crea esta API). Las fotos de ejemplo
// (assets/img/...) y cualquier otra ruta nunca se tocan.
const FOTO_SUBIDA = /^\/uploads\/productos\/[0-9a-f-]+\.(jpg|png|webp|gif)$/i;

// La imagen llega en memoria (multipart/form-data, campo "foto") junto con los datos del producto.
// Si la petición es JSON normal (por ejemplo desde Postman), multer simplemente la deja pasar.
const cargaFoto = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
});

// ---------- Ayudas para las fotos ----------
function detectarFormatoImagen(buffer) {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { extension: "jpg" };
  }

  if (
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return { extension: "png" };
  }

  if (
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return { extension: "webp" };
  }

  if (
    buffer.length >= 6 &&
    (buffer.toString("ascii", 0, 6) === "GIF87a" || buffer.toString("ascii", 0, 6) === "GIF89a")
  ) {
    return { extension: "gif" };
  }

  return null;
}

// Revisa el archivo que llegó (si llegó). Devuelve { formato } o { error }
function revisarArchivo(archivo) {
  if (!archivo) return { formato: null };

  if (archivo.size === 0) {
    return { error: "El archivo de imagen está vacío." };
  }

  const formato = detectarFormatoImagen(archivo.buffer);
  if (!formato) {
    return { error: "El archivo debe ser una imagen JPG, PNG, WebP o GIF válida." };
  }

  return { formato };
}

// Guarda la imagen en el disco y devuelve la ruta que se guarda en la columna foto
async function guardarFoto(buffer, formato) {
  const nombre = `${randomUUID()}.${formato.extension}`;
  await mkdir(carpetaFotos, { recursive: true });
  await writeFile(path.join(carpetaFotos, nombre), buffer, { flag: "wx" });
  return RUTA_PUBLICA + nombre;
}

async function borrarArchivo(foto) {
  if (!FOTO_SUBIDA.test(foto ?? "")) return;

  try {
    await unlink(path.join(carpetaFotos, path.basename(foto)));
  } catch (error) {
    // Si el archivo ya no existe no pasa nada
  }
}

// Borra el archivo de una foto subida solo si ya ningún producto la usa
async function borrarFotoSiNadieLaUsa(foto) {
  if (!FOTO_SUBIDA.test(foto ?? "")) return;

  try {
    const [filas] = await db.query(
      "SELECT COUNT(*) AS total FROM productos WHERE foto = ?",
      [foto]
    );
    if (filas[0].total === 0) await borrarArchivo(foto);
  } catch (error) {
    console.error(error.message);
  }
}

// Revisa el :id de la ruta una sola vez para todos los endpoints que lo usan
router.param("id", (req, res, next, valor) => {
  if (!/^\d+$/.test(valor)) {
    return res.status(400).json({ error: "El id debe ser un número entero." });
  }
  req.productoId = Number(valor);
  next();
});

// Si la referencia ya existe, MySQL lanza ER_DUP_ENTRY
function responderDuplicado(res) {
  return res.status(400).json({
    error: "Datos inválidos.",
    errores: { ref: "Esta referencia ya existe." },
  });
}

// GET /productos - Listar todos
router.get("/", async (req, res) => {
  try {
    const [filas] = await db.query("SELECT * FROM productos ORDER BY id DESC");
    res.status(200).json(filas);
  } catch (error) {
    console.error(error.message);
    res.status(500).json({ error: "Error en la base de datos." });
  }
});

// GET /productos/:id - Consultar uno
router.get("/:id", async (req, res) => {
  try {
    const [filas] = await db.query("SELECT * FROM productos WHERE id = ?", [
      req.productoId,
    ]);

    if (filas.length === 0) {
      return res.status(404).json({ error: "Producto no encontrado." });
    }

    res.status(200).json(filas[0]);
  } catch (error) {
    console.error(error.message);
    res.status(500).json({ error: "Error en la base de datos." });
  }
});

// POST /productos - Crear (requiere token)
// Acepta JSON, o multipart/form-data con los mismos campos + el archivo "foto"
router.post("/", verificarToken, cargaFoto.single("foto"), async (req, res) => {
  let fotoNueva = "";

  try {
    const errores = validarProducto(req.body ?? {});
    const archivo = revisarArchivo(req.file);
    if (archivo.error) errores.foto = archivo.error;

    if (hayErrores(errores)) {
      return res.status(400).json({ error: "Datos inválidos.", errores });
    }

    const p = { foto: "", ...normalizarProducto(req.body) };

    if (req.file) {
      fotoNueva = await guardarFoto(req.file.buffer, archivo.formato);
      p.foto = fotoNueva;
    }

    const [resultado] = await db.query(
      `INSERT INTO productos
        (ref, nombre, descripcion, categoria, marca, talla, color, cantidad, compra, venta, foto)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        p.ref,
        p.nombre,
        p.descripcion,
        p.categoria,
        p.marca,
        p.talla,
        p.color,
        p.cantidad,
        p.compra,
        p.venta,
        p.foto,
      ]
    );

    res.status(201).json({ id: resultado.insertId, ...p });
  } catch (error) {
    await borrarArchivo(fotoNueva); // si no se pudo guardar el producto, no queda la imagen suelta

    if (error.code === "ER_DUP_ENTRY") return responderDuplicado(res);

    console.error(error.message);
    res.status(500).json({ error: "Error en la base de datos." });
  }
});

// PUT /productos/:id - Reemplazar todos los datos (requiere token)
// Acepta JSON, o multipart/form-data con los mismos campos + el archivo "foto"
router.put("/:id", verificarToken, cargaFoto.single("foto"), async (req, res) => {
  let fotoNueva = "";

  try {
    const [filas] = await db.query("SELECT id, foto FROM productos WHERE id = ?", [
      req.productoId,
    ]);

    if (filas.length === 0) {
      return res.status(404).json({ error: "Producto no encontrado." });
    }

    const errores = validarProducto(req.body ?? {});
    const archivo = revisarArchivo(req.file);
    if (archivo.error) errores.foto = archivo.error;

    if (hayErrores(errores)) {
      return res.status(400).json({ error: "Datos inválidos.", errores });
    }

    const p = { foto: "", ...normalizarProducto(req.body) };

    if (req.file) {
      fotoNueva = await guardarFoto(req.file.buffer, archivo.formato);
      p.foto = fotoNueva;
    }

    await db.query(
      `UPDATE productos SET
        ref = ?, nombre = ?, descripcion = ?, categoria = ?, marca = ?, talla = ?,
        color = ?, cantidad = ?, compra = ?, venta = ?, foto = ?
       WHERE id = ?`,
      [
        p.ref,
        p.nombre,
        p.descripcion,
        p.categoria,
        p.marca,
        p.talla,
        p.color,
        p.cantidad,
        p.compra,
        p.venta,
        p.foto,
        req.productoId,
      ]
    );

    // Si la foto cambió o se quitó, la anterior se borra del disco (si nadie más la usa)
    await borrarFotoSiNadieLaUsa(filas[0].foto);

    res.status(200).json({ id: req.productoId, ...p });
  } catch (error) {
    await borrarArchivo(fotoNueva);

    if (error.code === "ER_DUP_ENTRY") return responderDuplicado(res);

    console.error(error.message);
    res.status(500).json({ error: "Error en la base de datos." });
  }
});

// PATCH /productos/:id - Cambiar solo algunos campos (requiere token)
router.patch("/:id", verificarToken, async (req, res) => {
  try {
    const [filas] = await db.query("SELECT * FROM productos WHERE id = ?", [
      req.productoId,
    ]);

    if (filas.length === 0) {
      return res.status(404).json({ error: "Producto no encontrado." });
    }

    const errores = validarProductoParcial(req.body ?? {});
    if (hayErrores(errores)) {
      return res.status(400).json({ error: "Datos inválidos.", errores });
    }

    // Se mezcla lo que ya había con lo que llegó
    const producto = { ...filas[0], ...normalizarProducto(req.body) };

    await db.query(
      `UPDATE productos SET
        ref = ?, nombre = ?, descripcion = ?, categoria = ?, marca = ?, talla = ?,
        color = ?, cantidad = ?, compra = ?, venta = ?, foto = ?
       WHERE id = ?`,
      [
        producto.ref,
        producto.nombre,
        producto.descripcion,
        producto.categoria,
        producto.marca,
        producto.talla,
        producto.color,
        producto.cantidad,
        producto.compra,
        producto.venta,
        producto.foto,
        req.productoId,
      ]
    );

    if (filas[0].foto !== producto.foto) {
      await borrarFotoSiNadieLaUsa(filas[0].foto);
    }

    res.status(200).json(producto);
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") return responderDuplicado(res);

    console.error(error.message);
    res.status(500).json({ error: "Error en la base de datos." });
  }
});

// DELETE /productos/:id - Eliminar (requiere token y rol admin)
router.delete("/:id", verificarToken, soloAdmin, async (req, res) => {
  try {
    const [filas] = await db.query("SELECT foto FROM productos WHERE id = ?", [
      req.productoId,
    ]);

    if (filas.length === 0) {
      return res.status(404).json({ error: "Producto no encontrado." });
    }

    await db.query("DELETE FROM productos WHERE id = ?", [req.productoId]);
    await borrarFotoSiNadieLaUsa(filas[0].foto);

    res.status(204).send();
  } catch (error) {
    console.error(error.message);
    res.status(500).json({ error: "Error en la base de datos." });
  }
});

export default router;
