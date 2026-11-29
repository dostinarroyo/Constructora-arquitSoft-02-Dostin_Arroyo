package com.constructora.modulos.reportes.dominio;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public final class CentroReportes {
    private CentroReportes() {}

    public enum Tipo {
        PROYECTOS("Proyectos y avance"), ACTIVIDADES("Actividades"), MATERIALES("Materiales y almacén"),
        PERSONAL("Personal"), MAQUINARIA("Maquinaria"), FINANZAS("Finanzas"), VALORIZACIONES("Valorizaciones");
        private final String titulo;
        Tipo(String titulo) { this.titulo = titulo; }
        public String titulo() { return titulo; }
    }
    public record Opcion(long id, String nombre) {}
    public record Categoria(Tipo tipo, String titulo, List<String> filtros) {}
    public record Catalogo(List<Categoria> categorias, List<Opcion> obras) {}
    public record Filtros(Long obra, LocalDate desde, LocalDate hasta, String estado, String categoria, String responsable) {
        public Filtros {
            if (obra != null && obra <= 0 || desde != null && hasta != null && desde.isAfter(hasta))
                throw new IllegalArgumentException("Revisa la obra y el período consultado.");
            estado = limpiar(estado);
            categoria = limpiar(categoria);
            responsable = limpiar(responsable);
        }
        private static String limpiar(String valor) {
            if (valor == null || valor.isBlank()) return null;
            if (valor.strip().length() > 150) throw new IllegalArgumentException("Un filtro supera su longitud máxima.");
            return valor.strip();
        }
    }

    public record Fila(Long id, List<String> datos) {}
    public record Indicador(String titulo, String valor) {}
    public record Punto(String etiqueta, BigDecimal valor) {}
    public record Grafico(String titulo, String tipo, List<Punto> puntos) {}
    public record Resultado(String titulo, String obra, Filtros filtros, List<String> columnas, List<Fila> filas,
                            long total, int pagina, int tamano, List<Indicador> indicadores, List<Grafico> graficos) {}

    public record Partidas(String codigo, String obra, LocalDate inicio, LocalDate fin, List<String> columnas,
                           List<List<String>> filas) {}
}