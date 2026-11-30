package com.constructora.modulos.usuariosyroles.infraestructura;

import com.constructora.modulos.usuariosyroles.aplicacion.RepositorioCuentas;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

final class VigenciaSesion extends OncePerRequestFilter {
    private final RepositorioCuentas cuentas;

    VigenciaSesion(RepositorioCuentas cuentas) {
        this.cuentas = cuentas;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest solicitud, HttpServletResponse respuesta,
                                    FilterChain cadena) throws ServletException, IOException {
        var autenticacion = SecurityContextHolder.getContext().getAuthentication();
        if (autenticacion != null && autenticacion.getPrincipal() instanceof UsuarioAutenticado usuario
                && cuentas.buscar(usuario.getUsername()).filter(cuenta -> cuenta.habilitada()
                && cuenta.revision() == usuario.revision()).isEmpty()) {
            var sesion = solicitud.getSession(false);
            if (sesion != null) sesion.invalidate();
            SecurityContextHolder.clearContext();
        }
        cadena.doFilter(solicitud, respuesta);
    }
}
