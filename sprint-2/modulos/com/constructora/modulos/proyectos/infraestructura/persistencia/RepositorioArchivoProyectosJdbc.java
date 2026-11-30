package com.constructora.modulos.proyectos.infraestructura.persistencia;

import com.constructora.modulos.proyectos.aplicacion.caso.GestionarArchivoProyectos;
import com.constructora.modulos.proyectos.dominio.SolicitudArchivo;
import com.constructora.modulos.proyectos.dominio.Proyecto.Recursos;
import com.constructora.modulos.proyectos.dominio.SolicitudArchivo.Conflicto;
import com.constructora.modulos.proyectos.dominio.SolicitudArchivo.Dependencias;
import com.constructora.modulos.proyectos.dominio.SolicitudArchivo.Estado;
import com.constructora.modulos.proyectos.dominio.SolicitudArchivo.NoEncontrada;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;

@Repository
class RepositorioArchivoProyectosJdbc implements GestionarArchivoProyectos.Repositorio {
    private final JdbcTemplate jdbc;
    private final ObjectMapper json;

    RepositorioArchivoProyectosJdbc(JdbcTemplate jdbc, ObjectMapper json) {
        this.jdbc = jdbc;
        this.json = json;
    }

    @Override
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public SolicitudArchivo solicitar(long proyectoId, String confirmacion, String motivo, String actor) {
        String nombre = bloquearProyecto(proyectoId);
        if (!nombre.equals(confirmacion)) throw new IllegalArgumentException("El nombre escrito debe coincidir exactamente con el de la obra.");
        if (Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT EXISTS(SELECT 1 FROM solicitudes_archivo_proyecto
                WHERE proyecto_id = ? AND estado IN ('PENDIENTE', 'APROBADA'))
                """, Boolean.class, proyectoId))) {
            throw new Conflicto("La obra ya tiene una solicitud pendiente o fue archivada.");
        }
        var clave = new GeneratedKeyHolder();
        jdbc.update(conexion -> {
            var consulta = conexion.prepareStatement("""
                    INSERT INTO solicitudes_archivo_proyecto (proyecto_id, nombre_confirmado, solicitante, motivo, estado)
                    VALUES (?, ?, ?, ?, 'PENDIENTE')
                    """, new String[]{"id"});
            consulta.setLong(1, proyectoId);
            consulta.setString(2, nombre);
            consulta.setString(3, actor);
            consulta.setString(4, motivo);
            return consulta;
        }, clave);
        return buscar(clave.getKey().longValue());
    }

    @Override
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public SolicitudArchivo resolver(long id, Estado decision, String observaciones, String actor) {
        var referencia = buscar(id);
        String nombreActual = bloquearProyecto(referencia.proyectoId());
        var solicitud = buscar(id);
        if (solicitud.solicitante().equals(actor)) throw new Conflicto("El solicitante no puede resolver su propia solicitud.");
        if (solicitud.estado() != Estado.PENDIENTE) throw new Conflicto("La solicitud ya fue resuelta.");
        if (decision == Estado.APROBADA) {
            if (!nombreActual.equals(solicitud.proyecto())) {
                throw new Conflicto("El proyecto cambió de nombre. Rechaza esta solicitud y pide una nueva confirmación.");
            }
            if (contar("SELECT COUNT(*) FROM actividades_vigentes WHERE proyecto_id = ? AND avance < 100", solicitud.proyectoId()) > 0) {
                throw new Conflicto("Completa las actividades pendientes antes de archivar la obra.");
            }
            if (contar("SELECT COUNT(*) FROM equipos WHERE proyecto_id = ? AND estado = 'ASIGNADA'", solicitud.proyectoId()) > 0) {
                throw new Conflicto("Libera los equipos asignados antes de archivar la obra.");
            }
        }
        jdbc.update("""
                UPDATE solicitudes_archivo_proyecto SET estado = ?, autorizador = ?,
                    fecha_resolucion = CURRENT_TIMESTAMP, observaciones = ? WHERE id = ?
                """, decision.name(), actor, observaciones, id);
        return buscar(id);
    }

    @Override
    public List<SolicitudArchivo> listar(String solicitante) {
        String orden = " ORDER BY id DESC";
        return solicitante == null ? jdbc.query("SELECT * FROM solicitudes_archivo_proyecto" + orden, this::mapear)
                : jdbc.query("SELECT * FROM solicitudes_archivo_proyecto WHERE solicitante = ?" + orden, this::mapear, solicitante);
    }

    @Override
    public Dependencias dependencias(long id) {
        var recursos = recursos(id);
        return new Dependencias(
                contar("SELECT COUNT(*) FROM actividades_vigentes WHERE proyecto_id = ?", id),
                contar("SELECT COUNT(*) FROM actividades_vigentes WHERE proyecto_id = ? AND avance < 100", id),
                recursos.movimientos(), recursos.asignacionesPersonal(), recursos.equiposAsignados(),
                contar("SELECT COUNT(*) FROM gastos WHERE proyecto_id = ?", id),
                contar("SELECT COUNT(*) FROM presupuestos WHERE proyecto_id = ?", id),
                contarValorizaciones(id));
    }

    @Override
    public Recursos recursos(long id) {
        return jdbc.query("""
                SELECT (SELECT COUNT(*) FROM movimientos_almacen WHERE proyecto_id = p.id),
                       (SELECT COUNT(*) FROM asignaciones_personal WHERE proyecto_id = p.id),
                       (SELECT COUNT(*) FROM equipos WHERE proyecto_id = p.id AND estado = 'ASIGNADA')
                FROM proyectos p WHERE p.id = ?
                """, (fila, indice) -> new Recursos(fila.getLong(1), fila.getLong(2), fila.getLong(3)),
                id).stream().findFirst().orElseThrow(NoEncontrada::new);
    }

    private long contarValorizaciones(long id) {
        try (var registros = jdbc.queryForStream("SELECT detalle FROM valorizaciones", (fila, numero) -> fila.getString(1))) {
            return registros.filter(detalle -> {
                try {
                    return json.readTree(detalle).path("proyectoId").asLong() == id;
                } catch (JsonProcessingException error) {
                    throw new IllegalStateException("No se pudo leer el historial de valorizaciones.", error);
                }
            }).count();
        }
    }

    private long contar(String sql, long id) { return jdbc.queryForObject(sql, Long.class, id); }

    private String bloquearProyecto(long id) {
        return jdbc.queryForList("SELECT nombre FROM proyectos WHERE id = ? FOR UPDATE", String.class, id)
                .stream().findFirst().orElseThrow(NoEncontrada::new);
    }

    private SolicitudArchivo buscar(long id) {
        return jdbc.query("SELECT * FROM solicitudes_archivo_proyecto WHERE id = ?", this::mapear, id)
                .stream().findFirst().orElseThrow(NoEncontrada::new);
    }

    private SolicitudArchivo mapear(ResultSet fila, int numero) throws SQLException {
        var resolucion = fila.getTimestamp("fecha_resolucion");
        return new SolicitudArchivo(fila.getLong("id"), fila.getLong("proyecto_id"), fila.getString("nombre_confirmado"),
                fila.getString("solicitante"), fila.getTimestamp("fecha_solicitud").toInstant(),
                fila.getString("motivo"), Estado.valueOf(fila.getString("estado")), fila.getString("autorizador"),
                resolucion == null ? null : resolucion.toInstant(), fila.getString("observaciones"));
    }
}
