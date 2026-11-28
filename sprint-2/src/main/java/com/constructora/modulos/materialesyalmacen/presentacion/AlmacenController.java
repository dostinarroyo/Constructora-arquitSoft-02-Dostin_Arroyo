package com.constructora.modulos.materialesyalmacen.presentacion;

import com.constructora.modulos.materialesyalmacen.aplicacion.GestionarAlmacen;
import com.constructora.modulos.materialesyalmacen.dominio.Material;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.security.Principal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/materiales")
class AlmacenController {
    private final GestionarAlmacen almacen;

    AlmacenController(GestionarAlmacen almacen) {
        this.almacen = almacen;
    }

    record Alta(String nombre, String unidad) {}
    record Operacion(Material.Tipo tipo, BigDecimal cantidad, Long proyectoId) {}

    @GetMapping
    List<Material> listar() {
        return almacen.listar();
    }

    @PostMapping
    ResponseEntity<Material> alta(@RequestBody Alta alta) {
        return ResponseEntity.status(201).body(almacen.crear(alta.nombre(), alta.unidad()));
    }

    @GetMapping("/{id}/movimientos")
    ResponseEntity<List<Material.Movimiento>> movimientos(@PathVariable long id) {
        return ResponseEntity.of(almacen.movimientos(id));
    }

    @PostMapping("/{id}/movimientos")
    @Transactional
    ResponseEntity<Material.Movimiento> registrar(@PathVariable long id, @RequestBody Operacion operacion,
                                                  Principal usuario) {
        return almacen.registrar(id, operacion.tipo(), operacion.cantidad(), operacion.proyectoId(), usuario.getName())
                .map(movimiento -> ResponseEntity.status(201).body(movimiento))
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @ExceptionHandler(IllegalArgumentException.class)
    ResponseEntity<Map<String, String>> entradaInvalida(IllegalArgumentException error) {
        return ResponseEntity.badRequest().body(Map.of("mensaje", error.getMessage()));
    }

    @ExceptionHandler(IllegalStateException.class)
    ResponseEntity<Map<String, String>> stockInsuficiente(IllegalStateException error) {
        return ResponseEntity.status(409).body(Map.of("mensaje", error.getMessage()));
    }
}
