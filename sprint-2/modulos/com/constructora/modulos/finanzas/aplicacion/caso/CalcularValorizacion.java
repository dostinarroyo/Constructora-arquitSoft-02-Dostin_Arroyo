package com.constructora.modulos.finanzas.aplicacion.caso;

import com.constructora.modulos.finanzas.dominio.PartidaEjecutada;
import com.constructora.modulos.finanzas.dominio.Valorizacion;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public final class CalcularValorizacion {

    public Resultado ejecutar(Long proyectoId, LocalDate inicio, LocalDate fin, List<EntradaPartida> entradas) {
        if (proyectoId == null || proyectoId <= 0 || inicio == null || fin == null || entradas == null) {
            throw new IllegalArgumentException("Indica una obra, el período y las partidas");
        }
        var partidas = entradas.stream().map(entrada -> {
            if (entrada == null || entrada.metradoEjecutado() == null || entrada.precioUnitario() == null) {
                throw new IllegalArgumentException("Indica el metrado y el precio de cada partida");
            }
            return new PartidaEjecutada(entrada.partida(), entrada.metradoEjecutado(), entrada.precioUnitario());
        }).toList();
        var valorizacion = new Valorizacion(proyectoId, inicio, fin, partidas);
        var detalle = valorizacion.partidas().stream()
                .map(partida -> new Detalle(partida.partida(), partida.metradoEjecutado().toPlainString(),
                        partida.precioUnitario().toPlainString(), partida.importe().toPlainString()))
                .toList();
        return new Resultado(proyectoId, inicio, fin, detalle, valorizacion.importeTotal().toPlainString());
    }

    public record EntradaPartida(String partida, BigDecimal metradoEjecutado, BigDecimal precioUnitario) {}

    public record Detalle(String partida, String metradoEjecutado, String precioUnitario, String importe) {}

    public record Resultado(Long proyectoId, LocalDate inicioPeriodo, LocalDate finPeriodo,
                            List<Detalle> partidas, String importeTotal) {}
}
