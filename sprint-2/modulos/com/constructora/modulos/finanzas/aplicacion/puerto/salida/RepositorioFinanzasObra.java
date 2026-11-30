package com.constructora.modulos.finanzas.aplicacion.puerto.salida;

import com.constructora.modulos.finanzas.dominio.FinanzasObra.Gasto;
import com.constructora.modulos.finanzas.dominio.FinanzasObra.Presupuesto;

import java.math.BigDecimal;
import java.util.List;

public interface RepositorioFinanzasObra {
    List<Presupuesto> presupuestos(long obra);
    Presupuesto presupuestar(long obra, BigDecimal importe, String motivo, String usuario);
    List<Gasto> gastos(long obra);
    Gasto gastar(long obra, BigDecimal importe, String concepto, String usuario);
}
