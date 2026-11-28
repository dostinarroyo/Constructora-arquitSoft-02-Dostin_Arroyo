CREATE TABLE IF NOT EXISTS cuentas (
    usuario VARCHAR(64) PRIMARY KEY,
    hash_clave VARCHAR(255) NOT NULL,
    rol VARCHAR(24) NOT NULL,
    activa BOOLEAN NOT NULL,
    revision BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS proyectos (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(200) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS valorizaciones (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    detalle JSON NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS estado_proyecto (
    proyecto_id BIGINT PRIMARY KEY,
    estado VARCHAR(24) NOT NULL,
    FOREIGN KEY (proyecto_id) REFERENCES proyectos(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS materiales (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(150) NOT NULL,
    unidad VARCHAR(30) NOT NULL,
    stock DECIMAL(18,3) NOT NULL CHECK (stock >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS movimientos_almacen (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    material_id BIGINT NOT NULL,
    tipo VARCHAR(10) NOT NULL,
    cantidad DECIMAL(18,3) NOT NULL CHECK (cantidad > 0),
    proyecto_id BIGINT,
    fecha TIMESTAMP(3) NOT NULL,
    usuario VARCHAR(64) NOT NULL,
    FOREIGN KEY (material_id) REFERENCES materiales(id),
    FOREIGN KEY (proyecto_id) REFERENCES proyectos(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS actividades (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    proyecto_id BIGINT NOT NULL,
    nombre VARCHAR(200) NOT NULL,
    avance INT NOT NULL CHECK (avance BETWEEN 0 AND 100),
    FOREIGN KEY (proyecto_id) REFERENCES proyectos(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS equipos (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(150) NOT NULL,
    estado VARCHAR(24) NOT NULL,
    proyecto_id BIGINT,
    FOREIGN KEY (proyecto_id) REFERENCES proyectos(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS trabajadores (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    nombres VARCHAR(100) NOT NULL,
    apellidos VARCHAR(100) NOT NULL,
    dni CHAR(8) NOT NULL UNIQUE,
    cargo VARCHAR(100) NOT NULL,
    activo BOOLEAN NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS asignaciones_personal (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    trabajador_id BIGINT NOT NULL,
    proyecto_id BIGINT NOT NULL,
    actividad_id BIGINT,
    FOREIGN KEY (trabajador_id) REFERENCES trabajadores(id),
    FOREIGN KEY (proyecto_id) REFERENCES proyectos(id),
    FOREIGN KEY (actividad_id) REFERENCES actividades(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS presupuestos (
    proyecto_id BIGINT NOT NULL,
    numero BIGINT NOT NULL,
    importe DECIMAL(18,2) NOT NULL CHECK (importe >= 0),
    fecha TIMESTAMP(3) NOT NULL,
    usuario VARCHAR(64) NOT NULL,
    motivo VARCHAR(300) NOT NULL,
    PRIMARY KEY (proyecto_id, numero),
    FOREIGN KEY (proyecto_id) REFERENCES proyectos(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS gastos (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    proyecto_id BIGINT NOT NULL,
    importe DECIMAL(18,2) NOT NULL CHECK (importe > 0),
    fecha TIMESTAMP(3) NOT NULL,
    usuario VARCHAR(64) NOT NULL,
    concepto VARCHAR(300) NOT NULL,
    FOREIGN KEY (proyecto_id) REFERENCES proyectos(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


CREATE TABLE IF NOT EXISTS ficha_proyecto (
    proyecto_id BIGINT PRIMARY KEY,
    tipo VARCHAR(80) NOT NULL,
    cliente VARCHAR(150) NOT NULL,
    ubicacion VARCHAR(200) NOT NULL,
    inicio DATE NOT NULL,
    fin_estimado DATE NOT NULL,
    responsable VARCHAR(150) NOT NULL,
    descripcion VARCHAR(2000) NOT NULL,
    foto LONGTEXT,
    FOREIGN KEY (proyecto_id) REFERENCES proyectos(id)
);

CREATE TABLE IF NOT EXISTS importe_contractual_proyecto (
    proyecto_id BIGINT PRIMARY KEY,
    importe DECIMAL(14,2) NOT NULL CHECK (importe >= 0),
    FOREIGN KEY (proyecto_id) REFERENCES ficha_proyecto(proyecto_id)
);

CREATE TABLE IF NOT EXISTS control_nombre_proyecto (id INT PRIMARY KEY);
INSERT IGNORE INTO control_nombre_proyecto (id) VALUES (1);

CREATE TABLE IF NOT EXISTS auditoria_proyecto (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    proyecto_id BIGINT NOT NULL,
    actor VARCHAR(64) NOT NULL,
    campos VARCHAR(100) NOT NULL,
    fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
    FOREIGN KEY (proyecto_id) REFERENCES proyectos(id)
);


CREATE TABLE IF NOT EXISTS solicitudes_archivo_proyecto (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    proyecto_id BIGINT NOT NULL,
    nombre_confirmado VARCHAR(200) NOT NULL,
    solicitante VARCHAR(64) NOT NULL,
    fecha_solicitud TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
    motivo VARCHAR(1000) NOT NULL,
    estado VARCHAR(12) NOT NULL CHECK (estado IN ('PENDIENTE', 'APROBADA', 'RECHAZADA')),
    autorizador VARCHAR(64),
    fecha_resolucion TIMESTAMP NULL DEFAULT NULL,
    observaciones VARCHAR(1000),
    INDEX idx_solicitud_archivo_obra (proyecto_id, estado),
    FOREIGN KEY (proyecto_id) REFERENCES proyectos(id),
    FOREIGN KEY (solicitante) REFERENCES cuentas(usuario),
    FOREIGN KEY (autorizador) REFERENCES cuentas(usuario)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS ficha_actividad (
    actividad_id BIGINT PRIMARY KEY,
    descripcion VARCHAR(2000) NOT NULL,
    responsable VARCHAR(150) NOT NULL,
    inicio DATE NOT NULL,
    fin DATE NOT NULL,
    iniciada BOOLEAN NOT NULL,
    partida VARCHAR(200),
    unidad VARCHAR(40),
    metrado_programado DECIMAL(14,3),
    FOREIGN KEY (actividad_id) REFERENCES actividades(id)
);

CREATE TABLE IF NOT EXISTS archivo_actividad (
    actividad_id BIGINT PRIMARY KEY,
    estado VARCHAR(12) NOT NULL,
    solicitante VARCHAR(120) NOT NULL,
    FOREIGN KEY (actividad_id) REFERENCES actividades(id)
);

CREATE TABLE IF NOT EXISTS evento_actividad (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    actividad_id BIGINT NOT NULL,
    fecha_registro TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_avance DATE,
    actor VARCHAR(120) NOT NULL,
    operacion VARCHAR(20) NOT NULL,
    anterior VARCHAR(4000),
    actualizado VARCHAR(4000),
    descripcion VARCHAR(2000),
    observaciones VARCHAR(2000),
    metrado DECIMAL(14,3),
    incremento DECIMAL(14,3),
    evidencia LONGTEXT,
    FOREIGN KEY (actividad_id) REFERENCES actividades(id)
);

CREATE OR REPLACE VIEW actividades_vigentes AS
SELECT a.* FROM actividades a WHERE NOT EXISTS (
    SELECT 1 FROM archivo_actividad ar WHERE ar.actividad_id = a.id AND ar.estado = 'APROBADA'
);

CREATE OR REPLACE VIEW seguimiento_proyecto AS
SELECT p.id,
       CASE WHEN a.minimo = 100 THEN 'FINALIZADO'
            WHEN a.maximo > 0 OR e.estado = 'EN_EJECUCION' THEN 'EN_EJECUCION'
            ELSE 'PLANIFICADO' END AS estado,
       CASE WHEN a.minimo = 100 THEN 100
            WHEN a.maximo > 0 THEN LEAST(99, GREATEST(1, ROUND(a.promedio, 0)))
            ELSE 0 END AS avance
FROM proyectos p
LEFT JOIN estado_proyecto e ON e.proyecto_id = p.id
LEFT JOIN (
    SELECT proyecto_id, MIN(avance) AS minimo, MAX(avance) AS maximo,
           AVG(CAST(avance AS DECIMAL(10,4))) AS promedio
    FROM actividades_vigentes GROUP BY proyecto_id
) a ON a.proyecto_id = p.id;

CREATE TABLE IF NOT EXISTS ficha_material (
    material_id BIGINT PRIMARY KEY,
    categoria VARCHAR(90) NOT NULL,
    descripcion VARCHAR(1000),
    especificaciones VARCHAR(500),
    minimo DECIMAL(18,3) NOT NULL,
    ubicacion VARCHAR(150),
    factor DECIMAL(18,6),
    unidad_conversion VARCHAR(30),
    FOREIGN KEY (material_id) REFERENCES materiales(id)
);
CREATE TABLE IF NOT EXISTS detalle_movimiento_almacen (
    movimiento_id BIGINT PRIMARY KEY,
    fecha_operacion DATE NOT NULL,
    motivo VARCHAR(25) NOT NULL,
    actividad_id BIGINT,
    contraparte VARCHAR(150),
    costo_unitario DECIMAL(18,4),
    documento VARCHAR(120),
    observaciones VARCHAR(1000),
    anterior DECIMAL(18,3) NOT NULL,
    resultante DECIMAL(18,3) NOT NULL,
    FOREIGN KEY (movimiento_id) REFERENCES movimientos_almacen(id),
    FOREIGN KEY (actividad_id) REFERENCES actividades(id)
);
CREATE TABLE IF NOT EXISTS archivo_material (
    material_id BIGINT PRIMARY KEY,
    actor VARCHAR(120) NOT NULL,
    motivo VARCHAR(1000) NOT NULL,
    fecha TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (material_id) REFERENCES materiales(id)
);
CREATE TABLE IF NOT EXISTS control_catalogo_material (id INT PRIMARY KEY);
INSERT IGNORE INTO control_catalogo_material (id) VALUES (1);
