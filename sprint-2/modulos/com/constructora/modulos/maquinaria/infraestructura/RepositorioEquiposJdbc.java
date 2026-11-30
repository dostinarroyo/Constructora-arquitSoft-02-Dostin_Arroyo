package com.constructora.modulos.maquinaria.infraestructura;

import com.constructora.modulos.maquinaria.aplicacion.RepositorioEquipos;
import com.constructora.modulos.maquinaria.dominio.Equipo;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.sql.Statement;
import java.sql.Timestamp;
import java.sql.Types;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import static com.constructora.modulos.maquinaria.dominio.Equipo.*;

@Repository
class RepositorioEquiposJdbc implements RepositorioEquipos {
    private static final String CONSULTA = """
            SELECT e.*, f.equipo_id ficha_id, f.tipo, f.marca, f.modelo, f.capacidad, f.unidad, f.propiedad, f.observaciones,
              EXISTS (SELECT 1 FROM bitacora_equipo b WHERE b.equipo_id=e.id AND b.tipo='BAJA') desactivado
            FROM equipos e LEFT JOIN ficha_equipo f ON f.equipo_id=e.id
            """;
    private static final String BITACORA = """
            SELECT b.*, e.nombre equipo, p.nombre obra FROM bitacora_equipo b
            JOIN equipos e ON e.id=b.equipo_id LEFT JOIN proyectos p ON p.id=b.proyecto_id
            """;
    private static final RowMapper<Equipo> MAPA = (r, i) -> new Equipo(r.getLong("id"), r.getString("nombre"),
            Estado.valueOf(r.getString("estado")), r.getObject("proyecto_id", Long.class),
            r.getObject("ficha_id") == null ? null : new Ficha(r.getString("tipo"), r.getString("marca"),
                    r.getString("modelo"), r.getBigDecimal("capacidad"), r.getString("unidad"),
                    r.getString("propiedad") == null ? null : Propiedad.valueOf(r.getString("propiedad")),
                    r.getString("observaciones")), r.getBoolean("desactivado"));
    private static final RowMapper<Evento> EVENTO = (r, i) -> new Evento(r.getLong("id"), r.getLong("equipo_id"),
            r.getString("equipo"), Tipo.valueOf(r.getString("tipo")), r.getObject("proyecto_id", Long.class),
            r.getString("obra"), r.getObject("asignacion_id", Long.class), instante(r.getTimestamp("apertura")),
            instante(r.getTimestamp("cierre")), r.getObject("fecha", LocalDate.class), r.getBigDecimal("horas"),
            r.getBigDecimal("costo"), r.getString("nota"), r.getString("usuario"), r.getString("motivo_cierre"),
            r.getString("usuario_cierre"));
    private final JdbcTemplate jdbc;

