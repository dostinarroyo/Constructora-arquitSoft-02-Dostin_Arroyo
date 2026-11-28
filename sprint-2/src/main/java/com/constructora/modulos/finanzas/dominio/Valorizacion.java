package com.constructora.modulos.finanzas.dominio;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Objects;

public record Valorizacion(
        Long proyectoId,
        LocalDate inicioPeriodo,
        LocalDate finPeriodo,
        List<PartidaEjecutada> partidas
) {
    public Valorizacion {
        Objects.requireNonNull(proyectoId, "El proyecto es obligatorio");
        Objects.requireNonNull(inicioPeriodo, "El inicio del período es obligatorio");
        Objects.requireNonNull(finPeriodo, "El fin del período es obligatorio");
        if (finPeriodo.isBefore(inicioPeriodo)) {
            throw new IllegalArgumentException("El fin del período precede a su inicio");
        }
        partidas = List.copyOf(partidas);
        if (partidas.isEmpty()) {
            throw new IllegalArgumentException("La valorización requiere al menos una partida");
        }
    }

    public BigDecimal importeTotal() {
        return partidas.stream()
                .map(PartidaEjecutada::importe)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }
}
