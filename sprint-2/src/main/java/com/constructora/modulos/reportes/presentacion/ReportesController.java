package com.constructora.modulos.reportes.presentacion;

import com.constructora.modulos.reportes.aplicacion.GenerarReportes;
import com.constructora.modulos.reportes.dominio.Reporte;
import com.constructora.modulos.usuariosyroles.dominio.Cuenta.Rol;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Locale;

import static org.springframework.http.HttpStatus.FORBIDDEN;
import static org.springframework.http.HttpStatus.NOT_FOUND;

@RestController
@RequestMapping("/api/reportes")
class ReportesController {
    private final GenerarReportes reportes;

    ReportesController(GenerarReportes reportes) { this.reportes = reportes; }

    @GetMapping
    List<Reporte.Tipo> disponibles(Authentication usuario) { return reportes.disponibles(rol(usuario)); }

    @GetMapping("/panel")
    Reporte panel() { return reportes.panel(); }

    @GetMapping("/{nombre}")
    ResponseEntity<Reporte> consultar(@PathVariable String nombre, Authentication usuario) {
        Reporte.Tipo tipo;
        try {
            tipo = Reporte.Tipo.valueOf(nombre.toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException error) {
            throw new ResponseStatusException(NOT_FOUND);
        }
        return ResponseEntity.ok(reportes.obtener(rol(usuario), tipo)
                .orElseThrow(() -> new ResponseStatusException(FORBIDDEN)));
    }

    private Rol rol(Authentication usuario) {
        return Rol.valueOf(usuario.getAuthorities().iterator().next().getAuthority().substring(5));
    }
}
