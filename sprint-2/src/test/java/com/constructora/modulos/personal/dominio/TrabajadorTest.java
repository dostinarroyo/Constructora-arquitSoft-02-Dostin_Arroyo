package com.constructora.modulos.personal.dominio;

import org.junit.jupiter.api.Test;
import java.math.BigDecimal;
import java.time.LocalDate;
import static com.constructora.modulos.personal.dominio.Trabajador.*;
import static org.junit.jupiter.api.Assertions.*;

class TrabajadorTest {
    private final LocalDate fecha = LocalDate.of(2024, 2, 6);

    @Test
    void calculaCostoPorModalidadYConservaJornadasPendientes() {
        var jornada = new Jornada(1, 2, fecha, EstadoJornada.PRESENTE, new BigDecimal("7.50"), null);
        assertEquals(new BigDecimal("100.00"), jornada.costo(ficha(Modalidad.JORNADA, "100")));
        assertEquals(new BigDecimal("76.88"), jornada.costo(ficha(Modalidad.HORA, "10.25")));
        assertEquals(new BigDecimal("100.00"), jornada.costo(ficha(Modalidad.MENSUAL, "2900")));
        assertNull(jornada.costo(ficha(null, null)));
        assertEquals(new BigDecimal("0.00"),
                new Jornada(1, 2, fecha, EstadoJornada.DESCANSO, null, null).costo(ficha(Modalidad.HORA, "10")));
    }

    @Test
    void validaFechasYHoras() {
        assertThrows(IllegalArgumentException.class,
                () -> new Jornada(1, 2, fecha, EstadoJornada.PRESENTE, BigDecimal.ZERO, null));
        assertThrows(IllegalArgumentException.class,
                () -> new Jornada(1, 2, fecha, EstadoJornada.AUSENTE, BigDecimal.ONE, null));
        assertThrows(IllegalArgumentException.class, () -> new Periodo(fecha, fecha.minusDays(1), null, null));
        var asignacion = new Asignacion(1, 1, 2, null, "Obra", null, fecha, fecha.plusDays(4),
                fecha.plusDays(2), null, null, "Cierre", false);
        assertTrue(asignacion.cubre(fecha));
        assertFalse(asignacion.cubre(fecha.plusDays(2)));
    }

    private Trabajador ficha(Modalidad modalidad, String monto) {
        return Trabajador.ficha("Prueba", "Sintética", "01234567", "Operario", true, null, null,
                null, modalidad, monto == null ? null : new BigDecimal(monto));
    }
}