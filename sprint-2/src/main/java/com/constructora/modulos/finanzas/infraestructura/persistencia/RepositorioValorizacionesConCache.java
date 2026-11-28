package com.constructora.modulos.finanzas.infraestructura.persistencia;

import com.constructora.modulos.finanzas.aplicacion.caso.CalcularValorizacion.Resultado;
import com.constructora.modulos.finanzas.aplicacion.puerto.salida.RepositorioValorizaciones;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;

public final class RepositorioValorizacionesConCache implements RepositorioValorizaciones {
    private final RepositorioValorizaciones origen;
    private final Map<Long, Resultado> registros;

    public RepositorioValorizacionesConCache(RepositorioValorizaciones origen, int capacidad) {
        this.origen = origen;
        this.registros = Collections.synchronizedMap(new LinkedHashMap<>(16, 0.75f, true) {
            @Override
            protected boolean removeEldestEntry(Map.Entry<Long, Resultado> entrada) {
                return size() > capacidad;
            }
        });
    }

    @Override
    public long guardar(Resultado valorizacion) {
        // Un registro nuevo tiene su propio ID y no modifica detalles existentes.
        return origen.guardar(valorizacion);
    }

    @Override
    public Optional<Resultado> buscar(long id) {
        var guardado = registros.get(id);
        if (guardado != null) {
            return Optional.of(guardado);
        }
        var resultado = origen.buscar(id);
        resultado.ifPresent(detalle -> registros.put(id, detalle));
        return resultado;
    }
}
