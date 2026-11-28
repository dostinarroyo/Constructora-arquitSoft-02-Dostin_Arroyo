package com.constructora.modulos.maquinaria.dominio;

public record Equipo(long id, String nombre, Estado estado, Long proyectoId) {
    public enum Estado { DISPONIBLE, ASIGNADA, EN_MANTENIMIENTO, FUERA_DE_SERVICIO }

    public static Equipo datos(String nombre, Estado estado, Long obra) {
        if (nombre == null || nombre.isBlank() || nombre.strip().length() > 150 || estado == null) {
            throw new IllegalArgumentException("Indica nombre y estado del equipo.");
        }
        if ((estado == Estado.ASIGNADA) != (obra != null)) {
            throw new IllegalArgumentException("Selecciona una obra para el estado Asignada.");
        }
        return new Equipo(0, nombre.strip(), estado, obra);
    }
}
