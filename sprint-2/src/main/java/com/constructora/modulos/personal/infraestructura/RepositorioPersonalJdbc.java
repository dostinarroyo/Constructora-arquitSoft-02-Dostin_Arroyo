package com.constructora.modulos.personal.infraestructura;

import com.constructora.modulos.personal.aplicacion.RepositorioPersonal;
import com.constructora.modulos.personal.dominio.Trabajador;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Statement;
import java.sql.Types;
import java.util.List;
import java.util.Optional;

@Repository
class RepositorioPersonalJdbc implements RepositorioPersonal {
    private static final String FICHA = "SELECT id, nombres, apellidos, dni, cargo, activo FROM trabajadores";
    private static final RowMapper<Trabajador> TRABAJADOR = (fila, indice) -> new Trabajador(fila.getLong("id"),
            fila.getString("nombres"), fila.getString("apellidos"), fila.getString("dni"),
            fila.getString("cargo"), fila.getBoolean("activo"));
    private final JdbcTemplate jdbc;

    RepositorioPersonalJdbc(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    @Override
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
        return conId(clave.getKey().longValue(), ficha);
    }

    @Override
    public Optional<Trabajador> actualizar(long id, Trabajador ficha) {
        int filas = jdbc.update("UPDATE trabajadores SET nombres=?, apellidos=?, dni=?, cargo=?, activo=? WHERE id=?",
                ficha.nombres(), ficha.apellidos(), ficha.dni(), ficha.cargo(), ficha.activo(), id);
        return filas > 0 ? Optional.of(conId(id, ficha)) : jdbc.query(FICHA + " WHERE id = ?", TRABAJADOR, id).stream().findFirst();
    }

    @Override
    public List<Trabajador> listar() { return jdbc.query(FICHA + " ORDER BY apellidos, nombres, id", TRABAJADOR); }

    @Override
    @Transactional
    public Optional<Trabajador.Asignacion> asignar(long trabajador, long obra, Long actividad) {
        var ficha = jdbc.query(FICHA + " WHERE id = ? FOR UPDATE", TRABAJADOR, trabajador).stream().findFirst();
        if (ficha.isEmpty()) return Optional.empty();
        if (!ficha.get().activo()) throw new IllegalArgumentException("El trabajador está inactivo.");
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
        return Optional.of(new Trabajador.Asignacion(clave.getKey().longValue(), trabajador, obra, actividad));
    }

    @Override
    public List<Trabajador.Asignacion> asignaciones() {
        return jdbc.query("SELECT id, trabajador_id, proyecto_id, actividad_id FROM asignaciones_personal ORDER BY id DESC",
                (fila, indice) -> new Trabajador.Asignacion(fila.getLong("id"), fila.getLong("trabajador_id"),
                        fila.getLong("proyecto_id"), fila.getObject("actividad_id", Long.class)));
    }

    private Trabajador conId(long id, Trabajador ficha) {
        return new Trabajador(id, ficha.nombres(), ficha.apellidos(), ficha.dni(), ficha.cargo(), ficha.activo());
    }
}
