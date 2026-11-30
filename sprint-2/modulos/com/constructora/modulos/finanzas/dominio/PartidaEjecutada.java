package com.constructora.modulos.finanzas.dominio;

import java.math.BigDecimal;
import java.util.Objects;

public record PartidaEjecutada(
        String partida,
        BigDecimal metradoEjecutado,
        BigDecimal precioUnitario
) {
    public PartidaEjecutada {
        if (partida == null || partida.isBlank()) {
            throw new IllegalArgumentException("La partida es obligatoria");
        }
        Objects.requireNonNull(metradoEjecutado, "El metrado ejecutado es obligatorio");
        Objects.requireNonNull(precioUnitario, "El precio unitario es obligatorio");
        if (metradoEjecutado.signum() < 0 || precioUnitario.signum() < 0) {
            throw new IllegalArgumentException("El metrado y el precio deben ser no negativos");
        }
    }

    public BigDecimal importe() {
        return metradoEjecutado.multiply(precioUnitario);
    }
}
