# API de la Zapatería

API REST hecha con **Node.js + Express** que trabaja con **MySQL** (`mysql2`).
Maneja el recurso **productos** (zapatos) y usuarios con **bcrypt + JWT**.

Este es el repositorio del **back-end**. La página que la consume está en el repositorio `proyecto-front`.

## Requisitos

- Node.js 18 o superior
- MySQL en funcionamiento (XAMPP, MySQL Workbench, etc.)

## Cómo ejecutarla

1. Instala las dependencias:

   ```bash
   npm install
   ```

2. Crea la base de datos y las tablas. Abre `database/zapateria.sql` en MySQL Workbench y ejecútalo, o desde la terminal:

   ```bash
   mysql -u root -p < database/zapateria.sql
   ```

3. Crea tu archivo `.env` copiando `.env.example` y llena tus claves:

   ```
   DB_HOST=localhost
   DB_USER=root
   DB_PASSWORD=tu_clave_de_mysql
   DB_NAME=zapateria
   JWT_SECRET=una_clave_larga_y_secreta
   PORT=3000
   ```

4. Enciende el servidor:

   ```bash
   npm run dev
   ```

   Verás: `Servidor listo en http://localhost:3000`

## Estructura

```
zapateria-api/
├── .env.example                 modelo del archivo .env (el .env real NO se sube)
├── .gitignore
├── package.json
├── database/
│   └── zapateria.sql            crea la base, las tablas productos y usuarios y datos de ejemplo
├── postman/
│   └── API Zapatería.postman_collection.json
├── uploads/
│   └── productos/               imágenes de los productos (las crea la API; no se suben a Git)
└── src/
    ├── server.js                arranca Express, activa CORS y conecta las rutas
    ├── db.js                    conexión a MySQL (pool de mysql2)
    ├── validaciones.js          validaciones: un mensaje por cada campo con error
    ├── middlewares/
    │   └── auth.middleware.js   verificarToken y soloAdmin
    └── routes/
        ├── auth.routes.js       registro y login
        └── productos.routes.js  los 6 endpoints del CRUD
```

## Endpoints

| Método | Ruta | Protegida | Respuestas |
|--------|------|-----------|------------|
| POST | `/auth/registro` | No | 201, 400 |
| POST | `/auth/login` | No | 200, 400, 401 |
| GET | `/productos` | No | 200 |
| GET | `/productos/:id` | No | 200, 400, 404 |
| POST | `/productos` | Token | 201, 400, 401 |
| PUT | `/productos/:id` | Token | 200, 400, 401, 404 |
| PATCH | `/productos/:id` | Token | 200, 400, 401, 404 |
| DELETE | `/productos/:id` | Token + admin | 204, 401, 403, 404 |

El token se envía en el encabezado: `Authorization: Bearer <token>`

## Errores por campo

Cuando los datos llegan mal, la API responde **400** con un mensaje por cada campo:

```json
{
  "error": "Datos inválidos.",
  "errores": {
    "ref": "La referencia es obligatoria.",
    "talla": "La talla debe estar entre 35 y 45."
  }
}
```

La página usa cada clave de `errores` para mostrar el mensaje debajo de su campo.

## Usuarios y roles

- Las contraseñas se guardan cifradas con bcrypt.
- El **primer usuario** que se registra queda como `admin`; los demás como `usuario`.
- Solo un `admin` puede eliminar productos.
- **Reto 1 (rol desde la base de datos):** el middleware `verificarToken` consulta el usuario en MySQL en cada petición, así que si le cambias el rol en la base de datos se aplica de inmediato, aunque el token diga otra cosa.

Para cambiar un rol a mano:

```sql
UPDATE usuarios SET rol = 'admin' WHERE email = 'correo@ejemplo.com';
```

## CORS

`server.js` usa el paquete `cors`, para que la página (que corre en otro puerto, por ejemplo `http://127.0.0.1:5500`) pueda llamar a la API.

## Probar con Postman

Importa `postman/API Zapatería.postman_collection.json`. Ejecuta en orden **Registro**, **Login** (guarda el token automáticamente en la variable `token`) y luego las peticiones de **Productos**. La carpeta **Imágenes (multipart)** prueba crear y reemplazar un producto con imagen: en cada petición, en el campo `foto` del Body (form-data), pulsa *Select Files* y elige una imagen.

## Imágenes de productos

La imagen viaja **junto con el producto**: `POST /productos` y `PUT /productos/:id` aceptan JSON (como siempre) o `multipart/form-data` con los mismos campos más el archivo en el campo `foto`.

- Se aceptan JPG, PNG, WebP y GIF de hasta 5 MB (se revisa el contenido real del archivo, no solo la extensión).
- El archivo se guarda en `back-end/uploads/productos/` y se sirve en `/uploads/productos/<archivo>`. En la columna `foto` queda esa ruta (`/uploads/productos/<archivo>`).
- Si la imagen no es válida, la API responde **400** con el error en `errores.foto`, igual que los demás campos.
- Si cambias o quitas la imagen de un producto, o eliminas el producto, el archivo anterior se borra del disco (solo si ningún otro producto lo usa).
- Las imágenes de los productos de ejemplo (`assets/img/...`) las sirve la API desde la carpeta del front-end.

Las imágenes se guardan **fuera** de la carpeta del front-end a propósito: si se guardaran dentro, Live Server detectaría un archivo nuevo y recargaría la página, cerrando el formulario de editar producto.

## Códigos de estado usados

- **200** operación correcta · **201** recurso creado · **204** eliminado (sin contenido)
- **400** datos inválidos · **401** falta el token, es inválido o las credenciales son incorrectas
- **403** el usuario no es administrador · **404** el recurso no existe
