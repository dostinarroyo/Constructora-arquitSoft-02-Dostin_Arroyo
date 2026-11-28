package com.constructora.modulos.maquinaria.aplicacion;

import com.constructora.modulos.maquinaria.dominio.Equipo;
import java.util.List;
import java.util.Optional;
import java.util.function.LongPredicate;

public record GestionarEquipos(RepositorioEquipos repositorio, LongPredicate obraExiste) {
    public List<Equipo> listar() { return repositorio.listar(); }
    public Optional<Equipo> buscar(long id) { return repositorio.buscar(id); }

    public Equipo crear(String nombre, Equipo.Estado estado, Long obra) {
        return repositorio.crear(validar(nombre, estado, obra));
    }

    public Optional<Equipo> actualizar(long id, String nombre, Equipo.Estado estado, Long obra) {
        return repositorio.actualizar(id, validar(nombre, estado, obra));
    }

    private Equipo validar(String nombre, Equipo.Estado estado, Long obra) {
        var equipo = Equipo.datos(nombre, estado, obra);
        if (obra != null && !obraExiste.test(obra)) throw new IllegalArgumentException("La obra no existe.");
        return equipo;
    }
}
