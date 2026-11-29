package com.constructora.modulos.usuariosyroles.aplicacion;

import com.constructora.modulos.usuariosyroles.dominio.Cuenta;
import com.constructora.modulos.usuariosyroles.dominio.Cuenta.Rol;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Locale;
import java.util.function.UnaryOperator;
import org.springframework.transaction.annotation.Transactional;
import com.constructora.modulos.usuariosyroles.dominio.Administracion.Evento;
import com.constructora.modulos.usuariosyroles.dominio.Administracion.Usuarios;

public class GestionarCuentas {
    private final RepositorioCuentas cuentas;
    private final UnaryOperator<String> codificar;

    public GestionarCuentas(RepositorioCuentas cuentas, UnaryOperator<String> codificar) {
        this.cuentas = cuentas;
        this.codificar = codificar;
    }

    public record Vista(String usuario, Rol rol, boolean activa) {
        static Vista de(Cuenta cuenta) {
            return new Vista(cuenta.usuario(), cuenta.rol(), cuenta.activa());
        }
    }

    public List<Vista> listar() {
        return cuentas.listar().stream().map(Vista::de).toList();
    }

    public Vista crear(String usuario, String clave, Rol rol) {
        return crear(usuario, clave, rol, null, null);
    }

    @Transactional
    public Vista crear(String usuario, String clave, Rol rol, String nombres, String correo) {
        exigirRolOperativo(rol);
        usuario = usuario == null ? "" : usuario.strip().toLowerCase(Locale.ROOT);
        if (!usuario.matches("[a-z0-9][a-z0-9._-]{2,63}") || usuario.equals("admin")) {
            throw new IllegalArgumentException("Usa entre 3 y 64 caracteres válidos para el usuario.");
        }
        var cuenta = new Cuenta(usuario, hash(clave), rol, true, 0);
        validarPerfil(nombres, correo);
        cuentas.crear(cuenta);
        if (nombres != null || correo != null) cuentas.guardarPerfil(usuario, nombres, correo);
        return Vista.de(cuenta);
    }

    public boolean actualizar(String usuario, Rol rol, Boolean activa) {
        exigirRolOperativo(rol);
        if (activa == null) throw new IllegalArgumentException("Indica el estado de la cuenta.");
        return cuentas.actualizarOperativa(usuario, rol, activa);
    }

    @Transactional
    public boolean editar(String usuario, Rol rol, String nombres, String correo) {
        validarPerfil(nombres, correo);
        var actual = cuentas.buscar(usuario).orElse(null);
        if (actual == null) return false;
        if (rol != actual.rol()) {
            exigirRolOperativo(rol);
            if (!cuentas.cambiarRolOperativo(usuario, rol)) return false;
        }
        cuentas.guardarPerfil(usuario, nombres, correo);
        return true;
    }

    public boolean restablecer(String usuario, String clave) {
        return cuentas.cambiarClave(usuario, hash(clave));
    }

    public Usuarios consultar(String texto, Rol rol, Boolean activa, int pagina) {
        if (pagina < 1 || texto != null && texto.length() > 160)
            throw new IllegalArgumentException("Revisa los filtros de la consulta.");
        return cuentas.consultar(texto == null ? null : texto.strip().toLowerCase(Locale.ROOT), rol, activa, pagina);
    }

    public List<Evento> auditoria(Long antes) {
        return cuentas.auditoria(antes);
    }

    private String hash(String clave) {
        int longitud = clave == null ? 0 : clave.getBytes(StandardCharsets.UTF_8).length;
        if (longitud < 12 || longitud > 72 || clave.isBlank()) {
            throw new IllegalArgumentException("La contraseña debe tener entre 12 y 72 bytes.");
        }
        return codificar.apply(clave);
    }

    private void validarPerfil(String nombres, String correo) {
        if (nombres != null && (nombres.isBlank() || nombres.length() > 160)
                || correo != null && (correo.length() > 254 || !correo.matches("[^@\\s]+@[^@\\s]+\\.[^@\\s]+"))) {
            throw new IllegalArgumentException("Revisa los nombres y el correo electrónico.");
        }
    }

    private void exigirRolOperativo(Rol rol) {
        if (rol == null || rol == Rol.ADMINISTRADOR) {
            throw new IllegalArgumentException("Selecciona un rol operativo.");
        }
    }
}
