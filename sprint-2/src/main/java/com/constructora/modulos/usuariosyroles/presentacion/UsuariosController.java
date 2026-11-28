package com.constructora.modulos.usuariosyroles.presentacion;

import com.constructora.modulos.usuariosyroles.aplicacion.GestionarCuentas;
import com.constructora.modulos.usuariosyroles.dominio.Cuenta.Rol;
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

    record Alta(String usuario, String clave, Rol rol) {}
    record Cambio(Rol rol, Boolean activa) {}

    @GetMapping
    List<GestionarCuentas.Vista> listar() {
        return cuentas.listar();
    }

    @PostMapping
    ResponseEntity<GestionarCuentas.Vista> crear(@RequestBody Alta alta) {
        return ResponseEntity.status(CREATED).body(cuentas.crear(alta.usuario(), alta.clave(), alta.rol()));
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
