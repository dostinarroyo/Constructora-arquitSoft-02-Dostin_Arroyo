package com.constructora.modulos.proyectos.aplicacion.caso;

import com.constructora.modulos.proyectos.dominio.SolicitudArchivo;
import com.constructora.modulos.proyectos.dominio.Proyecto.Recursos;
import com.constructora.modulos.proyectos.dominio.SolicitudArchivo.Estado;
import java.util.List;

public record GestionarArchivoProyectos(Repositorio repositorio) {
    public interface Repositorio {
        SolicitudArchivo solicitar(long proyectoId, String confirmacion, String motivo, String actor);
        SolicitudArchivo resolver(long id, Estado decision, String observaciones, String actor);
        List<SolicitudArchivo> listar(String solicitante);
        SolicitudArchivo.Dependencias dependencias(long proyectoId);
        Recursos recursos(long proyectoId);
    }

    public SolicitudArchivo solicitar(long id, String confirmacion, String motivo, String actor) {
        if (confirmacion == null || confirmacion.isBlank()) throw new IllegalArgumentException("Escribe el nombre exacto de la obra.");
        return repositorio.solicitar(id, confirmacion, texto(motivo, "el motivo"), actor);
    }

    public SolicitudArchivo resolver(long id, Estado decision, String observaciones, String actor) {
        if (decision == null || decision == Estado.PENDIENTE) throw new IllegalArgumentException("Elige aprobar o rechazar.");
        return repositorio.resolver(id, decision, texto(observaciones, "las observaciones"), actor);
    }

    public List<SolicitudArchivo> listar(String solicitante) { return repositorio.listar(solicitante); }

    public SolicitudArchivo.Dependencias dependencias(long id) { return repositorio.dependencias(id); }

    public Recursos recursos(long id) { return repositorio.recursos(id); }

    private String texto(String valor, String campo) {
        if (valor == null || valor.isBlank() || valor.strip().length() > 1000) {
            throw new IllegalArgumentException("Indica " + campo + " con un máximo de 1000 caracteres.");
        }
        return valor.strip();
    }
}
