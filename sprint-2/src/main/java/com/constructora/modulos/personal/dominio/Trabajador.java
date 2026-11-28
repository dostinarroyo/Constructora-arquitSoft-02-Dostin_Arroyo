package com.constructora.modulos.personal.dominio;

public record Trabajador(long id, String nombres, String apellidos, String dni, String cargo, boolean activo) {
    public record Asignacion(long id, long trabajadorId, long proyectoId, Long actividadId) {}

    public static Trabajador ficha(String nombres, String apellidos, String dni, String cargo, Boolean activo) {
        if (dni == null || !dni.matches("[0-9]{8}") || activo == null) {
            throw new IllegalArgumentException("Indica un DNI de ocho dígitos y el estado.");
        }
        return new Trabajador(0, texto(nombres), texto(apellidos), dni, texto(cargo), activo);
    }

    private static String texto(String dato) {
        if (dato == null || dato.isBlank() || dato.strip().length() > 100) {
            throw new IllegalArgumentException("Completa nombres, apellidos y cargo con hasta 100 caracteres.");
        }
        return dato.strip();
    }
}