    RepositorioEquiposJdbc(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    private static Instant instante(Timestamp fecha) { return fecha == null ? null : fecha.toInstant(); }

    @Override
    public Equipo crear(Equipo equipo, String actor) {
        var clave = new GeneratedKeyHolder();
        jdbc.update(conexion -> {
            var consulta = conexion.prepareStatement(
                    "INSERT INTO equipos (nombre, estado, proyecto_id) VALUES (?, ?, ?)", Statement.RETURN_GENERATED_KEYS);
            consulta.setString(1, equipo.nombre());
            consulta.setString(2, equipo.estado().name());
            consulta.setObject(3, equipo.proyectoId(), Types.BIGINT);
            return consulta;
        }, clave);
        long id = clave.getKey().longValue();
        guardarFicha(id, equipo.ficha());
        abrirPorEstado(id, equipo.estado(), equipo.proyectoId(), actor);
        return buscar(id).orElseThrow();
    }

    @Override
    public Optional<Equipo> buscar(long id) {
        return jdbc.query(CONSULTA + " WHERE e.id=?", MAPA, id).stream().findFirst();
    }

    private Optional<Equipo> bloquear(long id) {
        if (jdbc.queryForList("SELECT id FROM equipos WHERE id=? FOR UPDATE", Long.class, id).isEmpty()) return Optional.empty();
        return buscar(id);
    }

    @Override
    public Optional<Equipo> actualizar(long id, Equipo datos, String actor) {
        return bloquear(id).map(actual -> {
            validarActivo(actual);
            if (actual.estado() != datos.estado() || !Objects.equals(actual.proyectoId(), datos.proyectoId())) {
                if (datos.estado() == Estado.ASIGNADA) permitirAsignacion(actual);
                if (ocupado(actual)) cerrar(actual.id(), "Cambio de estado", actor);
                cambiarEstado(id, datos.estado(), datos.proyectoId());
                abrirPorEstado(id, datos.estado(), datos.proyectoId(), actor);
            }
            jdbc.update("UPDATE equipos SET nombre=? WHERE id=?", datos.nombre(), id);
            guardarFicha(id, datos.ficha());
            return buscar(id).orElseThrow();
        });
    }

    @Override
    public Optional<Equipo> operar(long id, Operacion op, String actor) {
        return bloquear(id).map(actual -> {
            validarActivo(actual);
            switch (op.accion()) {
                case ASIGNAR -> {
                    permitirAsignacion(actual);
                    abrir(id, Tipo.ASIGNACION, op.proyectoId(), op.nota(), actor);
                    cambiarEstado(id, Estado.ASIGNADA, op.proyectoId());
                }
                case FINALIZAR_ASIGNACION -> finalizar(actual, Estado.ASIGNADA, op.nota(), actor);
                case UTILIZAR -> registrarUso(actual, op, actor);
                case PREVENTIVO, CORRECTIVO -> {
                    if (ocupado(actual)) throw new IllegalStateException("Finaliza la asignación o el mantenimiento vigente.");
                    abrir(id, Tipo.valueOf(op.accion().name()), null, op.nota(), actor);
                    cambiarEstado(id, Estado.EN_MANTENIMIENTO, null);
                }
                case FINALIZAR_MANTENIMIENTO -> finalizar(actual, Estado.EN_MANTENIMIENTO, op.nota(), actor);
                case DESACTIVAR -> {
                    if (ocupado(actual)) throw new IllegalStateException("Finaliza la asignación o el mantenimiento antes de desactivar.");
                    abrir(id, Tipo.BAJA, null, op.nota(), actor);
                    cambiarEstado(id, Estado.FUERA_DE_SERVICIO, null);
                }
            }
            return buscar(id).orElseThrow();
        });
    }

    private void registrarUso(Equipo actual, Operacion op, String actor) {
        if (actual.estado() != Estado.ASIGNADA) throw new IllegalStateException("El equipo debe estar en operación.");
        var asignacion = abierto(actual.id());
        if (asignacion.apertura() != null && op.fecha().isBefore(asignacion.apertura().atZone(ZoneId.of("America/Lima")).toLocalDate()))
            throw new IllegalArgumentException("La utilización no puede ser anterior a la asignación.");
        BigDecimal total = jdbc.queryForObject("""
                SELECT COALESCE(SUM(horas),0) FROM bitacora_equipo WHERE equipo_id=? AND tipo='UTILIZACION' AND fecha=?
                """, BigDecimal.class, actual.id(), op.fecha());
        if (total.add(op.horas()).compareTo(BigDecimal.valueOf(24)) > 0)
            throw new IllegalStateException("Las horas del equipo superan 24 en esa jornada.");
        jdbc.update("""
                INSERT INTO bitacora_equipo (equipo_id,tipo,proyecto_id,asignacion_id,apertura,fecha,horas,costo,nota,usuario)
                VALUES (?,'UTILIZACION',?,?,?,?,?,?,?,?)
                """, actual.id(), actual.proyectoId(), asignacion.id(), Timestamp.from(Instant.now()), op.fecha(),
                op.horas(), op.costo(), op.nota(), actor);
    }

    private boolean ocupado(Equipo equipo) {
        return equipo.estado() == Estado.ASIGNADA || equipo.estado() == Estado.EN_MANTENIMIENTO;
    }

    private void validarActivo(Equipo equipo) {
        if (equipo.desactivado()) throw new IllegalStateException("El equipo está desactivado.");
    }

    private void permitirAsignacion(Equipo equipo) {
        if (equipo.estado() != Estado.DISPONIBLE) throw new IllegalStateException("Solo puedes asignar un equipo disponible.");
    }

    private void finalizar(Equipo equipo, Estado requerido, String motivo, String actor) {
        if (equipo.estado() != requerido) throw new IllegalStateException("No hay una operación vigente de ese tipo.");
        cerrar(equipo.id(), motivo, actor);
        cambiarEstado(equipo.id(), Estado.DISPONIBLE, null);
    }

    private Evento abierto(long id) {
        return jdbc.query(BITACORA + """
                WHERE b.equipo_id=? AND b.cierre IS NULL AND b.tipo IN ('ASIGNACION','MANTENIMIENTO','PREVENTIVO','CORRECTIVO')
                ORDER BY b.id DESC
                """, EVENTO, id).stream().findFirst().orElseThrow();
    }

    private void cerrar(long id, String motivo, String actor) {
        jdbc.update("UPDATE bitacora_equipo SET cierre=?, motivo_cierre=?, usuario_cierre=? WHERE id=?",
                Timestamp.from(Instant.now()), motivo, actor, abierto(id).id());
    }

    private void cambiarEstado(long id, Estado estado, Long obra) {
        jdbc.update("UPDATE equipos SET estado=?, proyecto_id=? WHERE id=?", estado.name(), obra, id);
    }

    private void abrirPorEstado(long id, Estado estado, Long obra, String actor) {
        if (estado == Estado.ASIGNADA) abrir(id, Tipo.ASIGNACION, obra, null, actor);
        if (estado == Estado.EN_MANTENIMIENTO) abrir(id, Tipo.MANTENIMIENTO, null, null, actor);
    }

    private void abrir(long id, Tipo tipo, Long obra, String nota, String actor) {
        jdbc.update("""
                INSERT INTO bitacora_equipo (equipo_id,tipo,proyecto_id,apertura,nota,usuario) VALUES (?,?,?,?,?,?)
                """, id, tipo.name(), obra, Timestamp.from(Instant.now()), nota, actor);
    }

    private void guardarFicha(long id, Ficha f) {
        if (f == null) return;
        jdbc.update("DELETE FROM ficha_equipo WHERE equipo_id=?", id);
        jdbc.update("""
                INSERT INTO ficha_equipo (equipo_id,tipo,marca,modelo,capacidad,unidad,propiedad,observaciones)
                VALUES (?,?,?,?,?,?,?,?)
                """, id, f.tipo(), f.marca(), f.modelo(), f.capacidad(), f.unidad(),
                f.propiedad() == null ? null : f.propiedad().name(), f.observaciones());
    }

    @Override
    public List<Equipo> listar() { return jdbc.query(CONSULTA + " ORDER BY e.id", MAPA); }

    @Override
    public List<Evento> historial() { return jdbc.query(BITACORA + " ORDER BY b.id DESC", EVENTO); }
}