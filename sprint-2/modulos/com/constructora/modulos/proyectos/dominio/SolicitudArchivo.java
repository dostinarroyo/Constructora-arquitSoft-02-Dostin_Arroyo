package com.constructora.modulos.proyectos.dominio;

import java.time.Instant;

public record SolicitudArchivo(long id, long proyectoId, String proyecto, String solicitante,
                              Instant fechaSolicitud, String motivo, Estado estado,
                              String autorizador, Instant fechaResolucion, String observaciones) {
    public enum Estado { PENDIENTE, APROBADA, RECHAZADA }

    public record Dependencias(long actividades, long actividadesPendientes, long movimientos,
                               long asignacionesPersonal, long equiposAsignados, long gastos,
                               long presupuestos, long valorizaciones) {}

    public static class Conflicto extends RuntimeException {
        public Conflicto(String mensaje) { super(mensaje); }
    }

    public static class NoEncontrada extends RuntimeException {}
}
