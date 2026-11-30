package com.constructora.modulos.personal.dominio;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.ZoneId;

public record Trabajador(long id, String nombres, String apellidos, String dni, String cargo, boolean activo,
                         String celular, String especialidad, LocalDate ingreso, Modalidad modalidad, BigDecimal tarifa) {
    public enum Modalidad { JORNADA, HORA, MENSUAL }
    public enum EstadoJornada { PRESENTE, AUSENTE, PERMISO, DESCANSO }
    public enum TipoCatalogo { CARGO, ESPECIALIDAD }
    public record Opcion(TipoCatalogo tipo, String nombre, boolean activa) {}
    public record Asignacion(long id, long trabajadorId, long proyectoId, Long actividadId, String obra,
                             String actividad, LocalDate inicio, LocalDate finEstimado, LocalDate cierre,
                             String funcion, String observaciones, String motivo, boolean legadaVigente) {
        public boolean cubre(LocalDate fecha) {
            return (inicio == null ? legadaVigente : !fecha.isBefore(inicio))
                    && (finEstimado == null || !fecha.isAfter(finEstimado))
                    && (cierre == null || fecha.isBefore(cierre));
        }
    }
    public record Periodo(LocalDate inicio, LocalDate finEstimado, String funcion, String observaciones) {
        public Periodo {
            inicio = inicio == null ? hoy() : inicio;
            if (finEstimado != null && finEstimado.isBefore(inicio)) throw new IllegalArgumentException("Revisa las fechas de asignación.");
            funcion = opcional(funcion, 150);
            observaciones = opcional(observaciones, 1000);
        }
    }
    public record Jornada(long trabajadorId, long proyectoId, LocalDate fecha, EstadoJornada estado,
                          BigDecimal horas, String observaciones) {
        public Jornada {
            if (fecha == null || fecha.isAfter(hoy()) || estado == null)
                throw new IllegalArgumentException("Selecciona un estado y una fecha de asistencia válida.");
            horas = horas == null ? BigDecimal.ZERO : horas;
            if (horas.signum() < 0 || horas.compareTo(BigDecimal.valueOf(24)) > 0 || horas.stripTrailingZeros().scale() > 2
                    || (estado == EstadoJornada.PRESENTE) != (horas.signum() > 0))
                throw new IllegalArgumentException("Presente requiere horas positivas hasta 24. Los demás estados requieren cero horas.");
            observaciones = opcional(observaciones, 1000);
        }
        public BigDecimal costo(Trabajador trabajador) {
            if (estado != EstadoJornada.PRESENTE) return BigDecimal.ZERO.setScale(2);
            if (trabajador.tarifa == null) return null;
            return switch (trabajador.modalidad) {
                case JORNADA -> trabajador.tarifa.setScale(2, RoundingMode.HALF_UP);
                case HORA -> trabajador.tarifa.multiply(horas).setScale(2, RoundingMode.HALF_UP);
                case MENSUAL -> trabajador.tarifa.divide(BigDecimal.valueOf(fecha.lengthOfMonth()), 2, RoundingMode.HALF_UP);
            };
        }
    }
    public record Costo(long proyectoId, long jornadasPresentes, long pendientes, BigDecimal total) {}

    public static LocalDate hoy() { return LocalDate.now(ZoneId.of("America/Lima")); }

    public static Trabajador ficha(String nombres, String apellidos, String dni, String cargo, Boolean activo,
                                  String celular, String especialidad, LocalDate ingreso, Modalidad modalidad, BigDecimal tarifa) {
        if (dni == null || !dni.matches("[0-9]{8}") || activo == null) {
            throw new IllegalArgumentException("Indica un DNI de ocho dígitos y el estado.");
        }
        celular = opcional(celular, 24);
        if (celular != null && !celular.matches("\\+?[0-9][0-9 ()-]{5,22}[0-9]"))
            throw new IllegalArgumentException("Revisa el número de celular.");
        if (ingreso != null && ingreso.isAfter(hoy())) throw new IllegalArgumentException("La fecha de ingreso no puede ser futura.");
        if ((modalidad == null) != (tarifa == null) || tarifa != null && (tarifa.signum() <= 0
                || tarifa.stripTrailingZeros().scale() > 2 || (long) tarifa.precision() - tarifa.scale() > 10))
            throw new IllegalArgumentException("Indica una modalidad y tarifa positiva con hasta dos decimales.");
        return new Trabajador(0, texto(nombres), texto(apellidos), dni, texto(cargo), activo,
                celular, opcional(especialidad, 100), ingreso, modalidad, tarifa);
    }

    public Trabajador conId(long id) {
        return new Trabajador(id, nombres, apellidos, dni, cargo, activo, celular, especialidad, ingreso, modalidad, tarifa);
    }

    public static String motivo(String dato) {
        String valor = opcional(dato, 300);
        if (valor == null) throw new IllegalArgumentException("Indica el motivo.");
        return valor;
    }

    public static String opcional(String dato, int limite) {
        if (dato == null || dato.isBlank()) return null;
        if (dato.strip().length() > limite) throw new IllegalArgumentException("Un campo supera su longitud máxima.");
        return dato.strip();
    }

    private static String texto(String dato) {
        if (dato == null || dato.isBlank() || dato.strip().length() > 100) {
            throw new IllegalArgumentException("Completa nombres, apellidos y cargo con hasta 100 caracteres.");
        }
        return dato.strip();
    }
}
