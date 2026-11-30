package com.constructora.modulos.proyectos.aplicacion;

import com.constructora.modulos.proyectos.aplicacion.caso.GestionarProyectos;
import com.constructora.modulos.proyectos.aplicacion.puerto.salida.RepositorioProyectos;
import com.constructora.modulos.proyectos.dominio.Proyecto;
import java.time.LocalDate;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.mockito.MockMakers;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class GestionarProyectosTest {
    private final RepositorioProyectos repositorio =
            mock(RepositorioProyectos.class, withSettings().mockMaker(MockMakers.PROXY));
    private final GestionarProyectos proyectos = new GestionarProyectos(repositorio);

    @Test
    void editaLaFichaSinModificarElAvanceCalculado() {
        var ficha = ficha(LocalDate.of(2026, 11, 26), null);
        when(repositorio.actualizar(98, "Obra", Proyecto.Estado.EN_EJECUCION, ficha, "proyectos"))
                .thenReturn(Optional.of(new Proyecto.Detalle(98, "Obra", Proyecto.Estado.EN_EJECUCION, 46, ficha, false)));
        var guardada = proyectos.actualizar(98, " Obra ", Proyecto.Estado.EN_EJECUCION, ficha, "proyectos").orElseThrow();
        assertEquals(46, guardada.avance());
        assertEquals(ficha, guardada.ficha());
        verify(repositorio).actualizar(98, "Obra", Proyecto.Estado.EN_EJECUCION, ficha, "proyectos");
    }

    @Test
    void rechazaFechasInvertidasYFotografiasFueraDelFormato() {
        assertThrows(IllegalArgumentException.class, () -> ficha(LocalDate.of(2026, 10, 1), null));
        assertThrows(IllegalArgumentException.class,
                () -> ficha(LocalDate.of(2026, 11, 26), "data:image/jpeg;base64,YWJj"));
        verifyNoInteractions(repositorio);
    }

    private Proyecto.Ficha ficha(LocalDate fin, String foto) {
        return new Proyecto.Ficha("Edificación", "Cliente", "Ayacucho", LocalDate.of(2026, 11, 1),
                fin, "Responsable", "Descripción", foto, null);
    }
}
