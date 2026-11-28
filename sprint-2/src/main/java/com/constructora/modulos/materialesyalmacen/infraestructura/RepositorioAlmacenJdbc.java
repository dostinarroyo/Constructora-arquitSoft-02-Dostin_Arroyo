package com.constructora.modulos.materialesyalmacen.infraestructura;

import com.constructora.modulos.materialesyalmacen.aplicacion.RepositorioAlmacen;
import com.constructora.modulos.materialesyalmacen.dominio.Material;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.sql.Statement;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;

@Repository
class RepositorioAlmacenJdbc implements RepositorioAlmacen {
    private static final String CONSULTA = "SELECT id, nombre, unidad, stock FROM materiales";
    private static final RowMapper<Material> MATERIAL = (fila, indice) -> new Material(fila.getLong("id"),
            fila.getString("nombre"), fila.getString("unidad"), fila.getBigDecimal("stock"));
    private final JdbcTemplate jdbc;

    RepositorioAlmacenJdbc(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public Material crear(String nombre, String unidad) {
        var clave = new GeneratedKeyHolder();
        jdbc.update(conexion -> {
            var consulta = conexion.prepareStatement("INSERT INTO materiales (nombre, unidad, stock) VALUES (?, ?, 0)",
                    Statement.RETURN_GENERATED_KEYS);
            consulta.setString(1, nombre);
            consulta.setString(2, unidad);
            return consulta;
        }, clave);
        return new Material(clave.getKey().longValue(), nombre, unidad, BigDecimal.ZERO);
    }

    @Override
    public List<Material> listar() {
        return jdbc.query(CONSULTA + " ORDER BY nombre, id", MATERIAL);
    }

    @Override
    public Optional<List<Material.Movimiento>> movimientos(long material) {
        if (jdbc.query(CONSULTA + " WHERE id = ?", MATERIAL, material).isEmpty()) return Optional.empty();
        return Optional.of(jdbc.query("""
                SELECT id, material_id, tipo, cantidad, proyecto_id, fecha, usuario
                FROM movimientos_almacen WHERE material_id = ? ORDER BY id DESC
                """, (fila, indice) -> new Material.Movimiento(fila.getLong("id"), fila.getLong("material_id"),
                Material.Tipo.valueOf(fila.getString("tipo")), fila.getBigDecimal("cantidad"),
                fila.getObject("proyecto_id", Long.class), fila.getTimestamp("fecha").toInstant(),
                fila.getString("usuario")), material));
    }

    @Override
    @Transactional
    public Optional<Material.Movimiento> registrar(long material, Material.Tipo tipo, BigDecimal cantidad,
                                                   Long obra, String usuario) {
        var encontrado = jdbc.query(CONSULTA + " WHERE id = ? FOR UPDATE", MATERIAL, material).stream().findFirst();
        if (encontrado.isEmpty()) return Optional.empty();
        var stock = encontrado.get().stockResultante(tipo, cantidad);
        var fecha = Instant.now().truncatedTo(ChronoUnit.MILLIS);
        var clave = new GeneratedKeyHolder();
        jdbc.update(conexion -> {
            var consulta = conexion.prepareStatement("""
                    INSERT INTO movimientos_almacen (material_id, tipo, cantidad, proyecto_id, fecha, usuario)
                    VALUES (?, ?, ?, ?, ?, ?)
                    """, Statement.RETURN_GENERATED_KEYS);
            consulta.setLong(1, material);
            consulta.setString(2, tipo.name());
            consulta.setBigDecimal(3, cantidad);
            consulta.setObject(4, obra, java.sql.Types.BIGINT);
            consulta.setTimestamp(5, Timestamp.from(fecha));
            consulta.setString(6, usuario);
            return consulta;
        }, clave);
        jdbc.update("UPDATE materiales SET stock = ? WHERE id = ?", stock, material);
        return Optional.of(new Material.Movimiento(clave.getKey().longValue(), material, tipo, cantidad, obra, fecha, usuario));
    }
}
