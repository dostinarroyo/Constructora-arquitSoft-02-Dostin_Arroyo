package com.constructora.modulos.actividades.aplicacion;

import com.constructora.modulos.actividades.dominio.Actividad;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;
import java.util.function.LongPredicate;

public class GestionarActividades {
    private final RepositorioActividades actividades;
    private final LongPredicate obraExiste;
    private final LongPredicate obraOperable;

    public GestionarActividades(RepositorioActividades actividades, LongPredicate obraExiste, LongPredicate obraOperable) {
        this.actividades = actividades;
        this.obraExiste = obraExiste;
        this.obraOperable = obraOperable;
    }

    public Optional<Actividad> registrar(long obra, String nombre, Actividad.Ficha ficha, String actor) {
        if (!obraOperable.test(obra)) return Optional.empty();
        return Optional.of(actividades.crear(obra, Actividad.validarNombre(nombre), ficha, actor));
    }

    public Optional<List<Actividad>> listar(long obra) {
        return obraExiste.test(obra) ? Optional.of(actividades.listar(obra)) : Optional.empty();
    }

    public Optional<Actividad> detalle(long obra, long id) {
        return actividades.buscar(obra, id);
    }

    public Optional<List<Actividad.Evento>> historial(long obra) {
        return obraExiste.test(obra) ? Optional.of(actividades.historial(obra)) : Optional.empty();
    }

    public Optional<List<Actividad.Partida>> partidas(long obra, LocalDate desde, LocalDate hasta) {
        if (desde == null || hasta == null || hasta.isBefore(desde))
            throw new IllegalArgumentException("Indica un período de valorización válido.");
        return obraExiste.test(obra) ? Optional.of(actividades.partidas(obra, desde, hasta)) : Optional.empty();
    }

    public Optional<Actividad> editar(long obra, long id, String nombre, Actividad.Ficha ficha, String actor) {
        if (ficha == null) throw new IllegalArgumentException("Completa la ficha de la actividad.");
        return operable(obra, id).map(actual -> actividades.editar(actual, Actividad.validarNombre(nombre), ficha, actor));
    }

    public Optional<Actividad> actualizar(long obra, long id, Actividad.RegistroAvance datos, String actor) {
        int porcentaje = Actividad.validarAvance(datos.avance());
        LocalDate hoy = LocalDate.now(ZoneId.of("America/Lima"));
        if (datos.fecha().isAfter(hoy)) throw new IllegalArgumentException("La fecha del avance no puede ser futura.");
        var registro = new Actividad.RegistroAvance(porcentaje, datos.fecha(), Actividad.texto(datos.descripcion(), 2000, true),
                Actividad.texto(datos.observaciones(), 2000, false), Actividad.validarMetrado(datos.metrado()),
                Actividad.validarEvidencia(datos.evidencia()));
        return operable(obra, id).map(actual -> actividades.registrarAvance(actual, registro, actor));
    }

    public Optional<Actividad> archivar(long obra, long id, String decision, String observaciones, String actor) {
        return operable(obra, id).map(actual -> actividades.archivar(actual, decision,
                Actividad.texto(observaciones, 2000, true), actor));
    }

    private Optional<Actividad> operable(long obra, long id) {
        if (!obraOperable.test(obra)) return Optional.empty();
        return actividades.buscar(obra, id).filter(actual -> !"APROBADA".equals(actual.archivo()));
    }
}
