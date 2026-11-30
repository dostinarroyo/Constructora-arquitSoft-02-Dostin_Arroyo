CREATE TABLE IF NOT EXISTS cuentas (
    usuario VARCHAR(64) PRIMARY KEY,
    hash_clave VARCHAR(255) NOT NULL,
    rol VARCHAR(24) NOT NULL,
    activa BOOLEAN NOT NULL,
    revision BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

UPDATE cuentas SET activa=FALSE, revision=revision+1 WHERE rol='REVISION' AND activa=TRUE;

CREATE TABLE IF NOT EXISTS perfil_cuenta (
    usuario VARCHAR(64) PRIMARY KEY,
    nombres VARCHAR(160),
    correo VARCHAR(254),
    FOREIGN KEY (usuario) REFERENCES cuentas(usuario)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS auditoria_operaciones (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    fecha TIMESTAMP(3) NOT NULL,
    actor VARCHAR(64) NOT NULL,
    modulo VARCHAR(40) NOT NULL,
    operacion VARCHAR(140) NOT NULL,
    registro VARCHAR(160),
    resultado INTEGER NOT NULL,
    INDEX ix_auditoria_acceso (actor, operacion, fecha)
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

CREATE TABLE IF NOT EXISTS ficha_equipo (
    equipo_id BIGINT PRIMARY KEY,
    tipo VARCHAR(100),
    marca VARCHAR(100),
    modelo VARCHAR(100),
    capacidad DECIMAL(12,3),
    unidad VARCHAR(30),
    propiedad VARCHAR(12),
    observaciones VARCHAR(1000),
    FOREIGN KEY (equipo_id) REFERENCES equipos(id)
);

CREATE TABLE IF NOT EXISTS bitacora_equipo (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    equipo_id BIGINT NOT NULL,
    tipo VARCHAR(20) NOT NULL,
    proyecto_id BIGINT,
    asignacion_id BIGINT,
    apertura TIMESTAMP(3),
    cierre TIMESTAMP(3),
    fecha DATE,
    horas DECIMAL(4,2),
    costo DECIMAL(14,2),
    nota VARCHAR(1000),
    usuario VARCHAR(64),
    motivo_cierre VARCHAR(1000),
    usuario_cierre VARCHAR(64),
    FOREIGN KEY (equipo_id) REFERENCES equipos(id),
    FOREIGN KEY (proyecto_id) REFERENCES proyectos(id),
    FOREIGN KEY (asignacion_id) REFERENCES bitacora_equipo(id)
);

INSERT INTO bitacora_equipo (equipo_id, tipo, proyecto_id)
SELECT e.id, CASE WHEN e.estado='ASIGNADA' THEN 'ASIGNACION' ELSE 'MANTENIMIENTO' END, e.proyecto_id
FROM equipos e WHERE e.estado IN ('ASIGNADA','EN_MANTENIMIENTO')
AND NOT EXISTS (SELECT 1 FROM bitacora_equipo b WHERE b.equipo_id=e.id AND b.cierre IS NULL
    AND b.tipo IN ('ASIGNACION','MANTENIMIENTO','PREVENTIVO','CORRECTIVO'));


CREATE TABLE IF NOT EXISTS ficha_personal (
    trabajador_id BIGINT PRIMARY KEY,
    celular VARCHAR(24),
    especialidad VARCHAR(100),
    ingreso DATE,
    modalidad VARCHAR(12),
    tarifa DECIMAL(12,2),
    FOREIGN KEY (trabajador_id) REFERENCES trabajadores(id)
);

CREATE TABLE IF NOT EXISTS catalogo_personal (
    tipo VARCHAR(15) NOT NULL,
    nombre VARCHAR(100) NOT NULL,
    activa BOOLEAN NOT NULL,
    PRIMARY KEY (tipo, nombre)
);

CREATE TABLE IF NOT EXISTS vigencia_personal (
    asignacion_id BIGINT PRIMARY KEY,
    inicio DATE,
    fin_estimado DATE,
    cierre DATE,
    funcion VARCHAR(150),
    observaciones VARCHAR(1000),
    motivo VARCHAR(300),
    FOREIGN KEY (asignacion_id) REFERENCES asignaciones_personal(id)
);

CREATE TABLE IF NOT EXISTS baja_personal (
    trabajador_id BIGINT PRIMARY KEY,
    motivo VARCHAR(300) NOT NULL,
    fecha DATE NOT NULL,
    usuario VARCHAR(64) NOT NULL,
    FOREIGN KEY (trabajador_id) REFERENCES trabajadores(id)
);

CREATE TABLE IF NOT EXISTS asistencia_personal (
    trabajador_id BIGINT NOT NULL,
    proyecto_id BIGINT NOT NULL,
    fecha DATE NOT NULL,
    estado VARCHAR(12) NOT NULL,
    horas DECIMAL(4,2) NOT NULL,
    observaciones VARCHAR(1000),
    costo DECIMAL(16,2),
    usuario VARCHAR(64) NOT NULL,
    PRIMARY KEY (trabajador_id, fecha),
    FOREIGN KEY (trabajador_id) REFERENCES trabajadores(id),
    FOREIGN KEY (proyecto_id) REFERENCES proyectos(id)
);

INSERT INTO catalogo_personal (tipo, nombre, activa)
SELECT 'CARGO', 'Ingeniero residente', TRUE
WHERE NOT EXISTS (SELECT 1 FROM catalogo_personal WHERE tipo = 'CARGO' AND nombre = 'Ingeniero residente');
INSERT INTO catalogo_personal (tipo, nombre, activa)
SELECT 'CARGO', 'Supervisor de obra', TRUE
WHERE NOT EXISTS (SELECT 1 FROM catalogo_personal WHERE tipo = 'CARGO' AND nombre = 'Supervisor de obra');
INSERT INTO catalogo_personal (tipo, nombre, activa)
SELECT 'CARGO', 'Maestro de obra', TRUE
WHERE NOT EXISTS (SELECT 1 FROM catalogo_personal WHERE tipo = 'CARGO' AND nombre = 'Maestro de obra');
INSERT INTO catalogo_personal (tipo, nombre, activa)
SELECT 'CARGO', 'Capataz', TRUE
WHERE NOT EXISTS (SELECT 1 FROM catalogo_personal WHERE tipo = 'CARGO' AND nombre = 'Capataz');
INSERT INTO catalogo_personal (tipo, nombre, activa)
SELECT 'CARGO', 'Operario', TRUE
WHERE NOT EXISTS (SELECT 1 FROM catalogo_personal WHERE tipo = 'CARGO' AND nombre = 'Operario');
INSERT INTO catalogo_personal (tipo, nombre, activa)
SELECT 'CARGO', 'Oficial', TRUE
WHERE NOT EXISTS (SELECT 1 FROM catalogo_personal WHERE tipo = 'CARGO' AND nombre = 'Oficial');
INSERT INTO catalogo_personal (tipo, nombre, activa)
SELECT 'CARGO', 'Peón', TRUE
WHERE NOT EXISTS (SELECT 1 FROM catalogo_personal WHERE tipo = 'CARGO' AND nombre = 'Peón');
INSERT INTO catalogo_personal (tipo, nombre, activa)
SELECT 'CARGO', 'Operador de maquinaria', TRUE
WHERE NOT EXISTS (SELECT 1 FROM catalogo_personal WHERE tipo = 'CARGO' AND nombre = 'Operador de maquinaria');
INSERT INTO catalogo_personal (tipo, nombre, activa)
SELECT 'CARGO', 'Almacenero', TRUE
WHERE NOT EXISTS (SELECT 1 FROM catalogo_personal WHERE tipo = 'CARGO' AND nombre = 'Almacenero');
INSERT INTO catalogo_personal (tipo, nombre, activa)
SELECT 'CARGO', 'Asistente técnico', TRUE
WHERE NOT EXISTS (SELECT 1 FROM catalogo_personal WHERE tipo = 'CARGO' AND nombre = 'Asistente técnico');
INSERT INTO catalogo_personal (tipo, nombre, activa)
SELECT 'CARGO', 'Personal administrativo', TRUE
WHERE NOT EXISTS (SELECT 1 FROM catalogo_personal WHERE tipo = 'CARGO' AND nombre = 'Personal administrativo');
INSERT INTO catalogo_personal (tipo, nombre, activa)
SELECT 'ESPECIALIDAD', 'Albañilería', TRUE
WHERE NOT EXISTS (SELECT 1 FROM catalogo_personal WHERE tipo = 'ESPECIALIDAD' AND nombre = 'Albañilería');
INSERT INTO catalogo_personal (tipo, nombre, activa)
SELECT 'ESPECIALIDAD', 'Carpintería', TRUE
WHERE NOT EXISTS (SELECT 1 FROM catalogo_personal WHERE tipo = 'ESPECIALIDAD' AND nombre = 'Carpintería');
INSERT INTO catalogo_personal (tipo, nombre, activa)
SELECT 'ESPECIALIDAD', 'Electricidad', TRUE
WHERE NOT EXISTS (SELECT 1 FROM catalogo_personal WHERE tipo = 'ESPECIALIDAD' AND nombre = 'Electricidad');
INSERT INTO catalogo_personal (tipo, nombre, activa)
SELECT 'ESPECIALIDAD', 'Gasfitería', TRUE
WHERE NOT EXISTS (SELECT 1 FROM catalogo_personal WHERE tipo = 'ESPECIALIDAD' AND nombre = 'Gasfitería');
INSERT INTO catalogo_personal (tipo, nombre, activa)
SELECT 'ESPECIALIDAD', 'Soldadura', TRUE
WHERE NOT EXISTS (SELECT 1 FROM catalogo_personal WHERE tipo = 'ESPECIALIDAD' AND nombre = 'Soldadura');
INSERT INTO catalogo_personal (tipo, nombre, activa)
SELECT 'ESPECIALIDAD', 'Estructuras', TRUE
WHERE NOT EXISTS (SELECT 1 FROM catalogo_personal WHERE tipo = 'ESPECIALIDAD' AND nombre = 'Estructuras');
INSERT INTO catalogo_personal (tipo, nombre, activa)
SELECT 'ESPECIALIDAD', 'Acabados', TRUE
WHERE NOT EXISTS (SELECT 1 FROM catalogo_personal WHERE tipo = 'ESPECIALIDAD' AND nombre = 'Acabados');
INSERT INTO catalogo_personal (tipo, nombre, activa)
SELECT 'ESPECIALIDAD', 'Operación de maquinaria', TRUE
WHERE NOT EXISTS (SELECT 1 FROM catalogo_personal WHERE tipo = 'ESPECIALIDAD' AND nombre = 'Operación de maquinaria');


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

CREATE TABLE IF NOT EXISTS contrato_finanzas (
    proyecto_id BIGINT NOT NULL, version_numero BIGINT NOT NULL, partidas LONGTEXT NOT NULL,
    PRIMARY KEY (proyecto_id,version_numero),
    FOREIGN KEY (proyecto_id,version_numero) REFERENCES presupuestos(proyecto_id,numero)
);
CREATE TABLE IF NOT EXISTS expediente_finanzas (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    proyecto_id BIGINT NOT NULL, inicio DATE NOT NULL, fin DATE NOT NULL,
    fecha TIMESTAMP(3) NOT NULL, responsable VARCHAR(64) NOT NULL,
    observaciones VARCHAR(1000), estado VARCHAR(24) NOT NULL, detalle LONGTEXT NOT NULL,
    FOREIGN KEY (proyecto_id) REFERENCES proyectos(id)
);
CREATE OR REPLACE VIEW contrato_vigente_obra AS
SELECT p.id AS proyecto_id, COALESCE(b.importe, i.importe) AS importe
FROM proyectos p
LEFT JOIN importe_contractual_proyecto i ON i.proyecto_id=p.id
LEFT JOIN presupuestos b ON b.proyecto_id=p.id AND b.numero=(
    SELECT MAX(c.version_numero) FROM contrato_finanzas c WHERE c.proyecto_id=p.id
);

CREATE TABLE IF NOT EXISTS ejecucion_valorizada (
    evento_id BIGINT PRIMARY KEY, expediente_id BIGINT NOT NULL,
    FOREIGN KEY (evento_id) REFERENCES evento_actividad(id),
    FOREIGN KEY (expediente_id) REFERENCES expediente_finanzas(id)
);
CREATE TABLE IF NOT EXISTS auditoria_finanzas (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    expediente_id BIGINT NOT NULL, estado VARCHAR(24) NOT NULL, accion VARCHAR(24) NOT NULL,
    fecha TIMESTAMP(3) NOT NULL, usuario VARCHAR(64) NOT NULL, motivo VARCHAR(1000),
    FOREIGN KEY (expediente_id) REFERENCES expediente_finanzas(id)
);
CREATE TABLE IF NOT EXISTS pago_finanzas (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    expediente_id BIGINT NOT NULL, fecha DATE NOT NULL, importe DECIMAL(18,2) NOT NULL,
    medio VARCHAR(60) NOT NULL, referencia VARCHAR(120) NOT NULL, observaciones VARCHAR(1000),
    usuario VARCHAR(64) NOT NULL, UNIQUE (referencia),
    FOREIGN KEY (expediente_id) REFERENCES expediente_finanzas(id)
);
CREATE TABLE IF NOT EXISTS gasto_finanzas_detalle (
    gasto_id BIGINT PRIMARY KEY, proyecto_id BIGINT NOT NULL, fecha DATE NOT NULL,
    categoria VARCHAR(30) NOT NULL, referencia VARCHAR(120) NOT NULL,
    UNIQUE (proyecto_id,referencia),
    FOREIGN KEY (gasto_id) REFERENCES gastos(id),
    FOREIGN KEY (proyecto_id) REFERENCES proyectos(id)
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
