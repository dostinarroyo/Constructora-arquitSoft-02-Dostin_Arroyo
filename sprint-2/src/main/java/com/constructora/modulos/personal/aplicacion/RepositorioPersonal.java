package com.constructora.modulos.personal.aplicacion;

import com.constructora.modulos.personal.dominio.Trabajador;
import java.util.List;
import java.util.Optional;

public interface RepositorioPersonal {
    Trabajador crear(Trabajador ficha);
    Optional<Trabajador> actualizar(long id, Trabajador ficha);
    List<Trabajador> listar();
    Optional<Trabajador.Asignacion> asignar(long trabajador, long obra, Long actividad);
    List<Trabajador.Asignacion> asignaciones();
}
