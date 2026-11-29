package com.constructora.modulos.reportes.aplicacion;

import com.constructora.modulos.reportes.dominio.Reporte.Vista;
import com.constructora.modulos.usuariosyroles.dominio.Cuenta.Rol;

import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import static com.constructora.modulos.reportes.dominio.CentroReportes.*;

public record ConsultarCentroReportes(FuenteCentroReportes fuente) {
    public static final int MAXIMO_EXPORTACION = 5000;

    public Catalogo catalogo(Rol rol) {
        var categorias = Arrays.stream(Tipo.values()).filter(t -> autorizado(rol,t))
                .map(t -> new Categoria(t,t.titulo(),filtros(t,vista(rol,t)))).toList();
        return new Catalogo(categorias,categorias.isEmpty() ? List.of() : fuente.obras());
    }

    public Optional<Resultado> consultar(Rol rol, Tipo tipo, Filtros f, int pagina, int tamano, boolean exportar) {
        if (!autorizado(rol,tipo)) return Optional.empty();
        if (pagina < 1 || tamano < 1 || tamano > 100)
            throw new IllegalArgumentException("Usa una página positiva con hasta 100 filas.");
        Vista vista = vista(rol,tipo);
        var filtros = filtros(tipo,vista);
        if (f.estado()!=null && !filtros.contains("estado") || f.categoria()!=null && !filtros.contains("categoria")
                || f.responsable()!=null && !filtros.contains("responsable"))
            throw new IllegalArgumentException("Uno de los filtros no aplica a este reporte.");
        return Optional.of(fuente.consultar(tipo,vista,f,pagina,exportar ? MAXIMO_EXPORTACION : tamano,exportar));
    }

    public boolean autorizado(Rol rol, Tipo tipo) {
        return switch (rol) {
            case ADMINISTRADOR -> false;
            case GERENCIA, REVISION -> true;
            case PROYECTOS -> tipo != Tipo.VALORIZACIONES;
            case ALMACEN -> tipo == Tipo.MATERIALES;
            case PERSONAL -> tipo == Tipo.PERSONAL;
            case FINANZAS -> List.of(Tipo.PROYECTOS,Tipo.ACTIVIDADES,Tipo.MATERIALES,Tipo.FINANZAS,Tipo.VALORIZACIONES).contains(tipo);
        };
    }

    public Optional<Partidas> partidas(long id) { return fuente.partidas(id); }

    private Vista vista(Rol rol, Tipo tipo) {
        return switch (rol) {
            case GERENCIA, REVISION -> Vista.CONSOLIDADO;
            case PROYECTOS -> Vista.COORDINACION;
            case FINANZAS -> tipo == Tipo.MATERIALES ? Vista.FINANCIERA : Vista.DETALLE;
            default -> Vista.DETALLE;
        };
    }

    private List<String> filtros(Tipo tipo, Vista vista) {
        return switch (tipo) {
            case PROYECTOS, ACTIVIDADES, VALORIZACIONES -> List.of("obra","desde","hasta","estado","responsable");
            case MATERIALES -> vista==Vista.FINANCIERA ? List.of("obra","desde","hasta","categoria")
                    : List.of("obra","desde","hasta","estado","categoria");
            case PERSONAL, MAQUINARIA -> List.of("obra","desde","hasta","estado","categoria");
            case FINANZAS -> List.of("obra","desde","hasta");
        };
    }
}
