package com.constructora.modulos.usuariosyroles.aplicacion;

import com.constructora.modulos.usuariosyroles.dominio.Cuenta;

import java.util.Optional;
import java.util.List;

public interface RepositorioCuentas {
    Optional<Cuenta> buscar(String usuario);
    void crear(Cuenta cuenta);
    List<Cuenta> listar();
    boolean actualizarOperativa(String usuario, Cuenta.Rol rol, boolean activa);
}
