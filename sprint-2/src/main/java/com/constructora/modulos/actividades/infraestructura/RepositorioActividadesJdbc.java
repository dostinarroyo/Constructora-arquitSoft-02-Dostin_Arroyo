package com.constructora.modulos.actividades.infraestructura;

import com.constructora.modulos.actividades.aplicacion.RepositorioActividades;
import com.constructora.modulos.actividades.dominio.Actividad;
import com.constructora.modulos.actividades.dominio.Actividad.Conflicto;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Objects;
import java.util.Optional;

@Repository
class RepositorioActividadesJdbc implements RepositorioActividades {
    private static final String FICHAS = """
            SELECT a.id, a.proyecto_id, a.nombre, a.avance, f.descripcion, f.responsable, f.inicio, f.fin,
                   f.iniciada, f.partida, f.unidad, f.metrado_programado, ar.estado AS archivo
            FROM actividades a LEFT JOIN ficha_actividad f ON f.actividad_id = a.id
            LEFT JOIN archivo_actividad ar ON ar.actividad_id = a.id
            """;
    private static final RowMapper<Actividad> MAPA = (fila, indice) -> new Actividad(
            fila.getLong("id"), fila.getLong("proyecto_id"), fila.getString("nombre"), fila.getInt("avance"),
            fila.getString("responsable") == null ? null : new Actividad.Ficha(fila.getString("descripcion"),
                    fila.getString("responsable"), fila.getObject("inicio", LocalDate.class),
                    fila.getObject("fin", LocalDate.class), fila.getBoolean("iniciada"), fila.getString("partida"),
                    fila.getString("unidad"), fila.getBigDecimal("metrado_programado")), fila.getString("archivo"));
    private final JdbcTemplate jdbc;

