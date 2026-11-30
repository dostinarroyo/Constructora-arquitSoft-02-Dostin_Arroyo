package com.constructora.modulos.personal.presentacion;

import com.constructora.modulos.personal.aplicacion.GestionarPersonal;
import com.constructora.modulos.personal.dominio.Trabajador;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import jakarta.servlet.http.HttpServletRequest;
import java.math.BigDecimal;
import java.security.Principal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import static com.constructora.modulos.personal.dominio.Trabajador.*;

@RestController
@RequestMapping("/api/personal")
class PersonalController {
    private final GestionarPersonal personal;

    PersonalController(GestionarPersonal personal) { this.personal = personal; }

    record Ficha(String nombres, String apellidos, String dni, String cargo, Boolean activo, String celular,
                 String especialidad, LocalDate ingreso, Modalidad modalidad, BigDecimal tarifa, String motivo) {
        Trabajador validar() {
            return Trabajador.ficha(nombres, apellidos, dni, cargo, activo, celular, especialidad, ingreso, modalidad, tarifa);
        }
    }

    record Resumen(long id, String nombres, String apellidos, String cargo, boolean activo, String especialidad) {}
    record Asignar(long trabajadorId, long proyectoId, Long actividadId, LocalDate inicio, LocalDate finEstimado,
                   String funcion, String observaciones, Long reemplaza, String motivo) {}
    record Cierre(String motivo) {}

    @GetMapping
    List<?> listar(HttpServletRequest solicitud) {
        var fichas = personal.listar();
        if (solicitud.isUserInRole("PERSONAL")) return fichas;
        return fichas.stream().map(f -> new Resumen(f.id(), f.nombres(), f.apellidos(), f.cargo(), f.activo(),
                f.especialidad())).toList();
    }

    @PostMapping
    ResponseEntity<Trabajador> crear(@RequestBody Ficha ficha) {
        return ResponseEntity.status(201).body(personal.crear(ficha.validar()));
    }

    @PutMapping("/{id}")
    ResponseEntity<Trabajador> actualizar(@PathVariable long id, @RequestBody Ficha ficha, Principal usuario) {
        return ResponseEntity.of(personal.actualizar(id, ficha.validar(), ficha.motivo(), usuario.getName()));
    }

    @GetMapping("/asignaciones")
    List<Asignacion> asignaciones() { return personal.asignaciones(); }

    @PostMapping("/asignaciones")
    @Transactional(isolation = Isolation.READ_COMMITTED)
    ResponseEntity<Asignacion> asignar(@RequestBody Asignar datos) {
        return personal.asignar(datos.trabajadorId(), datos.proyectoId(), datos.actividadId(),
                        new Periodo(datos.inicio(), datos.finEstimado(), datos.funcion(), datos.observaciones()),
                        datos.reemplaza(), datos.motivo())
                .map(asignacion -> ResponseEntity.status(201).body(asignacion))
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PostMapping("/asignaciones/{id}/finalizacion")
    ResponseEntity<Void> finalizar(@PathVariable long id, @RequestBody Cierre datos) {
        return personal.finalizar(id, datos.motivo()) ? ResponseEntity.noContent().build() : ResponseEntity.notFound().build();
    }

    @GetMapping("/catalogo")
    List<Opcion> catalogo() { return personal.catalogo(); }

    @PutMapping("/catalogo")
    ResponseEntity<Void> guardarOpcion(@RequestBody Opcion opcion) {
        personal.guardarOpcion(opcion.tipo(), opcion.nombre(), opcion.activa());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/asistencia")
    List<Jornada> asistencia(@RequestParam long obra, @RequestParam LocalDate fecha) {
        return personal.asistencia(obra, fecha);
    }

    @PostMapping("/asistencia")
    ResponseEntity<Void> registrar(@RequestBody Jornada jornada, Principal usuario) {
        personal.registrar(jornada, usuario.getName());
        return ResponseEntity.status(201).build();
    }

    @GetMapping("/costos/{obra}")
    Costo costo(@PathVariable long obra, @RequestParam(required = false) LocalDate desde,
                @RequestParam(required = false) LocalDate hasta) {
        return personal.costo(obra, desde, hasta);
    }

    @ExceptionHandler(IllegalArgumentException.class)
    ResponseEntity<Map<String, String>> entradaInvalida(IllegalArgumentException error) {
        return ResponseEntity.badRequest().body(Map.of("mensaje", error.getMessage()));
    }

    @ExceptionHandler(IllegalStateException.class)
    ResponseEntity<Map<String, String>> conflicto(IllegalStateException error) {
        return ResponseEntity.status(409).body(Map.of("mensaje", error.getMessage()));
    }

    @ExceptionHandler(DuplicateKeyException.class)
    ResponseEntity<Map<String, String>> duplicado() {
        return ResponseEntity.status(409).body(Map.of("mensaje", "El DNI o el registro ya existe."));
    }
}