package com.constructora.modulos.personal.aplicacion;

import com.constructora.modulos.personal.dominio.Trabajador;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import static com.constructora.modulos.personal.dominio.Trabajador.*;

public interface RepositorioPersonal {
    Trabajador crear(Trabajador ficha);
    Optional<Trabajador> actualizar(long id, Trabajador ficha, String motivo, String actor);
    List<Trabajador> listar();
    Optional<Asignacion> asignar(long trabajador, long obra, Long actividad, Periodo periodo, Long reemplaza, String motivo);
    List<Asignacion> asignaciones();
    boolean finalizar(long asignacion, LocalDate fecha, String motivo);
    List<Opcion> catalogo();
    void guardarOpcion(Opcion opcion);
    List<Jornada> asistencia(long obra, LocalDate fecha);
    void registrar(Jornada jornada, String actor);
    Costo costo(long obra, LocalDate desde, LocalDate hasta);
}