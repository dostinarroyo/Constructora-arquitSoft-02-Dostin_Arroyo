package com.constructora.modulos.reportes.aplicacion;

import com.constructora.modulos.reportes.dominio.Reporte;

public interface FuenteReportes {
    Reporte obtener(Reporte.Tipo tipo, Reporte.Vista vista);
    Reporte panel();
}
