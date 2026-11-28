package com.constructora.modulos.finanzas.dominio;

import java.math.BigDecimal;
import java.time.Instant;

public final class FinanzasObra {
    private FinanzasObra() {}

    public record Presupuesto(long numero, BigDecimal importe, Instant fecha, String usuario, String motivo) {}
    public record Gasto(long id, BigDecimal importe, Instant fecha, String usuario, String concepto) {}

    public static BigDecimal importe(BigDecimal valor, boolean admiteCero) {
        if (valor == null || valor.signum() < 0 || !admiteCero && valor.signum() == 0
                || (long) valor.precision() - valor.scale() > 16 || valor.stripTrailingZeros().scale() > 2) {
            throw new IllegalArgumentException("Indica un importe válido con hasta dos decimales.");
        }
        return valor.setScale(2);
    }

    public static String descripcion(String texto) {
        if (texto == null || texto.isBlank() || texto.strip().length() > 300) {
            throw new IllegalArgumentException("Indica una descripción de hasta 300 caracteres.");
        }
        return texto.strip();
    }
}
