package com.constructora.modulos.materialesyalmacen.dominio;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Set;
import java.util.Locale;

public record Material(long id, String nombre, String unidad, BigDecimal stock, Ficha ficha, boolean archivado) {
    public enum Tipo { ENTRADA, SALIDA }

    public record Ficha(String categoria, String descripcion, String especificaciones, BigDecimal minimo,
                        String ubicacion, BigDecimal factor, String unidadConversion) {
        public Ficha {
            categoria = texto(categoria, 90, true);
            descripcion = texto(descripcion, 1000, false);
            especificaciones = texto(especificaciones, 500, false);
            ubicacion = texto(ubicacion, 150, false);
            minimo = numero(minimo, 15, 3, true);
            factor = numero(factor, 12, 6, false);
            unidadConversion = texto(unidadConversion, 30, false);
            if ((factor == null) != (unidadConversion == null) || factor != null && factor.signum() == 0)
                throw new IllegalArgumentException("Indica un factor positivo y su unidad de conversión.");
        }
    }

    public enum Motivo { COMPRA, DEVOLUCION, OTRO, ENTREGA, AJUSTE }
    public record Operacion(LocalDate fechaOperacion, Motivo motivo, Long actividadId, String contraparte,
                            BigDecimal costoUnitario, String documento, String observaciones) {}
    public record Detalle(Operacion operacion, BigDecimal anterior, BigDecimal resultante) {}
    public record Movimiento(long id, long materialId, Tipo tipo, BigDecimal cantidad,
                             Long proyectoId, Instant fecha, String usuario, Detalle detalle) {
        public boolean afectaEntregas() {
            return detalle == null ? tipo == Tipo.SALIDA
                    : detalle.operacion().motivo() == Motivo.ENTREGA || detalle.operacion().motivo() == Motivo.DEVOLUCION;
        }
    }

    public static boolean discreta(String unidad) {
        return Set.of("unidad","unidades","varilla","varillas","bolsa","bolsas","tubo","tubos",
                "caja","cajas","pieza","piezas","rollo","rollos").contains(unidad.toLowerCase(Locale.ROOT));
    }

    public static BigDecimal numero(BigDecimal valor, int enteros, int decimales, boolean obligatorio) {
        if (valor == null && !obligatorio) return null;
        if (valor == null || valor.signum() < 0 || (long) valor.precision() - valor.scale() > enteros
                || valor.stripTrailingZeros().scale() > decimales)
            throw new IllegalArgumentException("Revisa la cantidad y la precisión del importe o medida.");
        return valor.setScale(decimales);
    }

    public static String texto(String valor, int maximo, boolean obligatorio) {
        if (valor == null || valor.isBlank()) {
            if (!obligatorio) return null;
            throw new IllegalArgumentException("Completa los campos obligatorios.");
        }
        if (valor.strip().length() > maximo) throw new IllegalArgumentException("Un campo supera su longitud máxima.");
        return valor.strip();
    }

    public BigDecimal stockResultante(Tipo tipo, BigDecimal cantidad) {
        var resultado = tipo == Tipo.ENTRADA ? stock.add(cantidad) : stock.subtract(cantidad);
        if (resultado.signum() < 0) throw new IllegalStateException("La salida supera las existencias.");
        if (resultado.precision() - resultado.scale() > 15) {
            throw new IllegalArgumentException("El stock resultante supera el máximo permitido.");
        }
        return resultado;
    }
}
