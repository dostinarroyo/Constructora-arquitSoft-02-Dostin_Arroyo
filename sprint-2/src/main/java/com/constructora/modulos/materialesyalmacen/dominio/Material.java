package com.constructora.modulos.materialesyalmacen.dominio;

import java.math.BigDecimal;
import java.time.Instant;

public record Material(long id, String nombre, String unidad, BigDecimal stock) {
    public enum Tipo { ENTRADA, SALIDA }
    public record Movimiento(long id, long materialId, Tipo tipo, BigDecimal cantidad,
                             Long proyectoId, Instant fecha, String usuario) {}

    public BigDecimal stockResultante(Tipo tipo, BigDecimal cantidad) {
        var resultado = tipo == Tipo.ENTRADA ? stock.add(cantidad) : stock.subtract(cantidad);
        if (resultado.signum() < 0) throw new IllegalStateException("La salida supera las existencias.");
        if (resultado.precision() - resultado.scale() > 15) {
            throw new IllegalArgumentException("El stock resultante supera el máximo permitido.");
        }
        return resultado;
    }
}
