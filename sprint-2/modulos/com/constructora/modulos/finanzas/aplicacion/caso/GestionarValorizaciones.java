package com.constructora.modulos.finanzas.aplicacion.caso;

import com.constructora.modulos.finanzas.aplicacion.puerto.salida.RepositorioValorizaciones;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.function.LongPredicate;

public final class GestionarValorizaciones {

    private final CalcularValorizacion calcular;
    private final RepositorioValorizaciones repositorio;
    private final LongPredicate proyectoExiste;

    public GestionarValorizaciones(CalcularValorizacion calcular, RepositorioValorizaciones repositorio,
                                   LongPredicate proyectoExiste) {
        this.calcular = calcular;
        this.repositorio = repositorio;
        this.proyectoExiste = proyectoExiste;
    }

    public Registro guardar(Long proyectoId, LocalDate inicio, LocalDate fin,
                            List<CalcularValorizacion.EntradaPartida> partidas) {
        var resultado = calcular.ejecutar(proyectoId, inicio, fin, partidas);
        if (!proyectoExiste.test(resultado.proyectoId())) {
            throw new IllegalArgumentException("Selecciona una obra registrada para guardar la valorización");
        }
        return new Registro(repositorio.guardar(resultado), resultado);
    }

    public Optional<Registro> consultar(long id) {
        return repositorio.buscar(id).map(resultado -> new Registro(id, resultado));
    }

    public record Registro(long id, CalcularValorizacion.Resultado valorizacion) {}
}