    RepositorioActividadesJdbc(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public Actividad crear(long obra, String nombre, Actividad.Ficha ficha, String actor) {
        var clave = new GeneratedKeyHolder();
        jdbc.update(conexion -> {
            var consulta = conexion.prepareStatement(
                    "INSERT INTO actividades (proyecto_id, nombre, avance) VALUES (?, ?, 0)", new String[]{"id"});
            consulta.setLong(1, obra);
            consulta.setString(2, nombre);
            return consulta;
        }, clave);
        long id = clave.getKey().longValue();
        if (ficha != null) guardarFicha(id, ficha, false);
        evento(id, actor, "ALTA", null, resumen(nombre, ficha), null, null);
        return new Actividad(id, obra, nombre, 0, ficha, null);
    }

    @Override
    public List<Actividad> listar(long obra) {
        return jdbc.query(FICHAS + " WHERE a.proyecto_id = ? AND (ar.estado IS NULL OR ar.estado <> 'APROBADA') ORDER BY a.id",
                MAPA, obra);
    }

    @Override
    public Optional<Actividad> buscar(long obra, long id) {
        return jdbc.query(FICHAS + " WHERE a.proyecto_id = ? AND a.id = ?", MAPA, obra, id).stream().findFirst();
    }

    @Override
    public Actividad editar(Actividad actual, String nombre, Actividad.Ficha ficha, String actor) {
        var anterior = actual.ficha();
        var metrado = ultimoMetrado(actual.id());
        if (metrado.isPresent() && (!Objects.equals(anterior.partida(), ficha.partida())
                || !Objects.equals(anterior.unidad(), ficha.unidad()))) {
            throw new Conflicto("La partida y la unidad tienen metrados registrados.");
        }
        if (!nombre.equals(actual.nombre()) || !ficha.equals(anterior)) {
            jdbc.update("UPDATE actividades SET nombre = ? WHERE id = ?", nombre, actual.id());
            guardarFicha(actual.id(), ficha, anterior != null);
            evento(actual.id(), actor, "EDICION", resumen(actual.nombre(), anterior), resumen(nombre, ficha), null, null);
        }
        return new Actividad(actual.id(), actual.proyectoId(), nombre, actual.avance(), ficha, actual.archivo());
    }

    private void guardarFicha(long id, Actividad.Ficha ficha, boolean existe) {
        String sql = existe ? """
                UPDATE ficha_actividad SET descripcion=?, responsable=?, inicio=?, fin=?, iniciada=?, partida=?,
                       unidad=?, metrado_programado=? WHERE actividad_id=?
                """ : """
                INSERT INTO ficha_actividad (descripcion, responsable, inicio, fin, iniciada, partida, unidad,
                                             metrado_programado, actividad_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """;
        jdbc.update(sql, ficha.descripcion(), ficha.responsable(), ficha.inicio(), ficha.fin(), ficha.iniciada(),
                ficha.partida(), ficha.unidad(), ficha.metradoProgramado(), id);
    }

    @Override
    public Actividad registrarAvance(Actividad actual, Actividad.RegistroAvance datos, String actor) {
        BigDecimal incremento = null;
        boolean correccion = datos.avance() < actual.avance();
        if (datos.metrado() != null) {
            if (actual.ficha() == null || actual.ficha().partida() == null)
                throw new IllegalArgumentException("Configura la partida y la unidad antes de registrar metrados.");
            var anterior = ultimoMetrado(actual.id());
            if (anterior.isPresent() && datos.fecha().isBefore(anterior.get().fecha()))
                throw new IllegalArgumentException("Usa una fecha igual o posterior al último metrado.");
            incremento = datos.metrado().subtract(anterior.map(Metrado::valor).orElse(BigDecimal.ZERO));
            correccion |= incremento.signum() < 0;
        }
        if (correccion && datos.observaciones() == null)
            throw new IllegalArgumentException("Justifica la corrección en Observaciones.");
        jdbc.update("UPDATE actividades SET avance = ? WHERE id = ?", datos.avance(), actual.id());
        jdbc.update("""
                INSERT INTO evento_actividad (actividad_id, actor, operacion, anterior, actualizado, fecha_avance,
                    descripcion, observaciones, metrado, incremento, evidencia) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, actual.id(), actor, correccion ? "CORRECCION" : "AVANCE", String.valueOf(actual.avance()),
                String.valueOf(datos.avance()), datos.fecha(), datos.descripcion(), datos.observaciones(),
                datos.metrado(), incremento, datos.evidencia());
        return new Actividad(actual.id(), actual.proyectoId(), actual.nombre(), datos.avance(), actual.ficha(), actual.archivo());
    }

    private record Metrado(LocalDate fecha, BigDecimal valor) {}

    private Optional<Metrado> ultimoMetrado(long id) {
        return jdbc.query("""
                SELECT fecha_avance, metrado FROM evento_actividad
                WHERE actividad_id = ? AND metrado IS NOT NULL ORDER BY id DESC LIMIT 1
                """, (fila, indice) -> new Metrado(fila.getObject(1, LocalDate.class), fila.getBigDecimal(2)),
                id).stream().findFirst();
    }

    @Override
    public Actividad archivar(Actividad actual, String decision, String observaciones, String actor) {
        long id = actual.id();
        if ("PENDIENTE".equals(decision)) {
            if ("PENDIENTE".equals(actual.archivo())) throw new Conflicto("Ya hay una solicitud pendiente.");
            if (actual.archivo() == null) {
                jdbc.update("INSERT INTO archivo_actividad (actividad_id, estado, solicitante) VALUES (?, ?, ?)", id, decision, actor);
            } else {
                jdbc.update("UPDATE archivo_actividad SET estado=?, solicitante=? WHERE actividad_id=?", decision, actor, id);
            }
        } else {
            if (!"PENDIENTE".equals(actual.archivo())) throw new Conflicto("No hay una solicitud pendiente.");
            String solicitante = jdbc.queryForObject("SELECT solicitante FROM archivo_actividad WHERE actividad_id=?", String.class, id);
            if (actor.equals(solicitante)) throw new Conflicto("El solicitante no puede resolver su propia solicitud.");
            if ("APROBADA".equals(decision) && (actual.avance() > 0 || Boolean.TRUE.equals(jdbc.queryForObject("""
                    SELECT EXISTS (SELECT 1 FROM asignaciones_personal WHERE actividad_id=?)
                        OR EXISTS (SELECT 1 FROM evento_actividad WHERE actividad_id=? AND operacion IN ('AVANCE','CORRECCION'))
                        OR EXISTS (SELECT 1 FROM detalle_movimiento_almacen WHERE actividad_id=?)
                    """, Boolean.class, id, id, id)))) {
                throw new Conflicto("La actividad tiene personal, materiales o avances asociados y debe conservarse activa.");
            }
            jdbc.update("UPDATE archivo_actividad SET estado=? WHERE actividad_id=?", decision, id);
        }
        evento(id, actor, "ARCHIVO", actual.archivo(), decision, null, observaciones);
        return buscar(actual.proyectoId(), id).orElseThrow();
    }

    private void evento(long id, String actor, String operacion, String anterior, String actualizado,
                        String descripcion, String observaciones) {
        jdbc.update("""
                INSERT INTO evento_actividad (actividad_id, actor, operacion, anterior, actualizado, descripcion, observaciones)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """, id, actor, operacion, anterior, actualizado, descripcion, observaciones);
    }

    private String resumen(String nombre, Actividad.Ficha ficha) {
        if (ficha == null) return nombre;
        return String.join(" · ", nombre, ficha.responsable(), ficha.inicio() + " a " + ficha.fin(),
                ficha.iniciada() ? "Iniciada" : "Pendiente", ficha.descripcion(),
                ficha.partida() == null ? "Sin partida" : ficha.partida() + " (" + ficha.metradoProgramado() + " " + ficha.unidad() + ")");
    }

    @Override
    public List<Actividad.Evento> historial(long obra) {
        return jdbc.query("""
                SELECT e.*, a.nombre FROM evento_actividad e JOIN actividades a ON a.id = e.actividad_id
                WHERE a.proyecto_id = ? ORDER BY e.id DESC
                """, (fila, indice) -> new Actividad.Evento(fila.getLong("id"), fila.getLong("actividad_id"),
                fila.getString("nombre"), fila.getTimestamp("fecha_registro").toInstant(),
                fila.getObject("fecha_avance", LocalDate.class), fila.getString("actor"), fila.getString("operacion"),
                fila.getString("anterior"), fila.getString("actualizado"), fila.getString("descripcion"),
                fila.getString("observaciones"), fila.getBigDecimal("metrado"), fila.getString("evidencia")), obra);
    }

    @Override
    public List<Actividad.Partida> partidas(long obra, LocalDate desde, LocalDate hasta) {
        return jdbc.query("""
                SELECT f.partida, f.unidad, SUM(e.incremento) FROM evento_actividad e
                JOIN actividades a ON a.id = e.actividad_id JOIN ficha_actividad f ON f.actividad_id = a.id
                WHERE a.proyecto_id = ? AND e.fecha_avance BETWEEN ? AND ? AND e.incremento IS NOT NULL
                GROUP BY f.partida, f.unidad HAVING SUM(e.incremento) <> 0 ORDER BY f.partida, f.unidad
                """, (fila, indice) -> new Actividad.Partida(fila.getString(1), fila.getString(2), fila.getBigDecimal(3)),
                obra, desde, hasta);
    }

    @Override
    public List<Actividad.Ejecucion> ejecuciones(long obra, LocalDate desde, LocalDate hasta) {
        return jdbc.query("""
                SELECT e.id, a.id, f.partida, f.unidad, e.incremento FROM evento_actividad e
                JOIN actividades a ON a.id=e.actividad_id JOIN ficha_actividad f ON f.actividad_id=a.id
                WHERE a.proyecto_id=? AND e.fecha_avance BETWEEN ? AND ? AND e.incremento<>0
                ORDER BY e.id
                """, (r,i) -> new Actividad.Ejecucion(r.getLong(1), r.getLong(2), r.getString(3),
                r.getString(4), r.getBigDecimal(5)), obra, desde, hasta);
    }
}
