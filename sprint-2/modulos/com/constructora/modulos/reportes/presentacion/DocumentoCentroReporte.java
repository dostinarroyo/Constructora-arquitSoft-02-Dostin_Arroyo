package com.constructora.modulos.reportes.presentacion;

import java.io.ByteArrayOutputStream;
import java.nio.charset.Charset;
import java.nio.charset.StandardCharsets;
import java.time.ZonedDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.stream.Collectors;
import static com.constructora.modulos.reportes.dominio.CentroReportes.*;

final class DocumentoCentroReporte {
    private static final Charset ANSI=Charset.forName("windows-1252");
    private DocumentoCentroReporte() {}
    record Documento(String tipo,String extension,byte[] datos) {}

    static Documento generar(String formato,Resultado reporte,String usuario) {
        var metadatos=metadatos(reporte,usuario);
        return switch(formato) {
            case "csv" -> new Documento("text/csv;charset=UTF-8","csv",csv(reporte,metadatos));
            case "excel" -> new Documento("application/vnd.ms-excel;charset=UTF-8","xml",excel(reporte,metadatos));
            case "pdf" -> new Documento("application/pdf","pdf",pdf(reporte,metadatos));
            default -> throw new IllegalArgumentException("Elige PDF, Excel o CSV.");
        };
    }

    private static List<List<String>> metadatos(Resultado r,String usuario) {
        var f=r.filtros();
        return List.of(List.of("ConstructoraSys",r.titulo()),List.of("Obra",r.obra()),
                List.of("Período",valor(f.desde(),"Sin inicio")+" al "+valor(f.hasta(),"Sin fin")),
                List.of("Generado",ZonedDateTime.now(ZoneId.of("America/Lima")).format(DateTimeFormatter.ofPattern("dd/MM/uuuu HH:mm z"))),
                List.of("Usuario",usuario),List.of("Estado",valor(f.estado(),"Todos")),
                List.of("Categoría",valor(f.categoria(),"Todas")),List.of("Responsable",valor(f.responsable(),"Todos")));
    }

    private static String valor(Object v,String respaldo){return v==null?respaldo:v.toString();}

    private static List<List<String>> filas(Resultado r,List<List<String>> meta) {
        var filas=new ArrayList<>(meta);
        r.indicadores().forEach(i->filas.add(List.of(i.titulo(),i.valor())));
        filas.add(List.of());
        filas.add(r.columnas());
        r.filas().forEach(f->filas.add(f.datos()));
        return filas;
    }

    private static byte[] csv(Resultado r,List<List<String>> meta) {
        return ("\ufeff"+filas(r,meta).stream().map(f->f.stream().map(v->{
            var seguro=v.matches("(?s)^(?:[\\s]*[=+@-]|[\\t\\r\\n]).*") && !v.matches("-?\\d+(\\.\\d+)?") ? "'"+v : v;
            return "\""+seguro.replace("\"","\"\"")+"\"";
        }).collect(Collectors.joining(","))).collect(Collectors.joining("\r\n"))).getBytes(StandardCharsets.UTF_8);
    }

    private static byte[] excel(Resultado r,List<List<String>> meta) {
        var documento=new StringBuilder("""
                <?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?>
                <Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
                <Worksheet ss:Name="Reporte"><Table>
                """);
        for(var f:filas(r,meta)) {
            documento.append("<Row>");
            for(var v:f) documento.append("<Cell><Data ss:Type=\"").append(v.matches("-?\\d+(\\.\\d+)?")?"Number":"String")
                    .append("\">").append(xml(v)).append("</Data></Cell>");
            documento.append("</Row>");
        }
        return documento.append("</Table></Worksheet></Workbook>").toString().getBytes(StandardCharsets.UTF_8);
    }

    private static String xml(String texto) {
        return texto.replaceAll("[\\p{Cntrl}&&[^\\n\\r\\t]]"," ").replace("&","&amp;").replace("<","&lt;").replace(">","&gt;");
    }

    private static byte[] pdf(Resultado r,List<List<String>> meta) {
        final int ancho=766/Math.max(1,r.columnas().size());
        final int caracteres=Math.max(8,ancho/5-1);
        var paginas=new ArrayList<String>();
        var pagina=cabecera(r,meta,ancho,caracteres);
        int y=365-altura(r.columnas(),caracteres);
        if(r.filas().isEmpty()) linea(pagina,"Sin datos disponibles",38,y,10);
        for(var f:r.filas()){
            int alto=altura(f.datos(),caracteres);
            if(y-alto<45){
                paginas.add(pagina.toString());
                pagina=cabecera(r,meta,ancho,caracteres);
                y=365-altura(r.columnas(),caracteres);
            }
            tabla(pagina,f.datos(),y,ancho,caracteres);
            y-=alto;
        }
        paginas.add(pagina.toString());
        return empaquetar(paginas);
    }

