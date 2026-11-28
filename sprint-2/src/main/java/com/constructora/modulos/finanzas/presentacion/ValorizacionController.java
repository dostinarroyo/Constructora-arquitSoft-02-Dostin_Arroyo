package com.constructora.modulos.finanzas.presentacion;

import com.constructora.modulos.finanzas.aplicacion.caso.CalcularValorizacion;
import com.constructora.modulos.finanzas.aplicacion.caso.GestionarValorizaciones;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.net.URI;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/valorizaciones")
public class ValorizacionController {

    private final CalcularValorizacion calcularValorizacion;
    private final GestionarValorizaciones gestionarValorizaciones;

    public ValorizacionController(CalcularValorizacion calcularValorizacion,
                                  GestionarValorizaciones gestionarValorizaciones) {
        this.calcularValorizacion = calcularValorizacion;
        this.gestionarValorizaciones = gestionarValorizaciones;
    }

    @PostMapping("/calculo")
    public CalcularValorizacion.Resultado calcular(@RequestBody Solicitud solicitud) {
        return calcularValorizacion.ejecutar(solicitud.proyectoId(), solicitud.inicioPeriodo(),
                solicitud.finPeriodo(), solicitud.partidas());
    }

    @PostMapping
    @Transactional
    public ResponseEntity<GestionarValorizaciones.Registro> guardar(@RequestBody Solicitud solicitud) {
        var registro = gestionarValorizaciones.guardar(solicitud.proyectoId(), solicitud.inicioPeriodo(),
                solicitud.finPeriodo(), solicitud.partidas());
        return ResponseEntity.created(URI.create("/api/valorizaciones/" + registro.id())).body(registro);
    }

    @GetMapping("/{id}")
    public ResponseEntity<GestionarValorizaciones.Registro> consultar(@PathVariable long id) {
        return ResponseEntity.of(gestionarValorizaciones.consultar(id));
    }

    @ExceptionHandler(IllegalArgumentException.class)
    ResponseEntity<Map<String, String>> entradaInvalida(IllegalArgumentException error) {
        return ResponseEntity.badRequest().body(Map.of("mensaje", error.getMessage()));
    }

    public record Solicitud(Long proyectoId, LocalDate inicioPeriodo, LocalDate finPeriodo,
                            List<CalcularValorizacion.EntradaPartida> partidas) {}
}
