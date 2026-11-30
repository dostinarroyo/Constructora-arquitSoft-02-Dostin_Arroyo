package com.constructora.modulos.proyectos.infraestructura.persistencia;

import com.constructora.modulos.proyectos.aplicacion.puerto.salida.RepositorioProyectos;
import com.constructora.modulos.proyectos.dominio.Proyecto;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Statement;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

@Repository
public class RepositorioProyectosJdbc implements RepositorioProyectos {
    private final JdbcTemplate jdbc;

    public RepositorioProyectosJdbc(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    @Transactional
    public Proyecto guardar(String nombre, Proyecto.Ficha ficha, Proyecto.Estado estado) {
        reservarNombre();
        validarNombreDisponible(nombre, 0);
        var clave = new GeneratedKeyHolder();
        jdbc.update(conexion -> {
            var consulta = conexion.prepareStatement(
                    "INSERT INTO proyectos (nombre) VALUES (?)", Statement.RETURN_GENERATED_KEYS);
            consulta.setString(1, nombre);
            return consulta;
        }, clave);
        long id = clave.getKey().longValue();
        if (estado == Proyecto.Estado.EN_EJECUCION) {
            jdbc.update("INSERT INTO estado_proyecto (proyecto_id, estado) VALUES (?, ?)", id, estado.name());
        }
        if (ficha != null) {
            insertarFicha(id, ficha);
            guardarPresupuesto(id, ficha, null);
        }
        return new Proyecto(id, nombre);
    }

    @Override
    public List<Proyecto> listar() {
        return jdbc.query("""
                SELECT p.id, p.nombre FROM proyectos p WHERE NOT EXISTS (
                    SELECT 1 FROM solicitudes_archivo_proyecto s WHERE s.proyecto_id = p.id AND s.estado = 'APROBADA')
                ORDER BY p.nombre, p.id
                """,
                (fila, numero) -> new Proyecto(fila.getLong("id"), fila.getString("nombre")));
    }

    @Override
    public boolean bloquearOperable(long id) {
        if (jdbc.queryForList("SELECT id FROM proyectos WHERE id = ? FOR UPDATE", Long.class, id).isEmpty()) return false;
        return jdbc.queryForList("""
                SELECT id FROM solicitudes_archivo_proyecto WHERE proyecto_id = ? AND estado = 'APROBADA' FOR UPDATE
                """, Long.class, id).isEmpty();
    }

    @Override
    public boolean existe(long id) {
        return Boolean.TRUE.equals(jdbc.queryForObject(
                "SELECT EXISTS(SELECT 1 FROM proyectos WHERE id = ?)", Boolean.class, id));
    }

    private static final String FICHAS = """
            SELECT p.id, p.nombre, v.estado, v.avance, f.tipo, f.cliente, f.ubicacion, f.inicio, f.fin_estimado,
                   f.responsable, f.descripcion, f.foto, c.importe,
                   EXISTS(SELECT 1 FROM solicitudes_archivo_proyecto s
                          WHERE s.proyecto_id = p.id AND s.estado = 'APROBADA') AS archivado
            FROM proyectos p JOIN seguimiento_proyecto v ON v.id = p.id
            LEFT JOIN ficha_proyecto f ON f.proyecto_id = p.id
            LEFT JOIN importe_contractual_proyecto c ON c.proyecto_id = p.id
            """;

    private static final RowMapper<Proyecto.Detalle> DETALLE = (fila, indice) -> new Proyecto.Detalle(
            fila.getLong("id"), fila.getString("nombre"), Proyecto.Estado.valueOf(fila.getString("estado")),
            fila.getInt("avance"), fila.getString("tipo") == null ? null : new Proyecto.Ficha(
                    fila.getString("tipo"), fila.getString("cliente"), fila.getString("ubicacion"),
                    fila.getObject("inicio", LocalDate.class), fila.getObject("fin_estimado", LocalDate.class),
                    fila.getString("responsable"), fila.getString("descripcion"), fila.getString("foto"),
                    fila.getBigDecimal("importe")), fila.getBoolean("archivado"));

    @Override
    public List<Proyecto.Detalle> catalogo() {
        return jdbc.query(FICHAS + """
                WHERE NOT EXISTS (SELECT 1 FROM solicitudes_archivo_proyecto s
                                  WHERE s.proyecto_id = p.id AND s.estado = 'APROBADA')
                ORDER BY p.nombre, p.id
                """, DETALLE);
    }

    @Override
    public Optional<Proyecto.Detalle> buscar(long id) {
        return jdbc.query(FICHAS + " WHERE p.id = ?", DETALLE, id).stream().findFirst();
    }

    @Override
    @Transactional
    public Optional<Proyecto.Detalle> actualizar(long id, String nombre, Proyecto.Estado estado,
                                                 Proyecto.Ficha ficha, String actor) {
        reservarNombre();
        if (!bloquearOperable(id)) {
            return Optional.empty();
        }
        var anterior = buscar(id).orElseThrow();
        if ((estado == Proyecto.Estado.PLANIFICADO && anterior.avance() > 0)
                || (estado == Proyecto.Estado.FINALIZADO && anterior.avance() != 100)
                || (estado == Proyecto.Estado.EN_EJECUCION && anterior.avance() == 100)) {
            throw new IllegalArgumentException("El estado debe corresponder al avance físico de las actividades.");
        }
        var campos = new ArrayList<String>();
        if (!anterior.nombre().equals(nombre)) {
            if (!anterior.nombre().equalsIgnoreCase(nombre)) validarNombreDisponible(nombre, id);
            jdbc.update("UPDATE proyectos SET nombre = ? WHERE id = ?", nombre, id);
            campos.add("nombre");
        }
        var estadoGuardado = jdbc.queryForList("SELECT estado FROM estado_proyecto WHERE proyecto_id = ?", String.class, id);
        if (!estadoGuardado.isEmpty() && !estado.name().equals(estadoGuardado.get(0))) {
            jdbc.update("UPDATE estado_proyecto SET estado = ? WHERE proyecto_id = ?", estado.name(), id);
            campos.add("estado");
        } else if (estadoGuardado.isEmpty() && estado != Proyecto.Estado.PLANIFICADO) {
            jdbc.update("INSERT INTO estado_proyecto (estado, proyecto_id) VALUES (?, ?)", estado.name(), id);
            campos.add("estado");
        }
        var importeAnterior = anterior.ficha() == null ? null : anterior.ficha().presupuestoContractual();
        if (ficha != null && ficha.presupuestoContractual() == null) ficha = ficha.conPresupuesto(importeAnterior);
        if (ficha != null && !ficha.equals(anterior.ficha())) {
            if (anterior.ficha() == null) insertarFicha(id, ficha);
            else jdbc.update("""
                    UPDATE ficha_proyecto SET tipo = ?, cliente = ?, ubicacion = ?, inicio = ?,
                        fin_estimado = ?, responsable = ?, descripcion = ?, foto = ? WHERE proyecto_id = ?
                    """, ficha.tipo(), ficha.cliente(), ficha.ubicacion(), ficha.inicio(), ficha.finEstimado(),
                    ficha.responsable(), ficha.descripcion(), ficha.foto(), id);
            guardarPresupuesto(id, ficha, anterior.ficha());
            campos.add("ficha");
        }
        if (!campos.isEmpty()) {
            jdbc.update("INSERT INTO auditoria_proyecto (proyecto_id, actor, campos) VALUES (?, ?, ?)",
                    id, actor, String.join(",", campos));
        }
        return buscar(id);
    }

    private void reservarNombre() {
        jdbc.queryForObject("SELECT id FROM control_nombre_proyecto WHERE id = 1 FOR UPDATE", Integer.class);
    }

    private void validarNombreDisponible(String nombre, long id) {
        var nombres = jdbc.queryForList("""
                SELECT p.nombre FROM proyectos p
                WHERE p.id <> ? AND NOT EXISTS (SELECT 1 FROM solicitudes_archivo_proyecto s
                        WHERE s.proyecto_id = p.id AND s.estado = 'APROBADA')
                """, String.class, id);
        if (nombres.stream().anyMatch(existente -> existente.strip().equalsIgnoreCase(nombre))) {
            throw new Proyecto.NombreDuplicado();
        }
    }

    private void guardarPresupuesto(long id, Proyecto.Ficha ficha, Proyecto.Ficha anterior) {
        var importe = ficha.presupuestoContractual();
        if (importe == null) return;
        if (anterior == null || anterior.presupuestoContractual() == null) {
            jdbc.update("INSERT INTO importe_contractual_proyecto (proyecto_id, importe) VALUES (?, ?)", id, importe);
        } else if (importe.compareTo(anterior.presupuestoContractual()) != 0) {
            jdbc.update("UPDATE importe_contractual_proyecto SET importe = ? WHERE proyecto_id = ?", importe, id);
        }
    }

    private void insertarFicha(long id, Proyecto.Ficha ficha) {
        jdbc.update("""
                INSERT INTO ficha_proyecto (proyecto_id, tipo, cliente, ubicacion, inicio, fin_estimado,
                                            responsable, descripcion, foto)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, id, ficha.tipo(), ficha.cliente(), ficha.ubicacion(), ficha.inicio(), ficha.finEstimado(),
                ficha.responsable(), ficha.descripcion(), ficha.foto());
    }
}
