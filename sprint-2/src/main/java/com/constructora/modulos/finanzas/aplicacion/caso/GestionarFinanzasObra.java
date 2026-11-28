package com.constructora.modulos.finanzas.aplicacion.caso;

import com.constructora.modulos.finanzas.aplicacion.puerto.salida.RepositorioFinanzasObra;
import com.constructora.modulos.finanzas.dominio.FinanzasObra;
import com.constructora.modulos.finanzas.dominio.FinanzasObra.Gasto;
import com.constructora.modulos.finanzas.dominio.FinanzasObra.Presupuesto;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.function.LongPredicate;

public record GestionarFinanzasObra(RepositorioFinanzasObra repositorio, LongPredicate existe, LongPredicate obraOperable) {
    public record Consulta(Presupuesto vigente, List<Presupuesto> historial, List<Gasto> gastos) {}

    public Optional<Consulta> consultar(long obra) {
        if (!existe.test(obra)) return Optional.empty();
        var historial = repositorio.presupuestos(obra);
        return Optional.of(new Consulta(historial.isEmpty() ? null : historial.get(0), historial, repositorio.gastos(obra)));
    }

    public Optional<Presupuesto> presupuestar(long obra, BigDecimal importe, String motivo, String usuario) {
        if (!obraOperable.test(obra)) return Optional.empty();
        return Optional.of(repositorio.presupuestar(obra, FinanzasObra.importe(importe, true),
                FinanzasObra.descripcion(motivo), usuario));
    }

    public Optional<Gasto> gastar(long obra, BigDecimal importe, String concepto, String usuario) {
        if (!obraOperable.test(obra)) return Optional.empty();
        return Optional.of(repositorio.gastar(obra, FinanzasObra.importe(importe, false),
                FinanzasObra.descripcion(concepto), usuario));
    }
}
