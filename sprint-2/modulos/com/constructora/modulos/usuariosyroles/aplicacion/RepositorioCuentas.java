package com.constructora.modulos.usuariosyroles.aplicacion;

import com.constructora.modulos.usuariosyroles.dominio.Cuenta;

import java.util.Optional;
import java.util.List;
import static com.constructora.modulos.usuariosyroles.dominio.Administracion.*;

public interface RepositorioCuentas {
    Optional<Cuenta> buscar(String usuario);
    void crear(Cuenta cuenta);
    void crearConPerfil(Cuenta cuenta, String nombres, String correo);
    List<Cuenta> listar();
    boolean actualizarOperativa(String usuario, Cuenta.Rol rol, boolean activa);
    boolean editarPerfil(String usuario, Cuenta.Rol rol, String nombres, String correo);
    Usuarios consultar(String texto, Cuenta.Rol rol, Boolean activa, int pagina);
    boolean cambiarClave(String usuario, String hash);
    List<Evento> auditoria(Long antes);
    void registrar(String actor, String modulo, String operacion, String registro, int resultado);
}
