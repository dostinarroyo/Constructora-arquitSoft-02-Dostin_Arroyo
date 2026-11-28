package com.constructora.modulos.maquinaria.aplicacion;

import com.constructora.modulos.maquinaria.dominio.Equipo;
import java.util.List;
import java.util.Optional;

public interface RepositorioEquipos {
    Equipo crear(Equipo equipo);
    Optional<Equipo> buscar(long id);
    Optional<Equipo> actualizar(long id, Equipo datos);
    List<Equipo> listar();
}
