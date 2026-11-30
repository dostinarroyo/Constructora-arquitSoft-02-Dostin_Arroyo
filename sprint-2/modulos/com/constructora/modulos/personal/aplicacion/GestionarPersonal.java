package com.constructora.modulos.personal.aplicacion;

import com.constructora.modulos.personal.dominio.Trabajador;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.function.BiPredicate;
import java.util.function.LongPredicate;
import static com.constructora.modulos.personal.dominio.Trabajador.*;

public record GestionarPersonal(RepositorioPersonal repositorio, LongPredicate obraOperable,
                                BiPredicate<Long, Long> actividadEnObra) {
    public Trabajador crear(Trabajador ficha) { return repositorio.crear(ficha); }

    public Optional<Trabajador> actualizar(long id, Trabajador ficha, String motivo, String actor) {
        return repositorio.actualizar(id, ficha, motivo, actor);
    }

    public List<Trabajador> listar() { return repositorio.listar(); }

    public List<Asignacion> asignaciones() { return repositorio.asignaciones(); }

    public Optional<Asignacion> asignar(long trabajador, long obra, Long actividad, Periodo periodo, Long reemplaza,
                                       String motivo) {
        if (!obraOperable.test(obra) || actividad != null && !actividadEnObra.test(obra, actividad)) {
            throw new IllegalArgumentException("Selecciona una obra vigente y una actividad que le pertenezca.");
        }
        return repositorio.asignar(trabajador, obra, actividad, periodo, reemplaza,
                reemplaza == null ? null : Trabajador.motivo(motivo));
    }

    public boolean finalizar(long id, String motivo) {
        return repositorio.finalizar(id, hoy(), Trabajador.motivo(motivo));
    }

    public List<Opcion> catalogo() { return repositorio.catalogo(); }

    public void guardarOpcion(TipoCatalogo tipo, String nombre, boolean activa) {
        if (tipo == null) throw new IllegalArgumentException("Selecciona un catálogo.");
        String valor = opcional(nombre, 100);
        if (valor == null) throw new IllegalArgumentException("Indica el nombre.");
        repositorio.guardarOpcion(new Opcion(tipo, valor, activa));
    }

    public List<Jornada> asistencia(long obra, LocalDate fecha) { return repositorio.asistencia(obra, fecha); }

    public void registrar(Jornada jornada, String actor) { repositorio.registrar(jornada, actor); }

    public Costo costo(long obra, LocalDate desde, LocalDate hasta) {
        if (desde != null && hasta != null && desde.isAfter(hasta))
            throw new IllegalArgumentException("Revisa el período de costos.");
        return repositorio.costo(obra, desde, hasta);
    }
}