package com.constructora.modulos.reportes.dominio;

import java.util.List;

public record Reporte(List<String> columnas, List<List<String>> filas) {
    public enum Tipo { PROYECTOS, MATERIALES, PERSONAL, MAQUINARIA, FINANZAS }
    public enum Vista { CONSOLIDADO, DETALLE, COORDINACION, FINANCIERA }
}
