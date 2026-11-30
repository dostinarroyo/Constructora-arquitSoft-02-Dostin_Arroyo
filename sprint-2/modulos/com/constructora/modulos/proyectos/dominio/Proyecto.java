package com.constructora.modulos.proyectos.dominio;

import java.time.LocalDate;
import java.math.BigDecimal;
import java.util.Base64;

public final class Proyecto {
    public enum Estado { PLANIFICADO, EN_EJECUCION, FINALIZADO }
    public record Detalle(long id, String nombre, Estado estado, int avance, Ficha ficha, boolean archivado) {}
    public record Recursos(long movimientos, long asignacionesPersonal, long equiposAsignados) {}

    public record Ficha(String tipo, String cliente, String ubicacion, LocalDate inicio,
                        LocalDate finEstimado, String responsable, String descripcion, String foto, BigDecimal presupuestoContractual) {
        public Ficha {
            tipo = texto(tipo, 80, "el tipo de obra");
            cliente = texto(cliente, 150, "el cliente o propietario");
            ubicacion = texto(ubicacion, 200, "la ubicación");
            responsable = texto(responsable, 150, "el responsable");
            descripcion = texto(descripcion, 2000, "la descripción");
            if (inicio == null || finEstimado == null || finEstimado.isBefore(inicio)) {
                throw new IllegalArgumentException("Indica fechas válidas. El fin estimado debe ser igual o posterior al inicio.");
            }
            if (presupuestoContractual != null && (presupuestoContractual.signum() < 0
                    || presupuestoContractual.stripTrailingZeros().scale() > 2
                    || presupuestoContractual.compareTo(new BigDecimal("1000000000000")) >= 0)) {
                throw new IllegalArgumentException("Indica un presupuesto contractual válido en soles, con hasta dos decimales.");
            }
            if (presupuestoContractual != null) presupuestoContractual = presupuestoContractual.setScale(2);
            if (foto != null) validarFoto(foto);
        }

        public Ficha conPresupuesto(BigDecimal importe) {
            return new Ficha(tipo, cliente, ubicacion, inicio, finEstimado, responsable, descripcion, foto, importe);
        }

        private static String texto(String valor, int limite, String campo) {
            if (valor == null || valor.isBlank() || valor.strip().length() > limite) {
                throw new IllegalArgumentException("Indica " + campo + " con un máximo de " + limite + " caracteres.");
            }
            return valor.strip();
        }

        private static void validarFoto(String foto) {
            String jpeg = "data:image/jpeg;base64,";
            String webp = "data:image/webp;base64,";
            if (foto.length() <= 350_000) {
                boolean esJpeg = foto.startsWith(jpeg);
                if (esJpeg || foto.startsWith(webp)) {
                    try {
                        byte[] bytes = Base64.getDecoder().decode(foto.substring(esJpeg ? jpeg.length() : webp.length()));
                        if (bytes.length > 256_000) throw new IllegalArgumentException();
                        if (esJpeg && bytes.length >= 3 && bytes[0] == (byte) 0xff
                                && bytes[1] == (byte) 0xd8 && bytes[2] == (byte) 0xff) return;
                        if (!esJpeg && bytes.length >= 12 && bytes[0] == 'R' && bytes[1] == 'I'
                                && bytes[2] == 'F' && bytes[3] == 'F' && bytes[8] == 'W'
                                && bytes[9] == 'E' && bytes[10] == 'B' && bytes[11] == 'P') return;
                    } catch (IllegalArgumentException formatoInvalido) {
                        // La validación devuelve el mismo mensaje para todos los formatos no admitidos.
                    }
                }
            }
            throw new IllegalArgumentException("Adjunta una fotografía JPEG o WebP de hasta 250 KB.");
        }
    }

    public static class NombreDuplicado extends RuntimeException {
        public NombreDuplicado() { super("Ya existe una obra vigente con ese nombre."); }
    }

    private final Long id;
    private final String nombre;

    public Proyecto(Long id, String nombre) {
        this.id = id;
        this.nombre = nombre;
    }

    public Long getId() {
        return id;
    }

    public String getNombre() {
        return nombre;
    }
}
