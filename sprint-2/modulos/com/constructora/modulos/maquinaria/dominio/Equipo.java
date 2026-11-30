package com.constructora.modulos.maquinaria.dominio;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;

public record Equipo(long id, String nombre, Estado estado, Long proyectoId, Ficha ficha, boolean desactivado) {
    public enum Estado { DISPONIBLE, ASIGNADA, EN_MANTENIMIENTO, FUERA_DE_SERVICIO }
    public enum Propiedad { PROPIA, ALQUILADA }
    public enum Accion { ASIGNAR, FINALIZAR_ASIGNACION, UTILIZAR, PREVENTIVO, CORRECTIVO, FINALIZAR_MANTENIMIENTO, DESACTIVAR }
    public enum Tipo { ASIGNACION, UTILIZACION, PREVENTIVO, CORRECTIVO, MANTENIMIENTO, BAJA }

    public record Ficha(String tipo, String marca, String modelo, BigDecimal capacidad, String unidad,
                        Propiedad propiedad, String observaciones) {
        public Ficha {
            tipo = texto(tipo, 100);
            marca = texto(marca, 100);
            modelo = texto(modelo, 100);
            unidad = texto(unidad, 30);
            observaciones = texto(observaciones, 1000);
            if ((capacidad == null) != (unidad == null) || capacidad != null && !decimal(capacidad, 9, 3, true))
                throw new IllegalArgumentException("Indica una capacidad positiva y su unidad.");
        }
    }

    public record Operacion(Accion accion, Long proyectoId, LocalDate fecha, BigDecimal horas, BigDecimal costo, String nota) {
        public Operacion {
            if (accion == null) throw new IllegalArgumentException("Selecciona la operación.");
            nota = texto(nota, 1000);
            switch (accion) {
                case ASIGNAR -> {
                    if (proyectoId == null) throw new IllegalArgumentException("Selecciona una obra.");
                }
                case UTILIZAR -> {
                    if (fecha == null || fecha.isAfter(hoy()) || !decimal(horas, 2, 2, true)
                            || horas.compareTo(BigDecimal.valueOf(24)) > 0 || !decimal(costo, 12, 2, false))
                        throw new IllegalArgumentException("Indica fecha, horas positivas hasta 24 y costo no negativo.");
                }
                default -> {
                    if (nota == null) throw new IllegalArgumentException("Indica el motivo o la descripción.");
                }
            }
        }
    }

    public record Evento(long id, long equipoId, String equipo, Tipo tipo, Long proyectoId, String obra, Long asignacionId,
                         Instant apertura, Instant cierre, LocalDate fecha, BigDecimal horas, BigDecimal costo,
                         String nota, String usuario, String motivoCierre, String usuarioCierre) {}

    public static LocalDate hoy() { return LocalDate.now(ZoneId.of("America/Lima")); }

    public static Equipo datos(String nombre, Estado estado, Long obra, Ficha ficha) {
        nombre = texto(nombre, 150);
        if (nombre == null || estado == null) throw new IllegalArgumentException("Indica nombre y estado del equipo.");
        if ((estado == Estado.ASIGNADA) != (obra != null))
            throw new IllegalArgumentException("Selecciona una obra únicamente para un equipo en operación.");
        return new Equipo(0, nombre, estado, obra, ficha, false);
    }

    private static boolean decimal(BigDecimal valor, int enteros, int decimales, boolean positivo) {
        return valor != null && valor.signum() >= (positivo ? 1 : 0)
                && valor.stripTrailingZeros().scale() <= decimales && (long) valor.precision() - valor.scale() <= enteros;
    }

    private static String texto(String valor, int limite) {
        if (valor == null || valor.isBlank()) return null;
        if (valor.strip().length() > limite) throw new IllegalArgumentException("Un campo supera su longitud máxima.");
        return valor.strip();
    }
}