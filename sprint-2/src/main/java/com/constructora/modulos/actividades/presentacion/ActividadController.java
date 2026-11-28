package com.constructora.modulos.actividades.presentacion;

import com.constructora.modulos.actividades.aplicacion.GestionarActividades;
import com.constructora.modulos.actividades.dominio.Actividad;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.security.Principal;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/proyectos/{obra}/actividades")
class ActividadController {
    private final GestionarActividades actividades;

    ActividadController(GestionarActividades actividades) {
        this.actividades = actividades;
    }

    record Alta(String nombre, Actividad.Ficha ficha) {}
    record Avance(BigDecimal avance, LocalDate fecha, String descripcion, String observaciones, BigDecimal metrado, String evidencia) {}
    record Archivo(String decision, String observaciones) {}

    @GetMapping
    ResponseEntity<List<Actividad>> listar(@PathVariable long obra) {
        return ResponseEntity.of(actividades.listar(obra));
    }

    @GetMapping("/{id}")
    ResponseEntity<Actividad> detalle(@PathVariable long obra, @PathVariable long id) {
        return ResponseEntity.of(actividades.detalle(obra, id));
    }

    @GetMapping("/historial")
    ResponseEntity<List<Actividad.Evento>> historial(@PathVariable long obra) {
        return ResponseEntity.of(actividades.historial(obra));
    }

    @GetMapping("/partidas")
    ResponseEntity<List<Actividad.Partida>> partidas(@PathVariable long obra,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate desde,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate hasta) {
        return ResponseEntity.of(actividades.partidas(obra, desde, hasta));
    }

    @PostMapping
    @Transactional
    ResponseEntity<Actividad> registrar(@PathVariable long obra, @RequestBody Alta alta, Principal usuario) {
        return actividades.registrar(obra, alta.nombre(), alta.ficha(), usuario.getName())
                .map(actividad -> ResponseEntity.status(201).body(actividad))
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PutMapping("/{id}")
    @Transactional
    ResponseEntity<Actividad> editar(@PathVariable long obra, @PathVariable long id,
                                     @RequestBody Alta alta, Principal usuario) {
        return ResponseEntity.of(actividades.editar(obra, id, alta.nombre(), alta.ficha(), usuario.getName()));
    }

    @PutMapping("/{id}/avance")
    @Transactional
    ResponseEntity<Actividad> actualizar(@PathVariable long obra, @PathVariable long id,
                                         @RequestBody Avance avance, Principal usuario) {
        try {
            Integer porcentaje = avance.avance() == null ? null : avance.avance().intValueExact();
            boolean formatoAnterior = avance.fecha() == null && avance.descripcion() == null
                    && avance.observaciones() == null && avance.metrado() == null && avance.evidencia() == null;
            if (!formatoAnterior && avance.fecha() == null) throw new IllegalArgumentException("Indica la fecha del avance.");
            var datos = new Actividad.RegistroAvance(porcentaje,
                    formatoAnterior ? LocalDate.now(ZoneId.of("America/Lima")) : avance.fecha(),
                    formatoAnterior ? "Actualización desde cliente anterior" : avance.descripcion(),
                    avance.observaciones(), avance.metrado(), avance.evidencia());
            return ResponseEntity.of(actividades.actualizar(obra, id, datos, usuario.getName()));
        } catch (ArithmeticException error) {
            throw new IllegalArgumentException("El avance debe ser un entero entre 0 y 100.");
        }
    }

    @PostMapping("/{id}/archivo")
    @Transactional
    ResponseEntity<Actividad> solicitar(@PathVariable long obra, @PathVariable long id,
                                        @RequestBody Archivo solicitud, Principal usuario) {
        return ResponseEntity.of(actividades.archivar(obra, id, "PENDIENTE", solicitud.observaciones(), usuario.getName()));
    }

    @PutMapping("/{id}/archivo")
    @Transactional
    ResponseEntity<Actividad> resolver(@PathVariable long obra, @PathVariable long id,
                                       @RequestBody Archivo solicitud, Principal usuario) {
        if (!"APROBADA".equals(solicitud.decision()) && !"RECHAZADA".equals(solicitud.decision()))
            throw new IllegalArgumentException("Selecciona aprobar o rechazar.");
        return ResponseEntity.of(actividades.archivar(obra, id, solicitud.decision(), solicitud.observaciones(), usuario.getName()));
    }

    @ExceptionHandler(IllegalArgumentException.class)
    ResponseEntity<Map<String, String>> entradaInvalida(IllegalArgumentException error) {
        return ResponseEntity.badRequest().body(Map.of("mensaje", error.getMessage()));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    ResponseEntity<Map<String, String>> solicitudInvalida() {
        return ResponseEntity.badRequest().body(Map.of("mensaje", "Revisa el formato de las fechas y de los valores."));
    }

    @ExceptionHandler(Actividad.Conflicto.class)
    ResponseEntity<Map<String, String>> conflicto(Actividad.Conflicto error) {
        return ResponseEntity.status(409).body(Map.of("mensaje", error.getMessage()));
    }
}
