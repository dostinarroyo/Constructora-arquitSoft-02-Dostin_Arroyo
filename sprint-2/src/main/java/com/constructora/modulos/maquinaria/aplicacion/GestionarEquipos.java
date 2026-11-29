package com.constructora.modulos.maquinaria.aplicacion;

import com.constructora.modulos.maquinaria.dominio.Equipo;
import java.util.List;
import java.util.Optional;
import java.util.function.LongPredicate;

public record GestionarEquipos(RepositorioEquipos repositorio, LongPredicate obraOperable) {
    public List<Equipo> listar() { return repositorio.listar(); }
    public Optional<Equipo> buscar(long id) { return repositorio.buscar(id); }
    public List<Equipo.Evento> historial() { return repositorio.historial(); }

    public Equipo crear(Equipo equipo, String actor) {
        validarObra(equipo.proyectoId());
        return repositorio.crear(equipo, actor);
    }

    public Optional<Equipo> actualizar(long id, Equipo equipo, String actor) {
        validarObra(equipo.proyectoId());
        return repositorio.actualizar(id, equipo, actor);
    }

    public Optional<Equipo> operar(long id, Equipo.Operacion operacion, String actor) {
        if (operacion.accion() == Equipo.Accion.ASIGNAR) validarObra(operacion.proyectoId());
        return repositorio.operar(id, operacion, actor);
    }

    private void validarObra(Long obra) {
        if (obra != null && !obraOperable.test(obra)) throw new IllegalArgumentException("Selecciona una obra operable.");
    }
}