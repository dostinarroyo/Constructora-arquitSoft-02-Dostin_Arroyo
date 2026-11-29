package com.constructora.modulos.actividades.dominio;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.Instant;
import java.util.Base64;

public record Actividad(long id, long proyectoId, String nombre, int avance, Ficha ficha, String archivo) {
    public record Ficha(String descripcion, String responsable, LocalDate inicio, LocalDate fin,
                        boolean iniciada, String partida, String unidad, BigDecimal metradoProgramado) {
        public Ficha {
            descripcion = texto(descripcion, 2000, true);
            responsable = texto(responsable, 150, true);
            partida = texto(partida, 200, false);
            unidad = texto(unidad, 40, false);
            metradoProgramado = validarMetrado(metradoProgramado);
            if (inicio == null || fin == null || fin.isBefore(inicio))
                throw new IllegalArgumentException("Indica fechas válidas. El fin debe ser igual o posterior al inicio.");
            if ((partida != null || unidad != null || metradoProgramado != null)
                    && (partida == null || unidad == null || metradoProgramado == null || metradoProgramado.signum() == 0))
                throw new IllegalArgumentException("Completa partida, unidad y metrado programado positivo.");
        }
    }

    public record RegistroAvance(Integer avance, LocalDate fecha, String descripcion, String observaciones,
                                 BigDecimal metrado, String evidencia) {}
    public record Evento(long id, long actividadId, String actividad, Instant fechaRegistro, LocalDate fechaAvance,
                         String actor, String operacion, String anterior, String actualizado, String descripcion,
                         String observaciones, BigDecimal metrado, String evidencia) {}
    public record Partida(String partida, String unidad, BigDecimal metradoEjecutado) {}
    public record Ejecucion(long id, long actividadId, String partida, String unidad, BigDecimal incremento) {}

    public static String texto(String valor, int maximo, boolean obligatorio) {
        if (valor == null || valor.isBlank()) {
            if (!obligatorio) return null;
            throw new IllegalArgumentException("Completa los campos obligatorios.");
        }
        if (valor.strip().length() > maximo) throw new IllegalArgumentException("El texto supera el máximo permitido.");
        return valor.strip();
    }

    public static BigDecimal validarMetrado(BigDecimal metrado) {
        if (metrado != null && (metrado.signum() < 0 || metrado.stripTrailingZeros().scale() > 3
                || metrado.compareTo(new BigDecimal("100000000000")) >= 0))
            throw new IllegalArgumentException("Indica un metrado válido con hasta tres decimales.");
        return metrado == null ? null : metrado.setScale(3);
    }

    public static String validarEvidencia(String evidencia) {
        if (evidencia == null || evidencia.isBlank()) return null;
        String jpeg = "data:image/jpeg;base64,";
        String webp = "data:image/webp;base64,";
        if (evidencia.length() <= 342000 && (evidencia.startsWith(jpeg) || evidencia.startsWith(webp))) {
            try {
                boolean esJpeg = evidencia.startsWith(jpeg);
                byte[] bytes = Base64.getDecoder().decode(evidencia.substring(esJpeg ? jpeg.length() : webp.length()));
                if (bytes.length <= 256000 && (esJpeg
                        ? bytes.length > 2 && bytes[0] == (byte) 255 && bytes[1] == (byte) 216 && bytes[2] == (byte) 255
                        : bytes.length >= 12 && bytes[0] == 'R' && bytes[1] == 'I' && bytes[2] == 'F' && bytes[3] == 'F'
                          && bytes[8] == 'W' && bytes[9] == 'E' && bytes[10] == 'B' && bytes[11] == 'P')) return evidencia;
            } catch (IllegalArgumentException invalida) {
                // Todos los formatos inválidos reciben el mismo mensaje.
            }
        }
        throw new IllegalArgumentException("Adjunta una fotografía JPEG o WebP de hasta 250 KB.");
    }

    public static class Conflicto extends RuntimeException {
        public Conflicto(String mensaje) { super(mensaje); }
    }

    public static String validarNombre(String nombre) {
        if (nombre == null || nombre.isBlank() || nombre.strip().length() > 200) {
            throw new IllegalArgumentException("Indica un nombre de actividad de hasta 200 caracteres.");
        }
        return nombre.strip();
    }

    public static int validarAvance(Integer avance) {
        if (avance == null || avance < 0 || avance > 100) {
            throw new IllegalArgumentException("El avance debe estar entre 0 y 100.");
        }
        return avance;
    }
}