    private static StringBuilder cabecera(Resultado r,List<List<String>> meta,int ancho,int caracteres){
        var s=new StringBuilder("0.75 0.93 0.25 rg 38 542 23 23 re f 0.03 0.25 0.17 RG 2.5 w 39 543 m 60 564 l S 0 0 0 rg 0.45 w\n");
        linea(s,"ConstructoraSys · "+r.titulo(),70,548,15);
        int y=527;
        for(var fila:meta.subList(1,meta.size())) {
            linea(s,fila.get(0)+": "+fila.get(1),38,y,9);
            y-=15;
        }
        String totales=r.indicadores().stream().map(i->i.titulo()+": "+valor(i.valor().isBlank()?null:i.valor(),"Sin datos"))
                .collect(Collectors.joining("  ·  "));
        for(var texto:envolver(totales,142)){linea(s,texto,38,y-3,9);y-=11;}
        tabla(s,r.columnas(),365,ancho,caracteres);
        return s;
    }

    private static void tabla(StringBuilder s,List<String> celdas,int y,int ancho,int caracteres) {
        int x=38;
        for(var celda:celdas) {
            int filaY=y;
            for(var parte:envolver(celda,caracteres)) {
                linea(s,parte,x+2,filaY,8);
                filaY-=10;
            }
            x+=ancho;
        }
        s.append("0.8 0.86 0.83 RG 38 ").append(y+6).append(" m ").append(x).append(' ').append(y+6).append(" l S\n");
    }

    private static int altura(List<String> celdas,int caracteres){
        return celdas.stream().mapToInt(c->envolver(c,caracteres).size()).max().orElse(1)*10+6;
    }

    private static List<String> envolver(String s,int limite){
        s=s.replaceAll("[\\p{Cntrl}]"," ");
        var partes=new ArrayList<String>();
        while(s.length()>limite){
            int corte=s.lastIndexOf(' ',limite);
            if(corte<=0)corte=limite;
            partes.add(s.substring(0,corte));
            s=s.substring(corte).stripLeading();
        }
        partes.add(s);
        return partes;
    }

    private static void linea(StringBuilder s,String texto,int x,int y,int tamano){
        s.append("BT /F1 ").append(tamano).append(" Tf ").append(x).append(' ').append(y).append(" Td <")
                .append(HexFormat.of().formatHex(texto.getBytes(ANSI))).append("> Tj ET\n");
    }

    private static byte[] empaquetar(List<String> paginas) {
        var objetos=new ArrayList<String>();
        objetos.add("<< /Type /Catalog /Pages 2 0 R >>");
        var hijos=new StringBuilder();
        for(int i=0;i<paginas.size();i++)hijos.append(4+2*i).append(" 0 R ");
        objetos.add("<< /Type /Pages /Count "+paginas.size()+" /Kids ["+hijos+"] >>");
        objetos.add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
        for(int i=0;i<paginas.size();i++){
            objetos.add("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /Font << /F1 3 0 R >> >> /Contents "+(5+2*i)+" 0 R >>");
            var contenido=new StringBuilder(paginas.get(i));
            linea(contenido,"Página "+(i+1)+" de "+paginas.size(),710,24,9);
            objetos.add("<< /Length "+contenido.toString().getBytes(ANSI).length+" >>\nstream\n"+contenido+"endstream");
        }
        var salida=new ByteArrayOutputStream();
        var offsets=new ArrayList<Integer>();
        salida.writeBytes("%PDF-1.4\n".getBytes(ANSI));
        for(int i=0;i<objetos.size();i++){
            offsets.add(salida.size());
            salida.writeBytes(((i+1)+" 0 obj\n"+objetos.get(i)+"\nendobj\n").getBytes(ANSI));
        }
        int xref=salida.size();
        var pie=new StringBuilder("xref\n0 "+(objetos.size()+1)+"\n0000000000 65535 f \n");
        for(var offset:offsets)pie.append(String.format(Locale.ROOT,"%010d 00000 n \n",offset));
        pie.append("trailer\n<< /Size ").append(objetos.size()+1).append(" /Root 1 0 R >>\nstartxref\n").append(xref).append("\n%%EOF\n");
        salida.writeBytes(pie.toString().getBytes(ANSI));
        return salida.toByteArray();
    }
}
