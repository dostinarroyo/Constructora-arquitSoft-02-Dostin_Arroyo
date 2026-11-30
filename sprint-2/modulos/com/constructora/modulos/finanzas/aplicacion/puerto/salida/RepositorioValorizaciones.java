package com.constructora.modulos.finanzas.aplicacion.puerto.salida;

import com.constructora.modulos.finanzas.aplicacion.caso.CalcularValorizacion.Resultado;

import java.util.Optional;

public interface RepositorioValorizaciones {

    long guardar(Resultado valorizacion);

    Optional<Resultado> buscar(long id);
}
