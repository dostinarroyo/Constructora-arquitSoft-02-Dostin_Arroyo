package com.constructora.modulos.personal.aplicacion;

import com.constructora.modulos.personal.dominio.Trabajador;
import java.util.List;
import java.util.Optional;
import java.util.function.BiPredicate;
import java.util.function.LongPredicate;

public record GestionarPersonal(RepositorioPersonal repositorio, LongPredicate obraExiste,
                                BiPredicate<Long, Long> actividadEnObra) {
    public Trabajador crear(Trabajador ficha) { return repositorio.crear(ficha); }

    public Optional<Trabajador> actualizar(long id, Trabajador ficha) {
        return repositorio.actualizar(id, ficha);
    }

    public List<Trabajador> listar() { return repositorio.listar(); }

    public List<Trabajador.Asignacion> asignaciones() { return repositorio.asignaciones(); }

    public Optional<Trabajador.Asignacion> asignar(long trabajador, long obra, Long actividad) {
        if (!obraExiste.test(obra) || actividad != null && !actividadEnObra.test(obra, actividad)) {
            throw new IllegalArgumentException("Selecciona una obra y una actividad que le pertenezca.");
        }
        return repositorio.asignar(trabajador, obra, actividad);
    }
}
