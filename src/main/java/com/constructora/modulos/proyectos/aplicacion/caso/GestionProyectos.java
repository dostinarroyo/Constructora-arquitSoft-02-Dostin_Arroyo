package com.constructora.modulos.proyectos.aplicacion.caso;

import java.util.List;
import com.constructora.modulos.proyectos.aplicacion.puerto.salida.ProyectoRepository;
import com.constructora.modulos.proyectos.dominio.Proyecto;

public class GestionProyectos {
    private final ProyectoRepository repositorio;

    public GestionProyectos(ProyectoRepository repositorio) {
        this.repositorio = repositorio;
    }

    public void registrar(String nombre) {
        repositorio.guardar(new Proyecto(null, nombre, Proyecto.Estado.PLANIFICADO));
    }

    public List<ProyectoResumen> listar() {
        return repositorio.listar().stream()
                .map(proyecto -> new ProyectoResumen(proyecto.id(), proyecto.nombre(), proyecto.estado().name()))
                .toList();
    }

    public record ProyectoResumen(Long id, String nombre, String estado) {}
}
