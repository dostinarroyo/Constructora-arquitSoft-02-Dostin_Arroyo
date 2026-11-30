package com.constructora.modulos.actividades.aplicacion;

import com.constructora.modulos.actividades.dominio.Actividad;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface RepositorioActividades {
    Actividad crear(long obra, String nombre, Actividad.Ficha ficha, String actor);
    List<Actividad> listar(long obra);
    Optional<Actividad> buscar(long obra, long actividad);
    Actividad editar(Actividad anterior, String nombre, Actividad.Ficha ficha, String actor);
    Actividad registrarAvance(Actividad anterior, Actividad.RegistroAvance registro, String actor);
    Actividad archivar(Actividad anterior, String decision, String observaciones, String actor);
    List<Actividad.Evento> historial(long obra);
    List<Actividad.Partida> partidas(long obra, LocalDate desde, LocalDate hasta);
    List<Actividad.Ejecucion> ejecuciones(long obra, LocalDate desde, LocalDate hasta);
}
