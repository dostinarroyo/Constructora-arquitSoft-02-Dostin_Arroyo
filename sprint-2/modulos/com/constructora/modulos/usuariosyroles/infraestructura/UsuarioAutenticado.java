package com.constructora.modulos.usuariosyroles.infraestructura;

import com.constructora.modulos.usuariosyroles.dominio.Cuenta;
import org.springframework.security.core.authority.AuthorityUtils;
import org.springframework.security.core.userdetails.User;

final class UsuarioAutenticado extends User {
    private final long revision;

    UsuarioAutenticado(Cuenta cuenta) {
        super(cuenta.usuario(), cuenta.hash(), cuenta.habilitada(), true, true, true,
                AuthorityUtils.createAuthorityList("ROLE_" + cuenta.rol().name()));
        this.revision = cuenta.revision();
    }

    long revision() {
        return revision;
    }
}
