package com.constructora.modulos.proyectos.aplicacion.puerto.salida;

import java.util.List;
import com.constructora.modulos.proyectos.dominio.Proyecto;

public interface ProyectoRepository {
    void guardar(Proyecto proyecto);
    List<Proyecto> listar();
}
