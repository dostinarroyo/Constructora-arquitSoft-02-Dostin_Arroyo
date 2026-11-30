package com.constructora.modulos.usuariosyroles.presentacion;

import org.springframework.security.core.Authentication;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
class SesionController {
    record Proteccion(String headerName, String parameterName, String token) {}
    record UsuarioSesion(String usuario, String rol) {}

    @GetMapping("/sesion")
    UsuarioSesion sesion(Authentication autenticacion) {
        String rol = autenticacion.getAuthorities().iterator().next().getAuthority().substring(5);
        return new UsuarioSesion(autenticacion.getName(), rol);
    }

    @GetMapping("/sesion/csrf")
    Proteccion csrf(CsrfToken token) {
        return new Proteccion(token.getHeaderName(), token.getParameterName(), token.getToken());
    }
}
