package com.constructora.modulos.proyectos.aplicacion.puerto.salida;

import com.constructora.modulos.proyectos.dominio.Proyecto;

import java.util.List;
import java.util.Optional;

public interface RepositorioProyectos {
    Proyecto guardar(String nombre, Proyecto.Ficha ficha, Proyecto.Estado estado);

    List<Proyecto> listar();

    List<Proyecto.Detalle> catalogo();

    boolean existe(long id);
    boolean bloquearOperable(long id);
    Optional<Proyecto.Detalle> buscar(long id);
    Optional<Proyecto.Detalle> actualizar(long id, String nombre, Proyecto.Estado estado, Proyecto.Ficha ficha, String actor);
}
