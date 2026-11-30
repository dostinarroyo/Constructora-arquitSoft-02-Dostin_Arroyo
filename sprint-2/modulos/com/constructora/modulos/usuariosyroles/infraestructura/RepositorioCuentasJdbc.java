package com.constructora.modulos.usuariosyroles.infraestructura;

import com.constructora.modulos.usuariosyroles.aplicacion.RepositorioCuentas;
import com.constructora.modulos.usuariosyroles.dominio.Cuenta;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;
import java.util.List;
import java.util.ArrayList;
import java.time.Instant;
import java.sql.Timestamp;
import static com.constructora.modulos.usuariosyroles.dominio.Administracion.*;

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
    @Transactional
    public void crearConPerfil(Cuenta cuenta, String nombres, String correo) {
        crear(cuenta);
        if (nombres != null || correo != null) guardarPerfil(cuenta.usuario(), nombres, correo);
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

    @Override
    @Transactional
    public boolean editarPerfil(String usuario, Cuenta.Rol rol, String nombres, String correo) {
        var actual = jdbc.query("SELECT rol FROM cuentas WHERE usuario=? FOR UPDATE",
                (r,i)->Cuenta.Rol.valueOf(r.getString(1)), usuario).stream().findFirst().orElse(null);
        if (actual == null || actual != rol && (actual == Cuenta.Rol.ADMINISTRADOR || rol == Cuenta.Rol.ADMINISTRADOR))
            return false;
        if (actual != rol) jdbc.update("UPDATE cuentas SET rol=?,revision=revision+1 WHERE usuario=?",rol.name(),usuario);
        guardarPerfil(usuario, nombres, correo);
        return true;
    }

    @Override
    public Usuarios consultar(String texto, Cuenta.Rol rol, Boolean activa, int pagina) {
        var filtro = new StringBuilder(" FROM cuentas c LEFT JOIN perfil_cuenta p ON p.usuario=c.usuario WHERE 1=1");
        var argumentos = new ArrayList<Object>();
        if (texto != null && !texto.isBlank()) {
            filtro.append(" AND (LOCATE(?,LOWER(c.usuario))>0 OR LOCATE(?,LOWER(p.nombres))>0 OR LOCATE(?,LOWER(p.correo))>0)");
            for (int i=0;i<3;i++) argumentos.add(texto);
        }
        if (rol != null) { filtro.append(" AND c.rol=?"); argumentos.add(rol.name()); }
        if (activa != null) { filtro.append(" AND c.activa=?"); argumentos.add(activa); }
        long filtrados = jdbc.queryForObject("SELECT COUNT(*)"+filtro, Long.class, argumentos.toArray());
        argumentos.add((long)(pagina-1)*10);
        var perfiles = jdbc.query("""
                SELECT c.usuario,c.rol,c.activa,p.nombres,p.correo,
                  (SELECT MAX(a.fecha) FROM auditoria_operaciones a WHERE a.actor=c.usuario AND a.operacion='Inicio de sesión') acceso
                """+filtro+" ORDER BY c.usuario LIMIT 10 OFFSET ?", (r,i)->{
            var acceso = r.getTimestamp("acceso");
            return new Perfil(r.getString("usuario"),Cuenta.Rol.valueOf(r.getString("rol")),r.getBoolean("activa"),
                    r.getString("nombres"),r.getString("correo"),acceso==null?null:acceso.toInstant());
        }, argumentos.toArray());
        return new Usuarios(jdbc.queryForObject("SELECT COUNT(*) FROM cuentas", Long.class),
                jdbc.queryForObject("SELECT COUNT(*) FROM cuentas WHERE activa=TRUE", Long.class),
                filtrados,List.of(Cuenta.Rol.values()).stream().filter(Cuenta.Rol::vigente).toList(),perfiles);
    }

    private void guardarPerfil(String usuario, String nombres, String correo) {
        if (jdbc.queryForObject("SELECT COUNT(*) FROM perfil_cuenta WHERE usuario=?", Long.class, usuario)==0)
            jdbc.update("INSERT INTO perfil_cuenta VALUES (?,?,?)",usuario,nombres,correo);
        else jdbc.update("UPDATE perfil_cuenta SET nombres=?,correo=? WHERE usuario=?",nombres,correo,usuario);
    }

    @Override
    public boolean cambiarClave(String usuario, String hash) {
        return jdbc.update("UPDATE cuentas SET hash_clave=?,revision=revision+1 WHERE usuario=?",hash,usuario)>0;
    }

    @Override
    public List<Evento> auditoria(Long antes) {
        return jdbc.query("""
                SELECT id,fecha,actor,modulo,operacion,registro,resultado FROM auditoria_operaciones
                WHERE id<? ORDER BY id DESC LIMIT 20
                """,(r,i)->new Evento(r.getLong("id"),r.getTimestamp("fecha").toInstant(),r.getString("actor"),
                r.getString("modulo"),r.getString("operacion"),r.getString("registro"),r.getInt("resultado")),
                antes==null?Long.MAX_VALUE:antes);
    }

    @Override
    public void registrar(String actor, String modulo, String operacion, String registro, int resultado) {
        jdbc.update("INSERT INTO auditoria_operaciones (fecha,actor,modulo,operacion,registro,resultado) VALUES (?,?,?,?,?,?)",
                Timestamp.from(Instant.now()),actor,modulo,operacion,registro,resultado);
    }
}
