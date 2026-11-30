package com.constructora.modulos.usuariosyroles.dominio;

import java.time.Instant;
import java.util.List;

public final class Administracion {
    private Administracion() {}
    public record Perfil(String usuario, Cuenta.Rol rol, boolean activa, String nombres, String correo, Instant acceso) {}
    public record Usuarios(long total, long activos, long filtrados, List<Cuenta.Rol> roles, List<Perfil> filas) {}
    public record Evento(long id, Instant fecha, String actor, String modulo, String operacion, String registro, int resultado) {}
}
