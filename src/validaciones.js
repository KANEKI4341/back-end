// Cada función devuelve un OBJETO con un mensaje por cada campo que tenga error.
// Si todo está bien, devuelve un objeto vacío: {}
// Ejemplo de error: { ref: "La referencia es obligatoria.", talla: "La talla debe estar entre 35 y 45." }

const CAMPOS_PRODUCTO = [
  "ref",
  "nombre",
  "descripcion",
  "categoria",
  "marca",
  "talla",
  "color",
  "cantidad",
  "compra",
  "venta",
  "foto",
];

const CAMPOS_NUMERICOS = ["talla", "cantidad", "compra", "venta"];

// ---------- Ayudas ----------
function vacio(valor) {
  return (
    valor === undefined ||
    valor === null ||
    (typeof valor === "string" && valor.trim() === "")
  );
}

// Acepta 38 o "38" (el formulario del navegador a veces manda texto)
function aNumero(valor) {
  if (typeof valor === "number") return valor;
  if (typeof valor === "string" && valor.trim() !== "") return Number(valor);
  return NaN;
}

function texto(mensajeVacio, max, mensajeMax) {
  return (valor) => {
    if (vacio(valor)) return mensajeVacio;
    if (typeof valor !== "string") return "Debe ser un texto.";
    if (valor.trim().length > max) return mensajeMax;
    return null;
  };
}

function entero(mensajeVacio, min, max, mensajeRango) {
  return (valor) => {
    if (vacio(valor)) return mensajeVacio;
    const numero = aNumero(valor);
    if (!Number.isInteger(numero)) return "Debe ser un número entero.";
    if (numero < min || numero > max) return mensajeRango;
    return null;
  };
}

function precio(mensajeVacio) {
  return (valor) => {
    if (vacio(valor)) return mensajeVacio;
    const numero = aNumero(valor);
    if (!Number.isFinite(numero)) return "Debe ser un número.";
    if (numero <= 0) return "Debe ser mayor que $ 0 COP.";
    if (numero > 99999999) return "El valor es demasiado alto.";
    return null;
  };
}

// ---------- Reglas por campo de producto ----------
const reglasProducto = {
  ref: texto(
    "La referencia es obligatoria.",
    30,
    "La referencia no puede superar 30 caracteres."
  ),
  nombre: texto(
    "El nombre es obligatorio.",
    100,
    "El nombre no puede superar 100 caracteres."
  ),
  descripcion: texto(
    "La descripción es obligatoria.",
    255,
    "La descripción no puede superar 255 caracteres."
  ),
  categoria: texto(
    "Selecciona una categoría.",
    50,
    "La categoría no puede superar 50 caracteres."
  ),
  marca: texto(
    "Selecciona una marca.",
    50,
    "La marca no puede superar 50 caracteres."
  ),
  talla: entero(
    "La talla es obligatoria.",
    35,
    45,
    "La talla debe estar entre 35 y 45."
  ),
  color: texto(
    "El color es obligatorio.",
    50,
    "El color no puede superar 50 caracteres."
  ),
  cantidad: entero(
    "La cantidad es obligatoria.",
    0,
    1000000,
    "La cantidad debe ser 0 o mayor."
  ),
  compra: precio("El precio de compra es obligatorio."),
  venta: precio("El precio de venta es obligatorio."),
  // La foto es opcional
  foto: (valor) => {
    if (vacio(valor)) return null;
    if (typeof valor !== "string") return "La foto debe ser un texto.";
    if (valor.trim().length > 255) return "La ruta de la foto es demasiado larga.";
    return null;
  },
};

function revisarCampos(datos, campos) {
  const errores = {};
  for (const campo of campos) {
    const mensaje = reglasProducto[campo](datos[campo]);
    if (mensaje) errores[campo] = mensaje;
  }
  return errores;
}

// ---------- Productos ----------

// POST y PUT: se revisan todos los campos
export function validarProducto(datos = {}) {
  return revisarCampos(datos, CAMPOS_PRODUCTO);
}

// PATCH: solo se revisan los campos que llegaron
export function validarProductoParcial(datos = {}) {
  const enviados = CAMPOS_PRODUCTO.filter((campo) => datos[campo] !== undefined);

  if (enviados.length === 0) {
    return { general: "Envía al menos un campo para actualizar." };
  }

  return revisarCampos(datos, enviados);
}

// Deja los datos listos para guardar: textos sin espacios y números como número
export function normalizarProducto(datos = {}) {
  const limpio = {};

  for (const campo of CAMPOS_PRODUCTO) {
    let valor = datos[campo];
    if (valor === undefined) continue;

    if (CAMPOS_NUMERICOS.includes(campo)) {
      valor = aNumero(valor);
    } else if (typeof valor === "string") {
      valor = valor.trim();
    }

    if (campo === "foto" && vacio(valor)) valor = "";

    limpio[campo] = valor;
  }

  return limpio;
}

// ---------- Usuarios ----------
const FORMATO_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validarRegistro(datos = {}) {
  const errores = {};
  const { email, password } = datos;

  if (vacio(email)) {
    errores.email = "El correo es obligatorio.";
  } else if (typeof email !== "string" || !FORMATO_CORREO.test(email.trim())) {
    errores.email = "El correo no es válido.";
  } else if (email.trim().length > 100) {
    errores.email = "El correo no puede superar 100 caracteres.";
  }

  if (vacio(password)) {
    errores.password = "La contraseña es obligatoria.";
  } else if (typeof password !== "string" || password.length < 6) {
    errores.password = "La contraseña debe tener al menos 6 caracteres.";
  } else if (password.length > 72) {
    errores.password = "La contraseña no puede superar 72 caracteres.";
  }

  return errores;
}

export function validarLogin(datos = {}) {
  const errores = {};
  const { email, password } = datos;

  if (vacio(email) || typeof email !== "string") {
    errores.email = "El correo es obligatorio.";
  }

  if (vacio(password) || typeof password !== "string") {
    errores.password = "La contraseña es obligatoria.";
  }

  return errores;
}

// Ayuda para las rutas: ¿hay algún error?
export function hayErrores(errores) {
  return Object.keys(errores).length > 0;
}
