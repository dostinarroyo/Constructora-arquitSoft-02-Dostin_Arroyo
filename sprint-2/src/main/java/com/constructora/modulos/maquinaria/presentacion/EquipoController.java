package com.constructora.modulos.maquinaria.presentacion;

import com.constructora.modulos.maquinaria.aplicacion.GestionarEquipos;
import com.constructora.modulos.maquinaria.dominio.Equipo;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import java.security.Principal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/equipos")
class EquipoController {
    private final GestionarEquipos equipos;

    EquipoController(GestionarEquipos equipos) { this.equipos = equipos; }

    record Solicitud(String nombre, Equipo.Estado estado, Long proyectoId, Equipo.Ficha ficha) {
        Equipo datos() { return Equipo.datos(nombre, estado, proyectoId, ficha); }
    }

    @GetMapping
    List<Equipo> listar() { return equipos.listar(); }

    @GetMapping("/historial")
    List<Equipo.Evento> historial() { return equipos.historial(); }

    @GetMapping("/{id}")
    ResponseEntity<Equipo> buscar(@PathVariable long id) { return ResponseEntity.of(equipos.buscar(id)); }

    @PostMapping
    @Transactional(isolation = Isolation.READ_COMMITTED)
    ResponseEntity<Equipo> crear(@RequestBody Solicitud equipo, Principal usuario) {
        return ResponseEntity.status(201).body(equipos.crear(equipo.datos(), usuario.getName()));
    }

    @PutMapping("/{id}")
    @Transactional(isolation = Isolation.READ_COMMITTED)
    ResponseEntity<Equipo> actualizar(@PathVariable long id, @RequestBody Solicitud equipo, Principal usuario) {
        return ResponseEntity.of(equipos.actualizar(id, equipo.datos(), usuario.getName()));
    }

    @PostMapping("/{id}/operaciones")
    @Transactional(isolation = Isolation.READ_COMMITTED)
    ResponseEntity<Equipo> operar(@PathVariable long id, @RequestBody Equipo.Operacion operacion, Principal usuario) {
        return ResponseEntity.of(equipos.operar(id, operacion, usuario.getName()));
    }

    @ExceptionHandler(IllegalArgumentException.class)
    ResponseEntity<Map<String, String>> entradaInvalida(IllegalArgumentException error) {
        return ResponseEntity.badRequest().body(Map.of("mensaje", error.getMessage()));
    }

    @ExceptionHandler(IllegalStateException.class)
    ResponseEntity<Map<String, String>> conflicto(IllegalStateException error) {
        return ResponseEntity.status(409).body(Map.of("mensaje", error.getMessage()));
    }
}