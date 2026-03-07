CREATE DATABASE IF NOT EXISTS produccion_gran_formato;
USE produccion_gran_formato;

-- Tabla de Usuarios
CREATE TABLE usuarios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    rol ENUM('admin', 'diseñador', 'operario', 'vendedor') DEFAULT 'vendedor',
    activo BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tabla de Clientes
CREATE TABLE clientes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(150) NOT NULL,
    email VARCHAR(100),
    telefono VARCHAR(20),
    empresa VARCHAR(100),
    direccion TEXT,
    rfc VARCHAR(20),
    tipo_cliente ENUM('regular', 'premium', 'corporativo') DEFAULT 'regular',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tabla de Productos/Servicios
CREATE TABLE productos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    codigo VARCHAR(50) UNIQUE NOT NULL,
    nombre VARCHAR(150) NOT NULL,
    descripcion TEXT,
    categoria ENUM('vinil', 'lona', 'tela', 'papel', 'rigido', 'otro') NOT NULL,
    precio_base DECIMAL(10,2) NOT NULL,
    unidad_medida ENUM('m2', 'ml', 'pieza', 'kg') DEFAULT 'm2',
    tiempo_estimado INT COMMENT 'Tiempo en minutos',
    activo BOOLEAN DEFAULT TRUE
);

-- Tabla de Órdenes de Producción
CREATE TABLE ordenes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    numero_orden VARCHAR(20) UNIQUE NOT NULL,
    cliente_id INT NOT NULL,
    vendedor_id INT NOT NULL,
    fecha_entrega DATE,
    prioridad ENUM('baja', 'media', 'alta', 'urgente') DEFAULT 'media',
    estado ENUM('cotizacion', 'confirmada', 'en_diseno', 'en_produccion', 'terminada', 'entregada', 'cancelada') DEFAULT 'cotizacion',
    subtotal DECIMAL(10,2) DEFAULT 0,
    descuento DECIMAL(10,2) DEFAULT 0,
    iva DECIMAL(10,2) DEFAULT 0,
    total DECIMAL(10,2) DEFAULT 0,
    notas TEXT,
    archivo_diseno VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (cliente_id) REFERENCES clientes(id),
    FOREIGN KEY (vendedor_id) REFERENCES usuarios(id)
);

-- Tabla de Detalle de Orden
CREATE TABLE orden_detalles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    orden_id INT NOT NULL,
    producto_id INT NOT NULL,
    descripcion TEXT,
    ancho DECIMAL(8,2) NOT NULL,
    alto DECIMAL(8,2) NOT NULL,
    cantidad INT DEFAULT 1,
    material VARCHAR(100),
    acabados VARCHAR(255),
    precio_unitario DECIMAL(10,2) NOT NULL,
    total_linea DECIMAL(10,2) NOT NULL,
    FOREIGN KEY (orden_id) REFERENCES ordenes(id) ON DELETE CASCADE,
    FOREIGN KEY (producto_id) REFERENCES productos(id)
);

-- Tabla de Seguimiento/Bitácora
CREATE TABLE seguimiento (
    id INT AUTO_INCREMENT PRIMARY KEY,
    orden_id INT NOT NULL,
    usuario_id INT NOT NULL,
    estado_anterior VARCHAR(50),
    estado_nuevo VARCHAR(50),
    comentario TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (orden_id) REFERENCES ordenes(id) ON DELETE CASCADE,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
);

-- Insertar datos de ejemplo
INSERT INTO usuarios (nombre, email, password, rol) VALUES 
('Administrador', 'admin@sistema.com', '$2a$10$EjemploHash', 'admin'),
('Vendedor 1', 'vendedor@sistema.com', '$2a$10$EjemploHash', 'vendedor');

INSERT INTO productos (codigo, nombre, descripcion, categoria, precio_base, unidad_medida, tiempo_estimado) VALUES
('VIN-001', 'Vinil Impresión', 'Vinil adhesivo blanco impresión digital', 'vinil', 85.00, 'm2', 30),
('LON-001', 'Lona Frontlit', 'Lona frontlit 13oz impresión', 'lona', 120.00, 'm2', 45),
('TEL-001', 'Tela Sublimación', 'Tela poliéster para sublimación', 'tela', 150.00, 'm2', 60),
('PAPEL-001', 'Papel Fotográfico', 'Papel fotográfico alto brillo 240gr', 'papel', 95.00, 'm2', 20);