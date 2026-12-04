SET NAMES utf8mb4;

CREATE DATABASE IF NOT EXISTS zapateria CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE zapateria;

-- Tabla de usuarios (las contraseñas se guardan cifradas con bcrypt)
CREATE TABLE IF NOT EXISTS usuarios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(100) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    rol VARCHAR(20) NOT NULL DEFAULT 'usuario'
);

-- Tabla del recurso: productos de la zapatería
CREATE TABLE IF NOT EXISTS productos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    ref VARCHAR(30) NOT NULL UNIQUE,
    nombre VARCHAR(100) NOT NULL,
    descripcion VARCHAR(255) NOT NULL,
    categoria VARCHAR(50) NOT NULL,
    marca VARCHAR(50) NOT NULL,
    talla INT NOT NULL,
    color VARCHAR(50) NOT NULL,
    cantidad INT NOT NULL DEFAULT 0,
    compra DECIMAL(10,2) NOT NULL,
    venta DECIMAL(10,2) NOT NULL,
    foto VARCHAR(255) NOT NULL DEFAULT ''
);

-- Datos de ejemplo
INSERT INTO productos (ref, nombre, descripcion, categoria, marca, talla, color, cantidad, compra, venta, foto) VALUES
('PAS-001', 'Tenis Urban Blanco', 'Tenis cómodo de uso diario.', 'Tenis', 'Paso', 38, 'Blanco / verde', 24, 109900, 189900, 'assets/img/tenis-urban-blanco.jpg'),
('PAS-002', 'Mocasín Clásico Cuero', 'Mocasín en cuero con forro suave.', 'Mocasines', 'Andina', 40, 'Café', 8, 139900, 229900, 'assets/img/mocasin-clasico-cuero.jpg'),
('PAS-003', 'Sandalia Arena', 'Sandalia ligera para el verano.', 'Sandalias', 'Solé', 37, 'Beige', 3, 69900, 119900, 'assets/img/sandalia-arena.jpg');

SHOW TABLES;