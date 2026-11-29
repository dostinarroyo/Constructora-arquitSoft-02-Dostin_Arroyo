package com.constructora.modulos.usuariosyroles.presentacion;

import com.constructora.modulos.usuariosyroles.aplicacion.GestionarCuentas;
import com.constructora.modulos.usuariosyroles.dominio.Administracion.Evento;
import com.constructora.modulos.usuariosyroles.dominio.Administracion.Usuarios;
import com.constructora.modulos.usuariosyroles.dominio.Cuenta.Rol;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;

import static org.springframework.http.HttpStatus.CREATED;
import static org.springframework.http.HttpStatus.NOT_FOUND;

@RestController
@RequestMapping("/api/usuarios")
class UsuariosController {
    private final GestionarCuentas cuentas;

    UsuariosController(GestionarCuentas cuentas) {
        this.cuentas = cuentas;
    }

    record Alta(String usuario, String clave, Rol rol, String nombres, String correo) {
        @Override public String toString() { return "Alta de cuenta"; }
    }
    record Cambio(Rol rol, Boolean activa) {}
    record Perfil(Rol rol, String nombres, String correo) {
        @Override public String toString() { return "Edición de perfil"; }
    }
    record Clave(String clave) {
        @Override public String toString() { return "Restablecimiento de contraseña"; }
    }

    @GetMapping("/gestion")
    Usuarios consultar(@RequestParam(required=false) String texto, @RequestParam(required=false) Rol rol,
                     @RequestParam(required=false) Boolean activa, @RequestParam(defaultValue="1") int pagina) {
        return cuentas.consultar(texto, rol, activa, pagina);
    }

    @GetMapping("/auditoria")
    List<Evento> auditoria(@RequestParam(required=false) Long antes) {
        return cuentas.auditoria(antes);
    }

    @PutMapping("/{usuario}/perfil")
    ResponseEntity<Void> perfil(@PathVariable String usuario, @RequestBody Perfil perfil) {
        if (!cuentas.editar(usuario, perfil.rol(), perfil.nombres(), perfil.correo()))
            throw new ResponseStatusException(NOT_FOUND);
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/{usuario}/clave")
    ResponseEntity<Void> clave(@PathVariable String usuario, @RequestBody Clave clave) {
        if (!cuentas.restablecer(usuario, clave.clave())) throw new ResponseStatusException(NOT_FOUND);
        return ResponseEntity.noContent().build();
    }

    @GetMapping
    List<GestionarCuentas.Vista> listar() {
        return cuentas.listar();
    }

    @PostMapping
    ResponseEntity<GestionarCuentas.Vista> crear(@RequestBody Alta alta, HttpServletRequest solicitud) {
        var cuenta = cuentas.crear(alta.usuario(), alta.clave(), alta.rol(), alta.nombres(), alta.correo());
        solicitud.setAttribute("registroAuditoria", cuenta.usuario());
        return ResponseEntity.status(CREATED).body(cuenta);
    }

    @PutMapping("/{usuario}")
    ResponseEntity<Void> actualizar(@PathVariable String usuario, @RequestBody Cambio cambio) {
        if (!cuentas.actualizar(usuario, cambio.rol(), cambio.activa())) {
            throw new ResponseStatusException(NOT_FOUND);
        }
        return ResponseEntity.noContent().build();
    }

    @ExceptionHandler(IllegalArgumentException.class)
    ResponseEntity<Map<String, String>> entradaInvalida(IllegalArgumentException error) {
        return ResponseEntity.badRequest().body(Map.of("mensaje", error.getMessage()));
    }

    @ExceptionHandler(DuplicateKeyException.class)
    ResponseEntity<Map<String, String>> duplicada() {
        return ResponseEntity.status(409).body(Map.of("mensaje", "El nombre de usuario ya está registrado."));
    }
}
