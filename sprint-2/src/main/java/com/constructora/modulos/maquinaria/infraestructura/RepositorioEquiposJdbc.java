package com.constructora.modulos.maquinaria.infraestructura;

import com.constructora.modulos.maquinaria.aplicacion.RepositorioEquipos;
import com.constructora.modulos.maquinaria.dominio.Equipo;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Repository;

import java.sql.Statement;
import java.sql.Types;
import java.util.List;
import java.util.Optional;

@Repository
class RepositorioEquiposJdbc implements RepositorioEquipos {
    private static final String CONSULTA = "SELECT id, nombre, estado, proyecto_id FROM equipos";
    private static final RowMapper<Equipo> MAPA = (fila, indice) -> new Equipo(fila.getLong("id"),
            fila.getString("nombre"), Equipo.Estado.valueOf(fila.getString("estado")),
            fila.getObject("proyecto_id", Long.class));
    private final JdbcTemplate jdbc;

    RepositorioEquiposJdbc(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    @Override
    public Equipo crear(Equipo equipo) {
        var clave = new GeneratedKeyHolder();
        jdbc.update(conexion -> {
            var consulta = conexion.prepareStatement(
                    "INSERT INTO equipos (nombre, estado, proyecto_id) VALUES (?, ?, ?)", Statement.RETURN_GENERATED_KEYS);
            consulta.setString(1, equipo.nombre());
            consulta.setString(2, equipo.estado().name());
            consulta.setObject(3, equipo.proyectoId(), Types.BIGINT);
            return consulta;
        }, clave);
        return new Equipo(clave.getKey().longValue(), equipo.nombre(), equipo.estado(), equipo.proyectoId());
    }

    @Override
    public Optional<Equipo> buscar(long id) {
        return jdbc.query(CONSULTA + " WHERE id = ?", MAPA, id).stream().findFirst();
    }

    @Override
    public Optional<Equipo> actualizar(long id, Equipo datos) {
        int filas = jdbc.update("UPDATE equipos SET nombre = ?, estado = ?, proyecto_id = ? WHERE id = ?",
                datos.nombre(), datos.estado().name(), datos.proyectoId(), id);
        return filas == 0 ? buscar(id) : Optional.of(new Equipo(id, datos.nombre(), datos.estado(), datos.proyectoId()));
    }

    @Override
    public List<Equipo> listar() { return jdbc.query(CONSULTA + " ORDER BY id", MAPA); }
}
