package com.constructora.modulos.reportes.aplicacion;

import com.constructora.modulos.reportes.dominio.Reporte.Vista;
import java.util.List;
import java.util.Optional;
import static com.constructora.modulos.reportes.dominio.CentroReportes.*;

public interface FuenteCentroReportes {
    List<Opcion> obras();
    Resultado consultar(Tipo tipo, Vista vista, Filtros filtros, int pagina, int tamano, boolean exportar);
    Optional<Partidas> partidas(long id);
}