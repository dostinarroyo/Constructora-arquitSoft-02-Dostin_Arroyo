package com.constructora.modulos.finanzas.dominio;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;

public final class ExpedienteFinanciero {
    private ExpedienteFinanciero() {}

    public enum Estado { BORRADOR, PENDIENTE, OBSERVADA, APROBADA, ANULADA }
    public enum Accion { ENVIAR, OBSERVAR, APROBAR, ANULAR }
    public enum Categoria { TRANSPORTE, SERVICIOS, COMBUSTIBLE, ADMINISTRACION, OTROS }

    public record Partida(long actividadId, String codigo, String descripcion, String unidad,
                          BigDecimal contractual, BigDecimal precio) {
        public Partida {
            codigo = texto(codigo, 100, true);
            descripcion = texto(descripcion, 200, true);
            unidad = texto(unidad, 30, true);
            if (actividadId <= 0 || contractual == null || contractual.signum() <= 0
                    || contractual.stripTrailingZeros().scale() > 3 || (long) contractual.precision() - contractual.scale() > 11)
                throw new IllegalArgumentException("Indica un metrado contractual positivo con hasta tres decimales.");
            precio = FinanzasObra.importe(precio, true);
        }
        public BigDecimal importe() { return valorizado(contractual); }
        public BigDecimal valorizado(BigDecimal cantidad) { return precio.multiply(cantidad).setScale(2, RoundingMode.HALF_UP); }
    }
    public record Contrato(FinanzasObra.Presupuesto version, List<Partida> partidas) {}
    public record Linea(Partida partida, BigDecimal anterior, BigDecimal ejecutado, BigDecimal acumulado, BigDecimal saldo,
                        BigDecimal importe) {}
    public record Detalle(long version, List<Linea> partidas, BigDecimal total, BigDecimal aprobadoAnterior, BigDecimal contractual) {}
    public record Registro(long id, long obra, String proyecto, LocalDate inicio, LocalDate fin, Instant fecha,
                           String responsable, String observaciones, Estado estado, Detalle detalle) {}
    public record Auditoria(Estado estado, String accion, Instant fecha, String usuario, String motivo) {}
    public record Pago(long id, long expediente, LocalDate fecha, BigDecimal importe, String medio, String referencia,
                       String observaciones, String usuario) {}
    public record Cuenta(Registro registro, BigDecimal pagado, BigDecimal saldo, String cobro) {}
    public record Egreso(long id, LocalDate fecha, Categoria categoria, String concepto, BigDecimal importe,
                        String referencia, String usuario) {}
    public record Costo(String recurso, BigDecimal total, long sinCosto) {}
    public record Resumen(BigDecimal contractual, BigDecimal presupuesto, BigDecimal aprobado, BigDecimal pagado, BigDecimal pendiente,
                          BigDecimal costo, BigDecimal avance, List<Costo> recursos, List<Cuenta> valorizaciones) {}

    public static BigDecimal suma(java.util.stream.Stream<BigDecimal> valores) {
        return valores.reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    public static Estado siguiente(Estado actual, Accion accion) {
        return switch (accion) {
            case ENVIAR -> exigir(actual, Estado.BORRADOR, Estado.PENDIENTE);
            case OBSERVAR -> exigir(actual, Estado.PENDIENTE, Estado.OBSERVADA);
            case APROBAR -> exigir(actual, Estado.PENDIENTE, Estado.APROBADA);
            case ANULAR -> {
                if (actual == Estado.ANULADA) throw new IllegalStateException("La valorización ya está anulada.");
                yield Estado.ANULADA;
            }
        };
    }

    private static Estado exigir(Estado actual, Estado esperado, Estado siguiente) {
        if (actual != esperado) throw new IllegalStateException("La acción no corresponde al estado de la valorización.");
        return siguiente;
    }

    public static void periodo(LocalDate inicio, LocalDate fin) {
        if (inicio == null || fin == null || inicio.isAfter(fin))
            throw new IllegalArgumentException("Indica un período válido.");
    }

    public static LocalDate fecha(LocalDate fecha) {
        if (fecha == null || fecha.isAfter(LocalDate.now(ZoneId.of("America/Lima"))))
            throw new IllegalArgumentException("Indica una fecha que no sea futura.");
        return fecha;
    }

    public static String texto(String valor, int limite, boolean obligatorio) {
        if (valor == null || valor.isBlank()) {
            if (obligatorio) throw new IllegalArgumentException("Completa los campos obligatorios.");
            return null;
        }
        if (valor.strip().length() > limite) throw new IllegalArgumentException("Un campo supera su longitud máxima.");
        return valor.strip();
    }
}
