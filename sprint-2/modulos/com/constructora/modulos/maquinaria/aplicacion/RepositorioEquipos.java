package com.constructora.modulos.maquinaria.aplicacion;

import com.constructora.modulos.maquinaria.dominio.Equipo;
import java.util.List;
import java.util.Optional;

public interface RepositorioEquipos {
    Equipo crear(Equipo equipo, String actor);
    Optional<Equipo> buscar(long id);
    Optional<Equipo> actualizar(long id, Equipo datos, String actor);
    Optional<Equipo> operar(long id, Equipo.Operacion operacion, String actor);
    List<Equipo.Evento> historial();
    List<Equipo> listar();
}