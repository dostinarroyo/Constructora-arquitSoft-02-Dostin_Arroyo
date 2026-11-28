package com.constructora.modulos.personal.presentacion;

import com.constructora.modulos.personal.aplicacion.GestionarPersonal;
import com.constructora.modulos.personal.dominio.Trabajador;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import jakarta.servlet.http.HttpServletRequest;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/personal")
class PersonalController {
    private final GestionarPersonal personal;

    PersonalController(GestionarPersonal personal) { this.personal = personal; }

    record Ficha(String nombres, String apellidos, String dni, String cargo, Boolean activo) {
        Trabajador validar() { return Trabajador.ficha(nombres, apellidos, dni, cargo, activo); }
    }

    record Resumen(long id, String nombres, String apellidos, String cargo, boolean activo) {}
    record Asignar(long trabajadorId, long proyectoId, Long actividadId) {}

    @GetMapping
    List<?> listar(HttpServletRequest solicitud) {
        var fichas = personal.listar();
        if (solicitud.isUserInRole("PERSONAL")) return fichas;
        return fichas.stream().map(ficha -> new Resumen(ficha.id(), ficha.nombres(), ficha.apellidos(), ficha.cargo(),
                ficha.activo())).toList();
    }

    @PostMapping
    ResponseEntity<Trabajador> crear(@RequestBody Ficha ficha) {
        return ResponseEntity.status(201).body(personal.crear(ficha.validar()));
    }

    @PutMapping("/{id}")
    ResponseEntity<Trabajador> actualizar(@PathVariable long id, @RequestBody Ficha ficha) {
        return ResponseEntity.of(personal.actualizar(id, ficha.validar()));
    }

    @GetMapping("/asignaciones")
    List<Trabajador.Asignacion> asignaciones() { return personal.asignaciones(); }

    @PostMapping("/asignaciones")
    @Transactional
    ResponseEntity<Trabajador.Asignacion> asignar(@RequestBody Asignar datos) {
        return personal.asignar(datos.trabajadorId(), datos.proyectoId(), datos.actividadId())
                .map(asignacion -> ResponseEntity.status(201).body(asignacion))
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @ExceptionHandler(IllegalArgumentException.class)
    ResponseEntity<Map<String, String>> entradaInvalida(IllegalArgumentException error) {
        return ResponseEntity.badRequest().body(Map.of("mensaje", error.getMessage()));
    }

    @ExceptionHandler(DuplicateKeyException.class)
    ResponseEntity<Map<String, String>> duplicado() {
        return ResponseEntity.status(409).body(Map.of("mensaje", "El DNI ya está registrado."));
    }
}
