package com.constructora.modulos.materialesyalmacen.infraestructura;

import com.constructora.modulos.materialesyalmacen.aplicacion.RepositorioAlmacen;
import com.constructora.modulos.materialesyalmacen.dominio.Material;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.annotation.Isolation;
import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Objects;
import java.util.Optional;

@Repository
class RepositorioAlmacenJdbc implements RepositorioAlmacen {
    private static final String CATALOGO = """
            SELECT m.id, m.nombre, m.unidad, m.stock, f.categoria, f.descripcion, f.especificaciones,
                   f.minimo, f.ubicacion, f.factor, f.unidad_conversion,
                   EXISTS(SELECT 1 FROM archivo_material a WHERE a.material_id=m.id) archivado
            FROM materiales m LEFT JOIN ficha_material f ON f.material_id=m.id
            """;
    private static final String MOVIMIENTOS = """
            SELECT m.id, m.material_id, m.tipo, m.cantidad, m.proyecto_id, m.fecha, m.usuario, d.*
            FROM movimientos_almacen m LEFT JOIN detalle_movimiento_almacen d ON d.movimiento_id=m.id
            """;
    private static final RowMapper<Material> MATERIAL = (f, i) -> new Material(f.getLong("id"), f.getString("nombre"),
            f.getString("unidad"), f.getBigDecimal("stock"), f.getString("categoria") == null ? null : new Material.Ficha(
                    f.getString("categoria"), f.getString("descripcion"), f.getString("especificaciones"), f.getBigDecimal("minimo"),
                    f.getString("ubicacion"), f.getBigDecimal("factor"), f.getString("unidad_conversion")), f.getBoolean("archivado"));
    private static final RowMapper<Material.Movimiento> MOVIMIENTO = (f, i) -> new Material.Movimiento(f.getLong("id"),
            f.getLong("material_id"), Material.Tipo.valueOf(f.getString("tipo")), f.getBigDecimal("cantidad"),
            f.getObject("proyecto_id", Long.class), f.getTimestamp("fecha").toInstant(), f.getString("usuario"),
            f.getString("motivo") == null ? null : new Material.Detalle(new Material.Operacion(
                    f.getObject("fecha_operacion", LocalDate.class), Material.Motivo.valueOf(f.getString("motivo")),
                    f.getObject("actividad_id", Long.class), f.getString("contraparte"), f.getBigDecimal("costo_unitario"),
                    f.getString("documento"), f.getString("observaciones")), f.getBigDecimal("anterior"), f.getBigDecimal("resultante")));

