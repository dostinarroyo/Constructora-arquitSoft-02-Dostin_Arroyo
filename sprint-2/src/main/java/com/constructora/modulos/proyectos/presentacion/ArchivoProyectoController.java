package com.constructora.modulos.proyectos.presentacion;

import com.constructora.modulos.proyectos.aplicacion.caso.GestionarArchivoProyectos;
import com.constructora.modulos.proyectos.dominio.SolicitudArchivo;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/proyectos/archivo")
class ArchivoProyectoController {
    private final GestionarArchivoProyectos archivo;

    ArchivoProyectoController(GestionarArchivoProyectos archivo) { this.archivo = archivo; }

    record Peticion(long proyectoId, String confirmacion, String motivo) {}
    record Resolucion(SolicitudArchivo.Estado decision, String observaciones) {}

    @PostMapping("/solicitudes")
    ResponseEntity<SolicitudArchivo> solicitar(@RequestBody Peticion datos, Authentication usuario) {
        return ResponseEntity.status(201).body(archivo.solicitar(datos.proyectoId(), datos.confirmacion(), datos.motivo(), usuario.getName()));
    }

    @GetMapping("/solicitudes")
    List<SolicitudArchivo> listar(Authentication usuario) {
        boolean gerencia = usuario.getAuthorities().stream().anyMatch(rol -> rol.getAuthority().equals("ROLE_GERENCIA"));
        return archivo.listar(gerencia ? null : usuario.getName());
    }

    @GetMapping("/obras/{id}/dependencias")
    SolicitudArchivo.Dependencias dependencias(@PathVariable long id) {
        return archivo.dependencias(id);
    }

    @PutMapping("/solicitudes/{id}")
    SolicitudArchivo resolver(@PathVariable long id, @RequestBody Resolucion datos, Authentication usuario) {
        return archivo.resolver(id, datos.decision(), datos.observaciones(), usuario.getName());
    }

    @ExceptionHandler(IllegalArgumentException.class)
    ResponseEntity<Map<String, String>> invalida(IllegalArgumentException error) {
        return ResponseEntity.badRequest().body(Map.of("mensaje", error.getMessage()));
    }

    @ExceptionHandler(SolicitudArchivo.Conflicto.class)
    ResponseEntity<Map<String, String>> conflicto(SolicitudArchivo.Conflicto error) {
        return ResponseEntity.status(409).body(Map.of("mensaje", error.getMessage()));
    }

    @ExceptionHandler(SolicitudArchivo.NoEncontrada.class)
    ResponseEntity<Void> noEncontrada() { return ResponseEntity.notFound().build(); }
}
