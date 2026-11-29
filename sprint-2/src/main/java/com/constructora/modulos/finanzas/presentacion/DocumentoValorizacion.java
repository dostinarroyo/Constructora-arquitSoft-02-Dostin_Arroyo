package com.constructora.modulos.finanzas.presentacion;

import com.constructora.modulos.finanzas.aplicacion.caso.GestionarExpedientes;

import java.io.ByteArrayOutputStream;
import java.nio.charset.Charset;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

final class DocumentoValorizacion {
    private static final Charset WIN_ANSI = Charset.forName("windows-1252");
    private DocumentoValorizacion() {}

    static byte[] pdf(GestionarExpedientes.Ficha ficha) {
        var cuenta=ficha.cuenta();
        var r=cuenta.registro();
        var lineas=new ArrayList<String>();
        lineas.add("ConstructoraSys | Valorización VAL-" + r.id());
        lineas.add("Obra: " + r.proyecto());
        lineas.add("Período: " + r.inicio() + " al " + r.fin() + " | Estado: " + r.estado());
        lineas.add("Responsable: " + r.responsable() + " | Presupuesto v" + r.detalle().version());
        if (r.observaciones()!=null) lineas.add("Observaciones: " + r.observaciones());
        lineas.add("Partidas ejecutadas");
        for (var l:r.detalle().partidas()) {
            var p=l.partida();
            lineas.add(p.codigo()+" · "+p.descripcion()+" · "+l.ejecutado().toPlainString()+" "+p.unidad()
                    +" × S/ "+p.precio().toPlainString()+" = S/ "+l.importe().toPlainString());
        }
        lineas.add("Total del período: S/ " + r.detalle().total().toPlainString());
        if (cuenta.saldo()!=null) lineas.add("Cobrado: S/ "+cuenta.pagado()+" | Pendiente: S/ "+cuenta.saldo());
        return construir(lineas.stream().flatMap(l->envolver(l).stream()).toList());
    }

    private static List<String> envolver(String linea) {
        linea=linea.replaceAll("[\\p{Cntrl}]", " ");
        var r=new ArrayList<String>();
        while (linea.length()>91) {
            int limite=linea.lastIndexOf(' ',91);
            if(limite<=0) limite=91;
            r.add(linea.substring(0,limite));
            linea=linea.substring(limite).stripLeading();
        }
        r.add(linea);
        return r;
    }

    private static byte[] construir(List<String> lineas) {
        var objetos=new ArrayList<String>();
        objetos.add("<< /Type /Catalog /Pages 2 0 R >>");
        int paginas=(lineas.size()+46)/47;
        var hijos=new StringBuilder();
        for(int p=0;p<paginas;p++) hijos.append(4+2*p).append(" 0 R ");
        objetos.add("<< /Type /Pages /Count "+paginas+" /Kids ["+hijos+"] >>");
        objetos.add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
        for(int p=0;p<paginas;p++) {
            int contenido=5+p*2;
            objetos.add("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents "+contenido+" 0 R >>");
            var texto=new StringBuilder("BT /F1 11 Tf 15 TL 40 790 Td\n");
            for(var l:lineas.subList(p*47,Math.min((p+1)*47,lineas.size()))) {
                texto.append('(').append(l.replace("\\","\\\\").replace("(","\\(").replace(")","\\)")).append(") Tj T*\n");
            }
            texto.append("ET\n");
            objetos.add("<< /Length "+texto.toString().getBytes(WIN_ANSI).length+" >>\nstream\n"+texto+"endstream");
        }
        var salida=new ByteArrayOutputStream();
        var offsets=new ArrayList<Integer>();
        salida.writeBytes("%PDF-1.4\n".getBytes(WIN_ANSI));
        for(int i=0;i<objetos.size();i++) {
            offsets.add(salida.size());
            salida.writeBytes(((i+1)+" 0 obj\n"+objetos.get(i)+"\nendobj\n").getBytes(WIN_ANSI));
        }
        int xref=salida.size();
        var pie=new StringBuilder("xref\n0 "+(objetos.size()+1)+"\n0000000000 65535 f \n");
        for(var offset:offsets) pie.append(String.format(Locale.ROOT,"%010d 00000 n \n",offset));
        pie.append("trailer\n<< /Size ").append(objetos.size()+1).append(" /Root 1 0 R >>\nstartxref\n").append(xref).append("\n%%EOF\n");
        salida.writeBytes(pie.toString().getBytes(WIN_ANSI));
        return salida.toByteArray();
    }
}