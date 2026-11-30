package com.constructora.modulos.finanzas.infraestructura.persistencia;

import com.constructora.modulos.finanzas.aplicacion.caso.CalcularValorizacion.Resultado;
import com.constructora.modulos.finanzas.aplicacion.puerto.salida.RepositorioValorizaciones;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Repository;

import java.sql.Statement;
import java.util.Optional;

@Repository
public class RepositorioValorizacionesJdbc implements RepositorioValorizaciones {

    private final JdbcTemplate jdbc;
    private final ObjectMapper json;

    public RepositorioValorizacionesJdbc(JdbcTemplate jdbc, ObjectMapper json) {
        this.jdbc = jdbc;
        this.json = json;
    }

    @Override
    public long guardar(Resultado valorizacion) {
        try {
            var detalle = json.writeValueAsString(valorizacion);
            var clave = new GeneratedKeyHolder();
            jdbc.update(conexion -> {
                var consulta = conexion.prepareStatement(
                        "INSERT INTO valorizaciones (detalle) VALUES (?)", Statement.RETURN_GENERATED_KEYS);
                consulta.setString(1, detalle);
                return consulta;
            }, clave);
            return clave.getKey().longValue();
        } catch (JsonProcessingException error) {
            throw new IllegalStateException("Error al preparar la valorización para guardar", error);
        }
    }

    @Override
    public Optional<Resultado> buscar(long id) {
        return jdbc.query("SELECT detalle FROM valorizaciones WHERE id = ?", (fila, numero) -> {
            try {
                return json.readValue(fila.getString("detalle"), Resultado.class);
            } catch (JsonProcessingException error) {
                throw new IllegalStateException("Error al leer la valorización guardada", error);
            }
        }, id).stream().findFirst();
    }
}
