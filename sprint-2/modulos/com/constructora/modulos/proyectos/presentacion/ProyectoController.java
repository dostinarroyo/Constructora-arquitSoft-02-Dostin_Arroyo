package com.constructora.modulos.proyectos.presentacion;

import com.constructora.modulos.proyectos.aplicacion.caso.GestionarProyectos;
import com.constructora.modulos.proyectos.dominio.Proyecto;
import com.constructora.modulos.proyectos.dominio.SolicitudArchivo.NoEncontrada;
import com.constructora.modulos.proyectos.aplicacion.caso.GestionarArchivoProyectos;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;
import java.security.Principal;

@RestController
@RequestMapping("/api/proyectos")
public class ProyectoController {
    private final GestionarProyectos proyectos;

    private final GestionarArchivoProyectos archivo;

    public ProyectoController(GestionarProyectos proyectos, GestionarArchivoProyectos archivo) {
        this.proyectos = proyectos;
        this.archivo = archivo;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public GestionarProyectos.Obra registrar(@RequestBody Solicitud solicitud) {
        return proyectos.registrar(solicitud.nombre(), solicitud.ficha(), solicitud.estado());
    }

    @GetMapping
    public List<GestionarProyectos.Obra> listar() {
        return proyectos.listar();
    }

    @GetMapping("/catalogo")
    List<GestionarProyectos.Seguimiento> catalogo() {
        return proyectos.catalogo();
    }

    @GetMapping("/{id}/recursos")
    ResponseEntity<Proyecto.Recursos> recursos(@PathVariable long id) {
        try {
            return ResponseEntity.ok(archivo.recursos(id));
        } catch (NoEncontrada error) {
            return ResponseEntity.notFound().build();
        }
    }

    @GetMapping("/{id}")
    ResponseEntity<GestionarProyectos.Seguimiento> detalle(@PathVariable long id) {
        return ResponseEntity.of(proyectos.detalle(id));
    }

    @PutMapping("/{id}")
    ResponseEntity<GestionarProyectos.Seguimiento> actualizar(@PathVariable long id, @RequestBody Cambio solicitud,
                                                               Principal usuario) {
        return ResponseEntity.of(proyectos.actualizar(id, solicitud.nombre(), solicitud.estado(), solicitud.ficha(), usuario.getName()));
    }

    @ExceptionHandler(IllegalArgumentException.class)
    ResponseEntity<Map<String, String>> entradaInvalida(IllegalArgumentException error) {
        return ResponseEntity.badRequest().body(Map.of("mensaje", error.getMessage()));
    }

    @ExceptionHandler(Proyecto.NombreDuplicado.class)
    ResponseEntity<Map<String, String>> nombreDuplicado(Proyecto.NombreDuplicado error) {
        return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("mensaje", error.getMessage()));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    ResponseEntity<Map<String, String>> solicitudInvalida() {
        return ResponseEntity.badRequest().body(Map.of("mensaje", "Revisa los datos de la ficha, las fechas y el formato de la fotografía."));
    }

    public record Solicitud(String nombre, Proyecto.Ficha ficha, Proyecto.Estado estado) {}
    record Cambio(String nombre, Proyecto.Estado estado, Proyecto.Ficha ficha) {}
}
