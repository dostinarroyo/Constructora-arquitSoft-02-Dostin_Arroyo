package com.constructora.modulos.reportes.infraestructura;

import com.constructora.modulos.reportes.aplicacion.FuenteReportes;
import com.constructora.modulos.reportes.dominio.Reporte;
import com.constructora.modulos.reportes.dominio.Reporte.Tipo;
import com.constructora.modulos.reportes.dominio.Reporte.Vista;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.ArrayList;
import java.util.List;

@Repository
class FuenteReportesJdbc implements FuenteReportes {
    private final JdbcTemplate jdbc;

    FuenteReportesJdbc(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    @Override
    public Reporte obtener(Tipo tipo, Vista vista) {
        return switch (tipo) {
            case PROYECTOS -> proyectos(vista);
            case MATERIALES -> materiales(vista);
            case PERSONAL -> personal(vista);
            case MAQUINARIA -> maquinaria(vista);
            case FINANZAS -> finanzas(vista);
        };
    }

    @Override
    public Reporte panel() {
        return consulta("""
                SELECT 'Obras', COUNT(*) FROM proyectos
                UNION ALL SELECT 'Actividades', COUNT(*) FROM actividades_vigentes
                UNION ALL SELECT 'Obras en ejecución', COUNT(*) FROM seguimiento_proyecto e WHERE estado = 'EN_EJECUCION'
                    AND NOT EXISTS (SELECT 1 FROM solicitudes_archivo_proyecto ar
                        WHERE ar.proyecto_id = e.id AND ar.estado = 'APROBADA')
                UNION ALL SELECT 'Actividades pendientes', COUNT(*) FROM actividades_vigentes WHERE avance = 0
                UNION ALL SELECT 'Actividades completadas', COUNT(*) FROM actividades_vigentes WHERE avance = 100
                UNION ALL SELECT 'Materiales registrados', COUNT(*) FROM materiales
                UNION ALL SELECT 'Materiales agotados', COUNT(*) FROM materiales WHERE stock = 0
                UNION ALL SELECT 'Trabajadores activos', COUNT(*) FROM trabajadores WHERE activo = TRUE
                UNION ALL SELECT 'Equipos disponibles', COUNT(*) FROM equipos WHERE estado = 'DISPONIBLE'
                """, "Indicador", "Cantidad");
    }

    private Reporte proyectos(Vista vista) {
        if (vista == Vista.COORDINACION) return consulta("""
                SELECT p.nombre, CASE WHEN ar.id IS NULL THEN v.estado ELSE 'ARCHIVADO' END, a.nombre, a.avance
                FROM proyectos p JOIN seguimiento_proyecto v ON v.id = p.id
                LEFT JOIN solicitudes_archivo_proyecto ar ON ar.proyecto_id = p.id AND ar.estado = 'APROBADA'
                LEFT JOIN actividades_vigentes a ON a.proyecto_id = p.id ORDER BY p.id, a.id
                """, "Obra", "Estado", "Actividad", "Avance de actividad (%)");
        return consulta("""
                SELECT p.nombre, CASE WHEN ar.id IS NULL THEN v.estado ELSE 'ARCHIVADO' END, COUNT(a.id),
                       v.avance
                FROM proyectos p JOIN seguimiento_proyecto v ON v.id = p.id
                LEFT JOIN solicitudes_archivo_proyecto ar ON ar.proyecto_id = p.id AND ar.estado = 'APROBADA'
                LEFT JOIN actividades_vigentes a ON a.proyecto_id = p.id GROUP BY p.id, p.nombre, v.estado, v.avance, ar.id ORDER BY p.id
                """,
                "Obra", "Estado", "Actividades", "Avance de obra (%)");
    }

    private Reporte materiales(Vista vista) {
        if (vista == Vista.CONSOLIDADO) return consulta("""
                SELECT m.nombre, m.unidad, m.stock, COUNT(v.id)
                FROM materiales m LEFT JOIN movimientos_almacen v ON v.material_id = m.id
                GROUP BY m.id, m.nombre, m.unidad, m.stock ORDER BY m.id
                """, "Material", "Unidad", "Stock", "Movimientos");
        if (vista == Vista.FINANCIERA) return consulta("""
                SELECT p.nombre, m.nombre, m.unidad,
                       SUM(CASE WHEN v.tipo = 'SALIDA' THEN v.cantidad ELSE 0 END),
                       SUM(CASE WHEN d.motivo = 'DEVOLUCION' THEN v.cantidad ELSE 0 END),
                       SUM(CASE WHEN v.tipo = 'SALIDA' THEN v.cantidad ELSE -v.cantidad END)
                FROM movimientos_almacen v JOIN proyectos p ON p.id = v.proyecto_id
                JOIN materiales m ON m.id = v.material_id
                LEFT JOIN detalle_movimiento_almacen d ON d.movimiento_id = v.id
                WHERE (v.tipo = 'SALIDA' AND (d.motivo IS NULL OR d.motivo = 'ENTREGA')) OR d.motivo = 'DEVOLUCION'
                GROUP BY p.id, p.nombre, m.id, m.nombre, m.unidad ORDER BY p.id, m.id
                """, "Obra", "Material", "Unidad", "Cantidad entregada", "Cantidad devuelta", "Entrega neta");
        return consulta("""
                SELECT m.nombre, m.unidad, m.stock, v.tipo, v.cantidad, p.nombre
                FROM materiales m LEFT JOIN movimientos_almacen v ON v.material_id = m.id
                LEFT JOIN proyectos p ON p.id = v.proyecto_id ORDER BY m.id, v.id DESC
                """, "Material", "Unidad", "Stock", "Movimiento", "Cantidad", "Obra");
    }

    private Reporte personal(Vista vista) {
        if (vista == Vista.CONSOLIDADO) return consulta("""
                SELECT p.nombre, COUNT(DISTINCT a.trabajador_id), COUNT(a.id)
                FROM proyectos p LEFT JOIN asignaciones_personal a ON a.proyecto_id = p.id
                GROUP BY p.id, p.nombre ORDER BY p.id
                """, "Obra", "Trabajadores asignados", "Asignaciones");
        return consulta("""
                SELECT t.nombres, t.apellidos, t.cargo, p.nombre, v.nombre
                FROM trabajadores t LEFT JOIN asignaciones_personal a ON a.trabajador_id = t.id
                LEFT JOIN proyectos p ON p.id = a.proyecto_id
                LEFT JOIN actividades v ON v.id = a.actividad_id ORDER BY t.id, a.id
                """, "Nombres", "Apellidos", "Cargo", "Obra", "Actividad");
    }

    private Reporte maquinaria(Vista vista) {
        if (vista == Vista.CONSOLIDADO) return consulta("""
                SELECT estado, COUNT(*) FROM equipos GROUP BY estado ORDER BY estado
                """, "Estado", "Equipos");
        return consulta("""
                SELECT e.nombre, e.estado, p.nombre FROM equipos e
                LEFT JOIN proyectos p ON p.id = e.proyecto_id ORDER BY e.id
                """, "Equipo", "Estado", "Obra");
    }

    private Reporte finanzas(Vista vista) {
        if (vista == Vista.DETALLE) return consulta("""
                SELECT p.nombre AS obra, 'Presupuesto' AS tipo, b.numero AS registro,
                       b.importe, b.fecha, b.usuario, b.motivo AS descripcion
                FROM presupuestos b JOIN proyectos p ON p.id = b.proyecto_id
                UNION ALL
                SELECT p.nombre, 'Gasto', g.id, g.importe, g.fecha, g.usuario, g.concepto
                FROM gastos g JOIN proyectos p ON p.id = g.proyecto_id ORDER BY obra, tipo, registro
                """, "Obra", "Tipo", "Registro", "Importe (S/)", "Fecha", "Usuario", "Descripción");
        return consulta("""
                SELECT p.nombre, b.importe, COALESCE(g.total, 0)
                FROM proyectos p
                LEFT JOIN presupuestos b ON b.proyecto_id = p.id
                  AND b.numero = (SELECT MAX(x.numero) FROM presupuestos x WHERE x.proyecto_id = p.id)
                LEFT JOIN (SELECT proyecto_id, SUM(importe) AS total FROM gastos GROUP BY proyecto_id) g
                  ON g.proyecto_id = p.id ORDER BY p.id
                """, "Obra", "Presupuesto vigente (S/)", "Gasto total (S/)");
    }

    private Reporte consulta(String sql, String... columnas) {
        var filas = jdbc.query(sql, (fila, indice) -> {
            List<String> datos = new ArrayList<>(columnas.length);
            for (int i = 1; i <= columnas.length; i++) {
                String dato = fila.getString(i);
                datos.add(dato == null ? "" : dato);
            }
            return datos;
        });
        return new Reporte(List.of(columnas), filas);
    }
}
