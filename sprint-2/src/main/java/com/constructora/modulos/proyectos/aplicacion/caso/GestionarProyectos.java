package com.constructora.modulos.proyectos.aplicacion.caso;

import com.constructora.modulos.proyectos.aplicacion.puerto.salida.RepositorioProyectos;

import java.util.List;
import java.util.Optional;
import com.constructora.modulos.proyectos.dominio.Proyecto;

public final class GestionarProyectos {
    private final RepositorioProyectos repositorio;

    public GestionarProyectos(RepositorioProyectos repositorio) {
        this.repositorio = repositorio;
    }

    public Obra registrar(String nombre, Proyecto.Ficha ficha, Proyecto.Estado estado) {
        var inicial = estado == null ? Proyecto.Estado.PLANIFICADO : estado;
        if (inicial == Proyecto.Estado.FINALIZADO) {
            throw new IllegalArgumentException("Una obra nueva necesita actividades completadas antes de finalizar.");
        }
        var proyecto = repositorio.guardar(validarNombre(nombre), ficha, inicial);
        return new Obra(proyecto.getId(), proyecto.getNombre());
    }

    public List<Obra> listar() {
        return repositorio.listar().stream()
                .map(proyecto -> new Obra(proyecto.getId(), proyecto.getNombre()))
                .toList();
    }

    public List<Seguimiento> catalogo() {
        return repositorio.catalogo().stream().map(this::seguimiento).toList();
    }

    public boolean bloquearOperable(long id) {
        return repositorio.bloquearOperable(id);
    }

    public Optional<Seguimiento> detalle(long id) {
        return repositorio.buscar(id).map(this::seguimiento);
    }

    public Optional<Seguimiento> actualizar(long id, String nombre, Proyecto.Estado estado, Proyecto.Ficha ficha, String actor) {
        if (estado == null) throw new IllegalArgumentException("Indica el estado de la obra");
        return repositorio.actualizar(id, validarNombre(nombre), estado, ficha, actor).map(this::seguimiento);
    }

    private Seguimiento seguimiento(Proyecto.Detalle obra) {
        return new Seguimiento(obra.id(), obra.nombre(), obra.estado(), obra.avance(), obra.ficha(), obra.archivado());
    }

    private String validarNombre(String nombre) {
        if (nombre == null || nombre.isBlank() || nombre.strip().length() > 200) {
            throw new IllegalArgumentException("Indica un nombre de obra de hasta 200 caracteres");
        }
        return nombre.strip();
    }

    public record Obra(long id, String nombre) {}
    public record Seguimiento(long id, String nombre, Proyecto.Estado estado, int avance, Proyecto.Ficha ficha, boolean archivado) {}
}
