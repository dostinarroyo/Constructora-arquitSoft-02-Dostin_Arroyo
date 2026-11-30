package com.constructora.modulos.finanzas.dominio;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class ValorizacionTest {

    @Test
    void calculaLosImportesYElTotal() {
        var partidas = List.of(
                new PartidaEjecutada("Partida en m²", new BigDecimal("10"), new BigDecimal("25")),
                new PartidaEjecutada("Partida en m³", new BigDecimal("4"), new BigDecimal("80"))
        );
        var inicio = LocalDate.of(2026, 11, 1);
        var fin = LocalDate.of(2026, 11, 30);
        var valorizacion = new Valorizacion(1L, inicio, fin, partidas);

        comprobarImporte("250", valorizacion.partidas().get(0).importe());
        comprobarImporte("320", valorizacion.partidas().get(1).importe());
        comprobarImporte("570", valorizacion.importeTotal());
    }

    @Test
    void conservaLaPrecisionDelImporteDecimal() {
        var partidaDecimal = new PartidaEjecutada(
                "Partida decimal", new BigDecimal("1.25"), new BigDecimal("10.50"));
        comprobarImporte("13.125", partidaDecimal.importe());
    }

    @Test
    void rechazaPeriodosInvertidosYValorizacionesSinPartidas() {
        var inicio = LocalDate.of(2026, 11, 1);
        var fin = LocalDate.of(2026, 11, 30);
        var partidas = List.of(new PartidaEjecutada("Partida", BigDecimal.ONE, BigDecimal.ONE));

        assertThrows(IllegalArgumentException.class, () -> new Valorizacion(1L, fin, inicio, partidas));
        assertThrows(IllegalArgumentException.class, () -> new Valorizacion(1L, inicio, fin, List.of()));
    }

    @Test
    void rechazaMetradosYPreciosNegativos() {
        assertThrows(IllegalArgumentException.class,
                () -> new PartidaEjecutada("Partida", BigDecimal.ONE.negate(), BigDecimal.ONE));
        assertThrows(IllegalArgumentException.class,
                () -> new PartidaEjecutada("Partida", BigDecimal.ONE, BigDecimal.ONE.negate()));
    }

    private static void comprobarImporte(String esperado, BigDecimal obtenido) {
        assertEquals(0, obtenido.compareTo(new BigDecimal(esperado)),
                () -> "Importe esperado: " + esperado + ", obtenido: " + obtenido);
    }
}
