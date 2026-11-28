package com.constructora.modulos.usuariosyroles.aplicacion;

import com.constructora.modulos.usuariosyroles.dominio.Cuenta;
import com.constructora.modulos.usuariosyroles.dominio.Cuenta.Rol;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Locale;
import java.util.function.UnaryOperator;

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
        exigirRolOperativo(rol);
        usuario = usuario == null ? "" : usuario.strip().toLowerCase(Locale.ROOT);
        if (!usuario.matches("[a-z0-9][a-z0-9._-]{2,63}") || usuario.equals("admin")) {
            throw new IllegalArgumentException("Usa entre 3 y 64 caracteres válidos para el usuario.");
        }
        int longitud = clave == null ? 0 : clave.getBytes(StandardCharsets.UTF_8).length;
        if (longitud < 12 || longitud > 72 || clave.isBlank()) {
            throw new IllegalArgumentException("La contraseña debe tener entre 12 y 72 bytes.");
        }
        var cuenta = new Cuenta(usuario, codificar.apply(clave), rol, true, 0);
        cuentas.crear(cuenta);
        return Vista.de(cuenta);
    }

    public boolean actualizar(String usuario, Rol rol, Boolean activa) {
        exigirRolOperativo(rol);
        if (activa == null) throw new IllegalArgumentException("Indica el estado de la cuenta.");
        return cuentas.actualizarOperativa(usuario, rol, activa);
    }

    private void exigirRolOperativo(Rol rol) {
        if (rol == null || rol == Rol.ADMINISTRADOR) {
            throw new IllegalArgumentException("Selecciona un rol operativo.");
        }
    }
}
