package com.constructora.modulos.personal.infraestructura;

import com.constructora.modulos.personal.aplicacion.RepositorioPersonal;
import com.constructora.modulos.personal.dominio.Trabajador;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Statement;
import java.sql.Types;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import static com.constructora.modulos.personal.dominio.Trabajador.*;

@Repository
class RepositorioPersonalJdbc implements RepositorioPersonal {
    private static final String FICHA = """
            SELECT t.id, t.nombres, t.apellidos, t.dni, t.cargo, t.activo, f.celular, f.especialidad, f.ingreso,
                   f.modalidad, f.tarifa FROM trabajadores t LEFT JOIN ficha_personal f ON f.trabajador_id=t.id
            """;
    private static final String ASIGNACIONES = """
            SELECT a.id, a.trabajador_id, a.proyecto_id, a.actividad_id, p.nombre obra, v.nombre actividad,
                   d.inicio, d.fin_estimado, d.cierre, d.funcion, d.observaciones, d.motivo,
                   a.id = (SELECT MAX(l.id) FROM asignaciones_personal l LEFT JOIN vigencia_personal w ON w.asignacion_id=l.id
                           WHERE l.trabajador_id=a.trabajador_id AND w.inicio IS NULL) legada
            FROM asignaciones_personal a JOIN proyectos p ON p.id=a.proyecto_id
            LEFT JOIN actividades v ON v.id=a.actividad_id LEFT JOIN vigencia_personal d ON d.asignacion_id=a.id
            """;
    private static final RowMapper<Trabajador> TRABAJADOR = (r, i) -> new Trabajador(r.getLong("id"),
            r.getString("nombres"), r.getString("apellidos"), r.getString("dni"), r.getString("cargo"), r.getBoolean("activo"),
            r.getString("celular"), r.getString("especialidad"), r.getObject("ingreso", LocalDate.class),
            r.getString("modalidad") == null ? null : Modalidad.valueOf(r.getString("modalidad")), r.getBigDecimal("tarifa"));
    private static final RowMapper<Asignacion> ASIGNACION = (r, i) -> new Asignacion(r.getLong("id"),
            r.getLong("trabajador_id"), r.getLong("proyecto_id"), r.getObject("actividad_id", Long.class), r.getString("obra"),
            r.getString("actividad"), r.getObject("inicio", LocalDate.class), r.getObject("fin_estimado", LocalDate.class),
            r.getObject("cierre", LocalDate.class), r.getString("funcion"), r.getString("observaciones"), r.getString("motivo"),
            r.getBoolean("legada"));

    private final JdbcTemplate jdbc;

