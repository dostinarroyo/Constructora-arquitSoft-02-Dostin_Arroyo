package com.constructora.modulos.maquinaria.presentacion;

import com.constructora.modulos.maquinaria.aplicacion.GestionarEquipos;
import com.constructora.modulos.maquinaria.dominio.Equipo;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/equipos")
class EquipoController {
    private final GestionarEquipos equipos;

    EquipoController(GestionarEquipos equipos) { this.equipos = equipos; }

    record Solicitud(String nombre, Equipo.Estado estado, Long proyectoId) {}

    @GetMapping
    List<Equipo> listar() { return equipos.listar(); }

    @GetMapping("/{id}")
    ResponseEntity<Equipo> buscar(@PathVariable long id) { return ResponseEntity.of(equipos.buscar(id)); }

    @PostMapping
    @Transactional
    ResponseEntity<Equipo> crear(@RequestBody Solicitud equipo) {
        return ResponseEntity.status(201).body(equipos.crear(equipo.nombre(), equipo.estado(), equipo.proyectoId()));
    }

    @PutMapping("/{id}")
    @Transactional
    ResponseEntity<Equipo> actualizar(@PathVariable long id, @RequestBody Solicitud equipo) {
        return ResponseEntity.of(equipos.actualizar(id, equipo.nombre(), equipo.estado(), equipo.proyectoId()));
    }

    @ExceptionHandler(IllegalArgumentException.class)
    ResponseEntity<Map<String, String>> entradaInvalida(IllegalArgumentException error) {
        return ResponseEntity.badRequest().body(Map.of("mensaje", error.getMessage()));
    }
}
