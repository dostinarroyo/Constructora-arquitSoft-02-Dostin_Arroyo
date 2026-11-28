package com.constructora.modulos.usuariosyroles.infraestructura;

import com.constructora.modulos.usuariosyroles.aplicacion.RepositorioCuentas;
import com.constructora.modulos.usuariosyroles.dominio.Cuenta;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.List;

@Repository
class RepositorioCuentasJdbc implements RepositorioCuentas {
    private static final RowMapper<Cuenta> MAPA = (fila, indice) -> new Cuenta(fila.getString("usuario"),
            fila.getString("hash_clave"), Cuenta.Rol.valueOf(fila.getString("rol")),
            fila.getBoolean("activa"), fila.getLong("revision"));
    private final JdbcTemplate jdbc;

    RepositorioCuentasJdbc(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public Optional<Cuenta> buscar(String usuario) {
        return jdbc.query("""
                SELECT usuario, hash_clave, rol, activa, revision FROM cuentas WHERE usuario = ?
                """, MAPA, usuario).stream().findFirst();
    }

    @Override
    public void crear(Cuenta cuenta) {
        jdbc.update("INSERT INTO cuentas (usuario, hash_clave, rol, activa, revision) VALUES (?, ?, ?, ?, ?)",
                cuenta.usuario(), cuenta.hash(), cuenta.rol().name(), cuenta.activa(), cuenta.revision());
    }

    @Override
    public List<Cuenta> listar() {
        return jdbc.query("SELECT usuario, hash_clave, rol, activa, revision FROM cuentas ORDER BY usuario", MAPA);
    }

    @Override
    public boolean actualizarOperativa(String usuario, Cuenta.Rol rol, boolean activa) {
        return jdbc.update("""
                UPDATE cuentas SET rol = ?, activa = ?, revision = revision + 1
                WHERE usuario = ? AND rol <> 'ADMINISTRADOR'
                """,
                rol.name(), activa, usuario) > 0;
    }
}
