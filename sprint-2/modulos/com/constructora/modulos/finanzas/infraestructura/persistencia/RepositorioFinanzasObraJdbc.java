package com.constructora.modulos.finanzas.infraestructura.persistencia;

import com.constructora.modulos.finanzas.aplicacion.puerto.salida.RepositorioFinanzasObra;
import com.constructora.modulos.finanzas.dominio.FinanzasObra.Gasto;
import com.constructora.modulos.finanzas.dominio.FinanzasObra.Presupuesto;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.sql.Statement;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;

@Repository
class RepositorioFinanzasObraJdbc implements RepositorioFinanzasObra {
    private final JdbcTemplate jdbc;

    RepositorioFinanzasObraJdbc(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public List<Presupuesto> presupuestos(long obra) {
        return jdbc.query("""
                SELECT numero, importe, fecha, usuario, motivo FROM presupuestos WHERE proyecto_id = ? ORDER BY numero DESC
                """, (fila, indice) -> new Presupuesto(fila.getLong("numero"), fila.getBigDecimal("importe"),
                fila.getTimestamp("fecha").toInstant(), fila.getString("usuario"), fila.getString("motivo")), obra);
    }

    @Override
    @Transactional
    public Presupuesto presupuestar(long obra, BigDecimal importe, String motivo, String usuario) {
        jdbc.queryForObject("SELECT id FROM proyectos WHERE id = ? FOR UPDATE", Long.class, obra);
        var ultimo = jdbc.queryForObject(
                "SELECT COALESCE(MAX(numero), 0) FROM presupuestos WHERE proyecto_id = ?", Long.class, obra);
        long numero = ultimo + 1;
        var fecha = Instant.now().truncatedTo(ChronoUnit.MILLIS);
        jdbc.update("""
                INSERT INTO presupuestos (proyecto_id, numero, importe, fecha, usuario, motivo)
                VALUES (?, ?, ?, ?, ?, ?)
                """, obra, numero, importe, Timestamp.from(fecha), usuario, motivo);
        return new Presupuesto(numero, importe, fecha, usuario, motivo);
    }

    @Override
    public List<Gasto> gastos(long obra) {
        return jdbc.query("SELECT id, importe, fecha, usuario, concepto FROM gastos WHERE proyecto_id = ? ORDER BY id DESC",
                (fila, indice) -> new Gasto(fila.getLong("id"), fila.getBigDecimal("importe"),
                fila.getTimestamp("fecha").toInstant(), fila.getString("usuario"), fila.getString("concepto")), obra);
    }

    @Override
    public Gasto gastar(long obra, BigDecimal importe, String concepto, String usuario) {
        var fecha = Instant.now().truncatedTo(ChronoUnit.MILLIS);
        var clave = new GeneratedKeyHolder();
        jdbc.update(conexion -> {
            var consulta = conexion.prepareStatement("""
                    INSERT INTO gastos (proyecto_id, importe, fecha, usuario, concepto) VALUES (?, ?, ?, ?, ?)
                    """, Statement.RETURN_GENERATED_KEYS);
            consulta.setLong(1, obra);
            consulta.setBigDecimal(2, importe);
            consulta.setTimestamp(3, Timestamp.from(fecha));
            consulta.setString(4, usuario);
            consulta.setString(5, concepto);
            return consulta;
        }, clave);
        return new Gasto(clave.getKey().longValue(), importe, fecha, usuario, concepto);
    }
}