    RepositorioPersonalJdbc(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    @Override
    @Transactional
    public Trabajador crear(Trabajador ficha) {
        var clave = new GeneratedKeyHolder();
        jdbc.update(conexion -> {
            var consulta = conexion.prepareStatement("""
                    INSERT INTO trabajadores (nombres, apellidos, dni, cargo, activo) VALUES (?, ?, ?, ?, ?)
                    """, Statement.RETURN_GENERATED_KEYS);
            consulta.setString(1, ficha.nombres());
            consulta.setString(2, ficha.apellidos());
            consulta.setString(3, ficha.dni());
            consulta.setString(4, ficha.cargo());
            consulta.setBoolean(5, ficha.activo());
            return consulta;
        }, clave);
        long id = clave.getKey().longValue();
        guardarFicha(id, ficha);
        return ficha.conId(id);
    }

    @Override
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public Optional<Trabajador> actualizar(long id, Trabajador ficha, String razon, String actor) {
        return bloquear(id).map(anterior -> {
            if (anterior.activo() && !ficha.activo()) {
                var motivo = Trabajador.motivo(razon);
                LocalDate fecha = hoy();
                for (var asignacion : asignaciones(id)) {
                    if (asignacion.cubre(fecha) || asignacion.inicio() != null && asignacion.inicio().isAfter(fecha)
                            && (asignacion.cierre() == null || asignacion.cierre().isAfter(fecha))) {
                        cerrar(asignacion.id(), fecha, motivo);
                    }
                }
                jdbc.update("DELETE FROM baja_personal WHERE trabajador_id=?", id);
                jdbc.update("INSERT INTO baja_personal (trabajador_id,motivo,fecha,usuario) VALUES (?,?,?,?)", id, motivo, fecha, actor);
            }
            jdbc.update("UPDATE trabajadores SET nombres=?, apellidos=?, dni=?, cargo=?, activo=? WHERE id=?",
                    ficha.nombres(), ficha.apellidos(), ficha.dni(), ficha.cargo(), ficha.activo(), id);
            guardarFicha(id, ficha);
            return ficha.conId(id);
        });
    }

    private void guardarFicha(long id, Trabajador f) {
        jdbc.update("DELETE FROM ficha_personal WHERE trabajador_id=?", id);
        jdbc.update("""
                INSERT INTO ficha_personal (trabajador_id,celular,especialidad,ingreso,modalidad,tarifa)
                VALUES (?,?,?,?,?,?)
                """, id, f.celular(), f.especialidad(), f.ingreso(), f.modalidad() == null ? null : f.modalidad().name(), f.tarifa());
    }

    private Optional<Trabajador> bloquear(long id) {
        if (jdbc.queryForList("SELECT id FROM trabajadores WHERE id=? FOR UPDATE", Long.class, id).isEmpty()) return Optional.empty();
        return jdbc.query(FICHA + " WHERE t.id=?", TRABAJADOR, id).stream().findFirst();
    }

    @Override
    public List<Trabajador> listar() { return jdbc.query(FICHA + " ORDER BY t.apellidos, t.nombres, t.id", TRABAJADOR); }

    @Override
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public Optional<Asignacion> asignar(long trabajador, long obra, Long actividad, Periodo periodo, Long reemplaza, String motivo) {
        var ficha = bloquear(trabajador);
        if (ficha.isEmpty()) return Optional.empty();
        if (!ficha.get().activo()) throw new IllegalArgumentException("El trabajador está inactivo.");
        if (ficha.get().ingreso() != null && periodo.inicio().isBefore(ficha.get().ingreso()))
            throw new IllegalArgumentException("La asignación comienza antes del ingreso del trabajador.");
        if (reemplaza != null) {
            var previa = asignaciones(trabajador).stream().filter(a -> a.id() == reemplaza && a.cubre(periodo.inicio()))
                    .findFirst().orElseThrow(() -> new IllegalStateException("La asignación que se desea reemplazar ya no está vigente."));
            if (previa.proyectoId() == obra && java.util.Objects.equals(previa.actividadId(), actividad))
                throw new IllegalStateException("El trabajador ya está asignado a esa obra y actividad.");
            if (periodo.inicio().isBefore(hoy())) throw new IllegalArgumentException("La reasignación debe comenzar hoy o después.");
            cerrar(reemplaza, periodo.inicio(), motivo);
        }
        if (asignaciones(trabajador).stream().anyMatch(a -> seSuperpone(a, periodo)))
            throw new IllegalStateException("El trabajador tiene una asignación que se superpone con este período.");
        var clave = new GeneratedKeyHolder();
        jdbc.update(conexion -> {
            var consulta = conexion.prepareStatement("""
                    INSERT INTO asignaciones_personal (trabajador_id, proyecto_id, actividad_id) VALUES (?, ?, ?)
                    """, Statement.RETURN_GENERATED_KEYS);
            consulta.setLong(1, trabajador);
            consulta.setLong(2, obra);
            consulta.setObject(3, actividad, Types.BIGINT);
            return consulta;
        }, clave);
        long id = clave.getKey().longValue();
        jdbc.update("INSERT INTO vigencia_personal (asignacion_id,inicio,fin_estimado,funcion,observaciones) VALUES (?,?,?,?,?)",
                id, periodo.inicio(), periodo.finEstimado(), periodo.funcion(), periodo.observaciones());
        return jdbc.query(ASIGNACIONES + " WHERE a.id=?", ASIGNACION, id).stream().findFirst();
    }

    private boolean seSuperpone(Asignacion a, Periodo nuevo) {
        LocalDate inicio = a.inicio() == null || a.inicio().isBefore(nuevo.inicio()) ? nuevo.inicio() : a.inicio();
        return a.cubre(inicio) && (nuevo.finEstimado() == null || !inicio.isAfter(nuevo.finEstimado()));
    }

    @Override
    public List<Asignacion> asignaciones() { return jdbc.query(ASIGNACIONES + " ORDER BY a.id DESC", ASIGNACION); }

    private List<Asignacion> asignaciones(long trabajador) {
        return jdbc.query(ASIGNACIONES + " WHERE a.trabajador_id=? ORDER BY a.id DESC", ASIGNACION, trabajador);
    }

    @Override
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public boolean finalizar(long id, LocalDate fecha, String motivo) {
        var trabajador = jdbc.queryForList("SELECT trabajador_id FROM asignaciones_personal WHERE id=?", Long.class, id);
        if (trabajador.isEmpty()) return false;
        bloquear(trabajador.get(0));
        var actual = asignaciones(trabajador.get(0)).stream().filter(a -> a.id() == id).findFirst().orElseThrow();
        if (actual.cierre() != null && !actual.cierre().isAfter(fecha))
            throw new IllegalStateException("La asignación ya se finalizó.");
        if (actual.inicio() == null && !actual.legadaVigente())
            throw new IllegalStateException("La asignación ya pertenece al historial.");
        cerrar(id, fecha, motivo);
        return true;
    }

    private void cerrar(long id, LocalDate fecha, String motivo) {
        if (jdbc.queryForList("SELECT asignacion_id FROM vigencia_personal WHERE asignacion_id=?", Long.class, id).isEmpty()) {
            jdbc.update("INSERT INTO vigencia_personal (asignacion_id,cierre,motivo) VALUES (?,?,?)", id, fecha, motivo);
        } else {
            jdbc.update("UPDATE vigencia_personal SET cierre=?, motivo=? WHERE asignacion_id=?", fecha, motivo, id);
        }
    }

    @Override
    public List<Opcion> catalogo() {
        return jdbc.query("SELECT tipo,nombre,activa FROM catalogo_personal ORDER BY tipo,nombre",
                (r, i) -> new Opcion(TipoCatalogo.valueOf(r.getString("tipo")), r.getString("nombre"), r.getBoolean("activa")));
    }

    @Override
    @Transactional
    public void guardarOpcion(Opcion opcion) {
        String tipo = opcion.tipo().name();
        if (jdbc.queryForList("SELECT nombre FROM catalogo_personal WHERE tipo=? AND nombre=?", String.class, tipo, opcion.nombre()).isEmpty()) {
            jdbc.update("INSERT INTO catalogo_personal (tipo,nombre,activa) VALUES (?,?,?)", tipo, opcion.nombre(), opcion.activa());
        } else {
            jdbc.update("UPDATE catalogo_personal SET activa=? WHERE tipo=? AND nombre=?", opcion.activa(), tipo, opcion.nombre());
        }
    }

    @Override
    public List<Jornada> asistencia(long obra, LocalDate fecha) {
        return jdbc.query("SELECT * FROM asistencia_personal WHERE proyecto_id=? AND fecha=?",
                (r, i) -> new Jornada(r.getLong("trabajador_id"), r.getLong("proyecto_id"), r.getObject("fecha", LocalDate.class),
                        EstadoJornada.valueOf(r.getString("estado")), r.getBigDecimal("horas"), r.getString("observaciones")), obra, fecha);
    }

    @Override
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void registrar(Jornada jornada, String actor) {
        var ficha = bloquear(jornada.trabajadorId()).orElseThrow(() -> new IllegalArgumentException("El trabajador no existe."));
        boolean permitido = asignaciones(ficha.id()).stream().anyMatch(a -> a.proyectoId() == jornada.proyectoId()
                && a.cubre(jornada.fecha()) && (a.inicio() != null || ficha.activo() || a.cierre() != null));
        if (!permitido || ficha.ingreso() != null && jornada.fecha().isBefore(ficha.ingreso()))
            throw new IllegalArgumentException("El trabajador no tiene una asignación aplicable a esta jornada.");
        if (!jdbc.queryForList("SELECT trabajador_id FROM asistencia_personal WHERE trabajador_id=? AND fecha=?",
                Long.class, ficha.id(), jornada.fecha()).isEmpty()) throw new IllegalStateException("La asistencia de esa jornada ya está registrada.");
        jdbc.update("""
                INSERT INTO asistencia_personal (trabajador_id,proyecto_id,fecha,estado,horas,observaciones,costo,usuario)
                VALUES (?,?,?,?,?,?,?,?)
                """, ficha.id(), jornada.proyectoId(), jornada.fecha(), jornada.estado().name(), jornada.horas(),
                jornada.observaciones(), jornada.costo(ficha), actor);
    }

    @Override
    public Costo costo(long obra, LocalDate desde, LocalDate hasta) {
        StringBuilder sql = new StringBuilder("""
                SELECT COUNT(*) jornadas, COUNT(*) - COUNT(costo) pendientes, COALESCE(SUM(costo),0) total
                FROM asistencia_personal WHERE proyecto_id=? AND estado='PRESENTE'
                """);
        var parametros = new ArrayList<Object>();
        parametros.add(obra);
        if (desde != null) { sql.append(" AND fecha>=?"); parametros.add(desde); }
        if (hasta != null) { sql.append(" AND fecha<=?"); parametros.add(hasta); }
        return jdbc.queryForObject(sql.toString(), (r, i) -> new Costo(obra, r.getLong("jornadas"),
                r.getLong("pendientes"), r.getBigDecimal("total")), parametros.toArray());
    }
}