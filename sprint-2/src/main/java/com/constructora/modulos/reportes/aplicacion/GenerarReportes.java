package com.constructora.modulos.reportes.aplicacion;

import com.constructora.modulos.reportes.dominio.Reporte;
import com.constructora.modulos.reportes.dominio.Reporte.Tipo;
import com.constructora.modulos.reportes.dominio.Reporte.Vista;
import com.constructora.modulos.usuariosyroles.dominio.Cuenta.Rol;

import java.util.List;
import java.util.Optional;

public record GenerarReportes(FuenteReportes fuente) {
    public List<Tipo> disponibles(Rol rol) {
        return switch (rol) {
            case ADMINISTRADOR -> List.of();
            case GERENCIA, PROYECTOS, REVISION -> List.of(Tipo.values());
            case ALMACEN -> List.of(Tipo.MATERIALES);
            case PERSONAL -> List.of(Tipo.PERSONAL);
            case FINANZAS -> List.of(Tipo.PROYECTOS, Tipo.MATERIALES, Tipo.FINANZAS);
        };
    }

    public Optional<Reporte> obtener(Rol rol, Tipo tipo) {
        if (!disponibles(rol).contains(tipo)) return Optional.empty();
        Vista vista = switch (rol) {
            case GERENCIA, REVISION -> Vista.CONSOLIDADO;
            case FINANZAS -> tipo == Tipo.FINANZAS ? Vista.DETALLE : Vista.FINANCIERA;
            case PROYECTOS -> Vista.COORDINACION;
            default -> Vista.DETALLE;
        };
        return Optional.of(fuente.obtener(tipo, vista));
    }

    public Reporte panel() {
        return fuente.panel();
    }
}
