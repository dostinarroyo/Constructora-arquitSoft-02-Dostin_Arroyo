package com.constructora.modulos.materialesyalmacen.presentacion;

import com.constructora.modulos.materialesyalmacen.aplicacion.GestionarAlmacen;
import com.constructora.modulos.materialesyalmacen.dominio.Material;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.security.Principal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/materiales")
class AlmacenController {
    private final GestionarAlmacen almacen;

    AlmacenController(GestionarAlmacen almacen) {
        this.almacen = almacen;
    }

    record Alta(String nombre, String unidad, Material.Ficha ficha) {}
    record Archivo(String motivo) {}
    record Entrega(Material material, Material.Movimiento movimiento) {}
    record Consumo(long materialId, String nombre, String unidad, BigDecimal entregado, BigDecimal devuelto, BigDecimal neto) {}
    record Operacion(Material.Tipo tipo, BigDecimal cantidad, Long proyectoId, Material.Operacion detalle) {}

    @GetMapping
    List<Material> listar() {
        return almacen.listar();
    }

    @PostMapping
    ResponseEntity<Material> alta(@RequestBody Alta alta) {
        return ResponseEntity.status(201).body(almacen.crear(alta.nombre(), alta.unidad(), alta.ficha()));
    }

    @PutMapping("/{id}")
    ResponseEntity<Material> editar(@PathVariable long id, @RequestBody Alta alta) {
        return ResponseEntity.of(almacen.editar(id, alta.nombre(), alta.unidad(), alta.ficha()));
    }

    @PostMapping("/{id}/archivo")
    ResponseEntity<Void> archivar(@PathVariable long id, @RequestBody Archivo archivo, Principal usuario) {
        return almacen.archivar(id, usuario.getName(), archivo.motivo())
                ? ResponseEntity.noContent().build() : ResponseEntity.notFound().build();
    }

    @GetMapping("/kardex")
    List<Material.Movimiento> kardex() { return almacen.kardex(); }

    @GetMapping("/entregas/{obra}")
    List<Entrega> entregas(@PathVariable long obra) {
        var materiales = materialesPorId();
        return almacen.entregas(obra).stream().map(m -> new Entrega(materiales.get(m.materialId()), m)).toList();
    }

    @GetMapping("/consumo/{obra}")
    List<Consumo> consumo(@PathVariable long obra, @RequestParam(required = false) LocalDate desde,
                          @RequestParam(required = false) LocalDate hasta) {
        var totales = almacen.consumo(obra, desde, hasta);
        var materiales = materialesPorId();
        return totales.stream().map(total -> {
            var material = materiales.get(total.materialId());
            return new Consumo(total.materialId(), material.nombre(), material.unidad(), total.entregado(),
                    total.devuelto(), total.neto());
        }).toList();
    }

    private Map<Long, Material> materialesPorId() {
        return almacen.listar().stream().collect(Collectors.toMap(Material::id, Function.identity()));
    }

    @GetMapping("/{id}/movimientos")
    ResponseEntity<List<Material.Movimiento>> movimientos(@PathVariable long id) {
        return ResponseEntity.of(almacen.movimientos(id));
    }

    @PostMapping("/{id}/movimientos")
    @Transactional(isolation = Isolation.READ_COMMITTED)
    ResponseEntity<Material.Movimiento> registrar(@PathVariable long id, @RequestBody Operacion operacion,
                                                  Principal usuario) {
        return almacen.registrar(id, operacion.tipo(), operacion.cantidad(), operacion.proyectoId(), usuario.getName(), operacion.detalle())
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