    private final JdbcTemplate jdbc;
    RepositorioAlmacenJdbc(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    @Override
    @Transactional
    public Material crear(String nombre, String unidad, Material.Ficha ficha) {
        validarDuplicado(0, nombre, unidad, ficha);
        var clave = new GeneratedKeyHolder();
        jdbc.update(conexion -> {
            var consulta = conexion.prepareStatement("INSERT INTO materiales (nombre, unidad, stock) VALUES (?, ?, 0)", new String[]{"id"});
            consulta.setString(1, nombre);
            consulta.setString(2, unidad);
            return consulta;
        }, clave);
        long id = clave.getKey().longValue();
        if (ficha != null) guardarFicha(id, ficha, false);
        return new Material(id, nombre, unidad, BigDecimal.ZERO, ficha, false);
    }

    @Override
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public Optional<Material> editar(long id, String nombre, String unidad, Material.Ficha ficha) {
        validarDuplicado(id, nombre, unidad, ficha);
        return bloquear(id).map(actual -> {
            if (actual.archivado()) throw new IllegalStateException("El material está desactivado.");
            if (!actual.unidad().equals(unidad) && Boolean.TRUE.equals(jdbc.queryForObject(
                    "SELECT EXISTS (SELECT 1 FROM movimientos_almacen WHERE material_id=?)", Boolean.class, id)))
                throw new IllegalStateException("La unidad del historial se conserva. Registra otra variante para cambiarla.");
            jdbc.update("UPDATE materiales SET nombre=?, unidad=? WHERE id=?", nombre, unidad, id);
            guardarFicha(id, ficha, actual.ficha() != null);
            return new Material(id, nombre, unidad, actual.stock(), ficha, false);
        });
    }

    private void validarDuplicado(long id, String nombre, String unidad, Material.Ficha ficha) {
        jdbc.queryForObject("SELECT id FROM control_catalogo_material WHERE id=1 FOR UPDATE", Integer.class);
        String especificaciones = ficha == null ? "" : Objects.toString(ficha.especificaciones(), "");
        if (listar().stream().anyMatch(m -> m.id() != id && !m.archivado() && m.nombre().strip().equalsIgnoreCase(nombre)
                && m.unidad().strip().equalsIgnoreCase(unidad) && especificaciones.equalsIgnoreCase(
                        m.ficha() == null ? "" : Objects.toString(m.ficha().especificaciones(), ""))))
            throw new IllegalStateException("Ya existe un material vigente con ese nombre, unidad y especificaciones.");
    }

    private void guardarFicha(long id, Material.Ficha f, boolean existe) {
        String sql = existe ? """
                UPDATE ficha_material SET categoria=?, descripcion=?, especificaciones=?, minimo=?, ubicacion=?,
                       factor=?, unidad_conversion=? WHERE material_id=?
                """ : """
                INSERT INTO ficha_material (categoria, descripcion, especificaciones, minimo, ubicacion,
                    factor, unidad_conversion, material_id) VALUES (?,?,?,?,?,?,?,?)
                """;
        jdbc.update(sql, f.categoria(), f.descripcion(), f.especificaciones(), f.minimo(), f.ubicacion(),
                f.factor(), f.unidadConversion(), id);
    }

    @Override
    @Transactional
    public boolean archivar(long id, String actor, String motivo) {
        return bloquear(id).map(actual -> {
            if (actual.stock().signum() != 0) throw new IllegalStateException("La desactivación exige stock cero.");
            if (!actual.archivado()) jdbc.update("INSERT INTO archivo_material (material_id, actor, motivo) VALUES (?,?,?)", id, actor, motivo);
            return true;
        }).orElse(false);
    }

    private Optional<Material> bloquear(long id) {
        if (jdbc.queryForList("SELECT id FROM materiales WHERE id=? FOR UPDATE", Long.class, id).isEmpty()) return Optional.empty();
        return jdbc.query(CATALOGO + " WHERE m.id=?", MATERIAL, id).stream().findFirst();
    }

    @Override
    public List<Material> listar() { return jdbc.query(CATALOGO + " ORDER BY m.nombre, m.id", MATERIAL); }

    @Override
    public Optional<List<Material.Movimiento>> movimientos(long id) {
        if (jdbc.queryForList("SELECT id FROM materiales WHERE id=?", Long.class, id).isEmpty()) return Optional.empty();
        return Optional.of(jdbc.query(MOVIMIENTOS + " WHERE m.material_id=? ORDER BY m.id DESC", MOVIMIENTO, id));
    }

    @Override
    public List<Material.Movimiento> kardex(Long obra) {
        return obra == null ? jdbc.query(MOVIMIENTOS + " ORDER BY m.id DESC", MOVIMIENTO)
                : jdbc.query(MOVIMIENTOS + " WHERE m.proyecto_id=? ORDER BY m.id DESC", MOVIMIENTO, obra);
    }

    @Override
    @Transactional
    public Optional<Material.Movimiento> registrar(long id, Material.Tipo tipo, BigDecimal cantidad,
                                                   Long obra, String usuario, Material.Operacion dato) {
        var encontrado = bloquear(id);
        if (encontrado.isEmpty()) return Optional.empty();
        var actual = encontrado.get();
        if (actual.archivado()) throw new IllegalStateException("El material está desactivado.");
        if (actual.ficha() != null && Material.discreta(actual.unidad()) && cantidad.stripTrailingZeros().scale() > 0)
            throw new IllegalArgumentException("Ingresa una cantidad entera para esta unidad.");
        if (dato.motivo() == Material.Motivo.DEVOLUCION) verificarDevolucion(id, obra, dato.actividadId(), cantidad);
        var stock = actual.stockResultante(tipo, cantidad);
        var fecha = Instant.now().truncatedTo(ChronoUnit.MILLIS);
        var clave = new GeneratedKeyHolder();
        jdbc.update(conexion -> {
            var consulta = conexion.prepareStatement("""
                    INSERT INTO movimientos_almacen (material_id, tipo, cantidad, proyecto_id, fecha, usuario)
                    VALUES (?,?,?,?,?,?)
                    """, new String[]{"id"});
            consulta.setLong(1, id);
            consulta.setString(2, tipo.name());
            consulta.setBigDecimal(3, cantidad);
            consulta.setObject(4, obra, java.sql.Types.BIGINT);
            consulta.setTimestamp(5, Timestamp.from(fecha));
            consulta.setString(6, usuario);
            return consulta;
        }, clave);
        long movimiento = clave.getKey().longValue();
        BigDecimal costo = dato.costoUnitario();
        if (costo == null && (tipo == Material.Tipo.SALIDA || dato.motivo() == Material.Motivo.DEVOLUCION)) {
            costo = jdbc.queryForList("""
                    SELECT d.costo_unitario FROM detalle_movimiento_almacen d
                    JOIN movimientos_almacen m ON m.id=d.movimiento_id
                    WHERE m.material_id=? AND d.motivo='COMPRA' AND d.costo_unitario IS NOT NULL
                    ORDER BY m.id DESC LIMIT 1
                    """, BigDecimal.class, id).stream().findFirst().orElse(null);
        }
        var operacion = new Material.Operacion(dato.fechaOperacion(), dato.motivo(), dato.actividadId(), dato.contraparte(),
                costo, dato.documento(), dato.observaciones());
        jdbc.update("""
                INSERT INTO detalle_movimiento_almacen (movimiento_id, fecha_operacion, motivo, actividad_id,
                    contraparte, costo_unitario, documento, observaciones, anterior, resultante) VALUES (?,?,?,?,?,?,?,?,?,?)
                """, movimiento, dato.fechaOperacion(), dato.motivo().name(), dato.actividadId(), dato.contraparte(),
                costo, dato.documento(), dato.observaciones(), actual.stock(), stock);
        jdbc.update("UPDATE materiales SET stock=? WHERE id=?", stock, id);
        return Optional.of(new Material.Movimiento(movimiento, id, tipo, cantidad, obra, fecha, usuario,
                new Material.Detalle(operacion, actual.stock(), stock)));
    }

    private void verificarDevolucion(long material, long obra, Long actividad, BigDecimal cantidad) {
        var neto = jdbc.queryForObject("""
                SELECT COALESCE(SUM(CASE WHEN m.tipo='SALIDA' AND (d.motivo IS NULL OR d.motivo='ENTREGA') THEN m.cantidad
                                    WHEN d.motivo='DEVOLUCION' THEN -m.cantidad ELSE 0 END), 0)
                FROM movimientos_almacen m LEFT JOIN detalle_movimiento_almacen d ON d.movimiento_id=m.id
                WHERE m.proyecto_id=? AND m.material_id=?
                """ + (actividad == null ? " AND d.actividad_id IS NULL" : " AND d.actividad_id=?"),
                BigDecimal.class, actividad == null ? new Object[]{obra, material} : new Object[]{obra, material, actividad});
        if (neto.compareTo(cantidad) < 0) throw new IllegalStateException("La devolución supera la entrega neta.");
    }
}
