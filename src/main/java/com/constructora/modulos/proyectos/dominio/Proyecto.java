package com.constructora.modulos.proyectos.dominio;

public record Proyecto(Long id, String nombre, Estado estado) {
    public static final int MAX_NOMBRE = 150;

    public Proyecto {
        if (nombre != null) {
            nombre = nombre.strip();
        }
        if (nombre == null || nombre.isBlank() || nombre.length() > MAX_NOMBRE) {
            throw new IllegalArgumentException("El nombre del proyecto debe tener entre 1 y 150 caracteres.");
        }
    }

    public enum Estado {
        PLANIFICADO
    }
}
