package com.constructora.modulos.reportes.infraestructura;

import com.constructora.modulos.reportes.aplicacion.FuenteCentroReportes;
import com.constructora.modulos.reportes.dominio.Reporte.Vista;
import com.constructora.modulos.finanzas.dominio.ExpedienteFinanciero.Detalle;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import static com.constructora.modulos.reportes.dominio.CentroReportes.*;

@Repository
class CentroReportesJdbc implements FuenteCentroReportes {
    private record Col(String clave,String titulo) {}
    private record Consulta(String sql,List<Object> parametros,List<Col> columnas,boolean fechas) {}
    private record Cobros(BigDecimal aprobado,BigDecimal pagado) {
        BigDecimal saldo() { return aprobado.subtract(pagado); }
    }
    private static final BigDecimal CERO = BigDecimal.ZERO;
    private final JdbcTemplate jdbc;
    private final ObjectMapper json;

    CentroReportesJdbc(JdbcTemplate jdbc,ObjectMapper json) { this.jdbc=jdbc; this.json=json; }

    @Override
    public List<Opcion> obras() {
        return jdbc.query("SELECT id,nombre FROM proyectos ORDER BY nombre,id",(r,i)->new Opcion(r.getLong(1),r.getString(2)));
    }

    @Override
    public Resultado consultar(Tipo tipo,Vista vista,Filtros f,int pagina,int tamano,boolean exportar) {
        String obra = f.obra()==null ? "Todas las obras" : jdbc.query("SELECT nombre FROM proyectos WHERE id=?",
                (r,i)->r.getString(1),f.obra()).stream().findFirst().orElseThrow(()->new IllegalArgumentException("Obra inexistente."));
        Consulta base = switch(tipo) {
            case PROYECTOS -> proyectos();
            case ACTIVIDADES -> actividades(f);
            case MATERIALES -> materiales(f,vista);
            case PERSONAL -> personal(f,vista);
            case MAQUINARIA -> maquinaria(f,vista);
            case FINANZAS -> finanzas(f,vista);
            case VALORIZACIONES -> valorizaciones();
        };
        var valores=new ArrayList<>(base.parametros());
        var sql=new StringBuilder("SELECT * FROM ("+base.sql()+") q WHERE 1=1");
        if (f.obra()!=null) { sql.append(" AND obra=?"); valores.add(f.obra()); }
        if (base.fechas()) {
            if (f.desde()!=null) { sql.append(" AND fin>=?"); valores.add(f.desde()); }
            if (f.hasta()!=null) { sql.append(" AND inicio<=?"); valores.add(f.hasta()); }
        }
        filtro(sql,valores,"estado",f.estado());
        filtro(sql,valores,"categoria",f.categoria());
        filtro(sql,valores,"responsable",f.responsable());
        String origen=sql.toString();
        Object[] argumentos=valores.toArray();
        long total=jdbc.queryForObject("SELECT COUNT(*) FROM ("+origen+") cuenta",Long.class,argumentos);
        if(exportar && total>tamano) throw new IllegalArgumentException("La exportación permite hasta "+tamano+" filas. Aplica más filtros.");
        var cobros = tipo==Tipo.FINANZAS && vista!=Vista.COORDINACION ? cobros(f) : Map.<Long,Cobros>of();
        valores.add(tamano);
        valores.add(exportar ? 0L : ((long)pagina-1)*tamano);
        var filas=jdbc.query(origen+" ORDER BY ref,obra LIMIT ? OFFSET ?",(r,i)->fila(r,tipo,base.columnas(),cobros),valores.toArray());
        var indicadores=new ArrayList<Indicador>();
        var graficos=new ArrayList<Grafico>();
        estadisticas(tipo,vista,origen,argumentos,total,f,cobros,indicadores,graficos);
        return new Resultado(tipo.titulo(),obra,f,base.columnas().stream().map(Col::titulo).toList(),filas,total,
                exportar ? 1 : pagina,tamano,indicadores,graficos);
    }

    private void filtro(StringBuilder sql,List<Object> args,String columna,String valor) {
        if(valor!=null){sql.append(" AND UPPER(").append(columna).append(")=?");args.add(valor.toUpperCase(Locale.ROOT));}
    }

    private String periodo(String columna,Filtros f,List<Object> args) {
        var sql=new StringBuilder();
        if(f.desde()!=null){sql.append(" AND ").append(columna).append(">=?");args.add(f.desde());}
        if(f.hasta()!=null){sql.append(" AND ").append(columna).append("<=?");args.add(f.hasta());}
        return sql.toString();
    }

    private Consulta proyectos() {
        return new Consulta("""
                SELECT p.id ref,p.id obra,p.nombre proyecto,f.ubicacion,f.responsable,f.inicio,f.fin_estimado fin,
                  CASE WHEN EXISTS(SELECT 1 FROM solicitudes_archivo_proyecto s WHERE s.proyecto_id=p.id AND s.estado='APROBADA')
                    THEN 'ARCHIVADO' ELSE v.estado END estado,
                  (SELECT COUNT(*) FROM actividades_vigentes a WHERE a.proyecto_id=p.id) actividades,v.avance fisico
                FROM proyectos p JOIN seguimiento_proyecto v ON v.id=p.id LEFT JOIN ficha_proyecto f ON f.proyecto_id=p.id
                """,List.of(),cols("ref:Código","proyecto:Proyecto","ubicacion:Ubicación","responsable:Responsable",
                "estado:Estado","actividades:Actividades","fisico:Avance físico (%)"),true);
    }

    private Consulta actividades(Filtros f) {
        var args=new ArrayList<Object>();
        args.add(LocalDate.now(ZoneId.of("America/Lima")));
        var fechas=periodo("fecha_avance",f,args);
        String sql="""
                SELECT a.id ref,p.id obra,p.nombre proyecto,a.nombre actividad,f.partida,f.unidad,f.metrado_programado programado,
                  e.ejecutado,a.avance fisico,f.responsable,f.inicio,f.fin,
                  CASE WHEN a.avance=100 THEN 'COMPLETADA' WHEN f.fin<? THEN 'ATRASADA' WHEN a.avance>0 OR f.iniciada=TRUE
                    THEN 'EN_EJECUCION' ELSE 'PENDIENTE' END estado
                FROM actividades_vigentes a JOIN proyectos p ON p.id=a.proyecto_id
                LEFT JOIN ficha_actividad f ON f.actividad_id=a.id
                LEFT JOIN (SELECT actividad_id,SUM(incremento) ejecutado FROM evento_actividad
                  WHERE incremento IS NOT NULL %s GROUP BY actividad_id) e ON e.actividad_id=a.id
                """.formatted(fechas);
        return new Consulta(sql,args,cols("proyecto:Proyecto","actividad:Actividad","partida:Partida","unidad:Unidad",
                "programado:Metrado programado","ejecutado:Metrado ejecutado","fisico:Avance físico (%)","estado:Estado",
                "responsable:Responsable"),true);
    }

    private Consulta materiales(Filtros f,Vista vista) {
        var args=new ArrayList<Object>();
        boolean financiera=vista==Vista.FINANCIERA;
        var condiciones=periodo("COALESCE(d.fecha_operacion,CAST(v.fecha AS DATE))",f,args);
        if(f.obra()!=null){condiciones+=" AND v.proyecto_id=?";args.add(f.obra());}
        if(financiera) condiciones+=" AND v.proyecto_id IS NOT NULL AND ((v.tipo='SALIDA' AND (d.motivo='ENTREGA' OR d.motivo IS NULL)) OR d.motivo='DEVOLUCION')";
        String origen="""
                SELECT m.id ref,x.proyecto_id obra,p.nombre proyecto,m.nombre material,f.categoria,m.unidad,m.stock,f.minimo,
                  CASE WHEN a.material_id IS NOT NULL THEN 'DESACTIVADO' WHEN m.stock=0 THEN 'AGOTADO'
                    WHEN f.minimo IS NOT NULL AND m.stock<=f.minimo THEN 'STOCK_BAJO'
                    WHEN f.minimo IS NOT NULL THEN 'DISPONIBLE' ELSE 'SIN_MINIMO' END estado,
                  COALESCE(x.entradas,0) entradas,COALESCE(x.salidas,0) salidas,x.consumo,x.costo
                FROM materiales m LEFT JOIN ficha_material f ON f.material_id=m.id LEFT JOIN archivo_material a ON a.material_id=m.id
                %s JOIN (SELECT v.material_id,v.proyecto_id,
                  SUM(CASE WHEN v.tipo='ENTRADA' THEN v.cantidad ELSE 0 END) entradas,
                  SUM(CASE WHEN v.tipo='SALIDA' THEN v.cantidad ELSE 0 END) salidas,
                  SUM(CASE WHEN v.proyecto_id IS NOT NULL AND v.tipo='SALIDA' AND (d.motivo IS NULL OR d.motivo='ENTREGA') THEN v.cantidad
                    WHEN d.motivo='DEVOLUCION' THEN -v.cantidad END) consumo,
                  SUM(CASE WHEN v.proyecto_id IS NOT NULL AND v.tipo='SALIDA' AND (d.motivo IS NULL OR d.motivo='ENTREGA') THEN v.cantidad*d.costo_unitario
                    WHEN d.motivo='DEVOLUCION' THEN -v.cantidad*d.costo_unitario END) costo
                  FROM movimientos_almacen v LEFT JOIN detalle_movimiento_almacen d ON d.movimiento_id=v.id WHERE 1=1 %s
                  GROUP BY v.material_id,v.proyecto_id) x ON x.material_id=m.id
                LEFT JOIN proyectos p ON p.id=x.proyecto_id
                """.formatted(financiera || f.obra()!=null?"INNER":"LEFT",condiciones);
        var columnas=financiera ? cols("proyecto:Obra","material:Material","categoria:Categoría","unidad:Unidad",
                "salidas:Entregas","entradas:Devoluciones","consumo:Consumo neto","costo:Costo registrado (S/)")
                : cols("material:Material","categoria:Categoría","unidad:Unidad","stock:Stock general","minimo:Mínimo",
                "entradas:Entradas","salidas:Salidas","estado:Estado","consumo:Consumo neto","proyecto:Obra");
        return new Consulta(origen,args,columnas,false);
    }

    private Consulta personal(Filtros f,Vista vista) {
        var args=new ArrayList<Object>();
        boolean historico=f.desde()!=null || f.hasta()!=null;
        var hoy=LocalDate.now(ZoneId.of("America/Lima"));
        LocalDate desde=historico ? f.desde() : hoy;
        LocalDate hasta=historico ? f.hasta() : hoy;
        String condiciones=desde==null ? "" : " AND (d.fin_estimado IS NULL OR d.fin_estimado>=?) AND (d.cierre IS NULL OR d.cierre>?)";
        if(desde!=null){args.add(desde);args.add(desde);}
        if(hasta!=null){condiciones+=" AND (d.inicio IS NULL OR d.inicio<=?)";args.add(hasta);}
        String fechas=periodo("fecha",f,args);
        String detalle="""
                SELECT t.id ref,a.proyecto_id obra,p.nombre proyecto,t.nombres,t.apellidos,t.cargo categoria,b.nombre actividad,
                  CASE WHEN t.activo=FALSE THEN 'INACTIVO' WHEN a.proyecto_id IS NULL THEN 'DISPONIBLE' ELSE 'ASIGNADO' END estado,
                  j.jornadas,j.horas
                FROM trabajadores t
                LEFT JOIN (
                  SELECT a.trabajador_id,a.proyecto_id,a.actividad_id,ROW_NUMBER() OVER(PARTITION BY a.trabajador_id%s ORDER BY a.id DESC) posicion
                  FROM asignaciones_personal a LEFT JOIN vigencia_personal d ON d.asignacion_id=a.id
                  WHERE (d.inicio IS NOT NULL OR a.id=(SELECT MAX(k.id) FROM asignaciones_personal k
                    LEFT JOIN vigencia_personal w ON w.asignacion_id=k.id WHERE k.trabajador_id=a.trabajador_id AND w.inicio IS NULL))
                    AND (d.inicio IS NULL OR d.cierre IS NULL OR d.cierre>d.inicio) %s
                ) a ON a.trabajador_id=t.id AND a.posicion=1 %s
                LEFT JOIN proyectos p ON p.id=a.proyecto_id LEFT JOIN actividades b ON b.id=a.actividad_id
                LEFT JOIN (SELECT trabajador_id,proyecto_id,COUNT(*) jornadas,SUM(horas) horas
                  FROM asistencia_personal WHERE estado='PRESENTE' %s GROUP BY trabajador_id,proyecto_id) j
                  ON j.trabajador_id=t.id AND j.proyecto_id=a.proyecto_id
                """.formatted(historico?",a.proyecto_id":"",condiciones,historico?"":"AND t.activo=TRUE",fechas);
        if(historico) detalle+=" WHERE a.proyecto_id IS NOT NULL";
        if(vista!=Vista.CONSOLIDADO)
            return new Consulta(detalle,args,cols("ref:Código","nombres:Nombres","apellidos:Apellidos","categoria:Cargo",
                    "proyecto:Obra","actividad:Actividad","estado:Estado","jornadas:Jornadas","horas:Horas"),false);
        return new Consulta("""
                SELECT MIN(ref) ref,obra,proyecto,categoria,estado,COUNT(DISTINCT ref) personas,SUM(jornadas) jornadas,SUM(horas) horas
                FROM (%s) d GROUP BY obra,proyecto,categoria,estado
                """.formatted(detalle),args,cols("proyecto:Obra","categoria:Cargo","estado:Estado",
                "personas:Trabajadores","jornadas:Jornadas","horas:Horas"),false);
    }

    private Consulta maquinaria(Filtros f,Vista vista) {
        var args=new ArrayList<Object>();
        String periodo=periodo("fecha",f,args);
        if(f.obra()!=null){periodo+=" AND proyecto_id=?";args.add(f.obra());}
        String detalle="""
                SELECT e.id ref,%s obra,p.nombre proyecto,e.nombre equipo,f.tipo categoria,
                  CASE WHEN EXISTS(SELECT 1 FROM bitacora_equipo a WHERE a.equipo_id=e.id AND a.tipo='BAJA') THEN 'DESACTIVADO'
                    ELSE e.estado END estado,x.horas,x.costo
                FROM equipos e LEFT JOIN ficha_equipo f ON f.equipo_id=e.id
                LEFT JOIN (SELECT equipo_id,MIN(proyecto_id) proyecto_id,SUM(horas) horas,SUM(costo) costo
                  FROM bitacora_equipo WHERE tipo='UTILIZACION' %s GROUP BY equipo_id) x ON x.equipo_id=e.id
                LEFT JOIN proyectos p ON p.id=%s
                """.formatted(f.obra()!=null?"COALESCE(x.proyecto_id,e.proyecto_id)":"e.proyecto_id",periodo,
                f.obra()!=null?"COALESCE(x.proyecto_id,e.proyecto_id)":"e.proyecto_id");
        if(vista!=Vista.CONSOLIDADO)
            return new Consulta(detalle,args,cols("ref:Código","equipo:Equipo","categoria:Tipo","estado:Estado","proyecto:Obra",
                    "horas:Horas registradas","costo:Costo de utilización (S/)"),false);
        return new Consulta("""
                SELECT MIN(ref) ref,obra,proyecto,categoria,estado,COUNT(*) equipos,SUM(horas) horas,SUM(costo) costo
                FROM (%s) d GROUP BY obra,proyecto,categoria,estado
                """.formatted(detalle),args,cols("proyecto:Obra","categoria:Tipo","estado:Estado","equipos:Equipos",
                "horas:Horas registradas","costo:Costo de utilización (S/)"),false);
    }

    private Consulta finanzas(Filtros f,Vista vista) {
        var args=new ArrayList<Object>();
        String gastos="""
                SELECT g.proyecto_id,g.importe importe FROM gastos g LEFT JOIN gasto_finanzas_detalle d ON d.gasto_id=g.id
                WHERE 1=1
                """+periodo("COALESCE(d.fecha,CAST(g.fecha AS DATE))",f,args);
        String costos=gastos;
        if(vista!=Vista.COORDINACION) {
            costos+="""
                    UNION ALL SELECT v.proyecto_id,CASE WHEN v.tipo='SALIDA' THEN 1 ELSE -1 END*v.cantidad*d.costo_unitario
                    FROM movimientos_almacen v JOIN detalle_movimiento_almacen d ON d.movimiento_id=v.id
                    WHERE ((v.tipo='SALIDA' AND d.motivo='ENTREGA') OR d.motivo='DEVOLUCION')
                    """+periodo("d.fecha_operacion",f,args);
            costos+=" UNION ALL SELECT proyecto_id,costo FROM asistencia_personal WHERE estado='PRESENTE'"+periodo("fecha",f,args);
            costos+=" UNION ALL SELECT proyecto_id,costo FROM bitacora_equipo WHERE tipo='UTILIZACION'"+periodo("fecha",f,args);
        }
        String pagos = vista==Vista.COORDINACION ? "" : """
                LEFT JOIN (SELECT e.proyecto_id,SUM(p.importe) recibido
                    FROM pago_finanzas p JOIN expediente_finanzas e ON e.id=p.expediente_id
                    WHERE e.estado='APROBADA' %s GROUP BY e.proyecto_id) y ON y.proyecto_id=p.id
                """.formatted(periodo("p.fecha",f,args));
        String sql="""
                SELECT p.id ref,p.id obra,p.nombre proyecto,COALESCE(c.importe,i.importe) contractual,
                    b.importe presupuesto,x.costo %s
                FROM proyectos p LEFT JOIN importe_contractual_proyecto i ON i.proyecto_id=p.id
                LEFT JOIN presupuestos b ON b.proyecto_id=p.id AND b.numero=(SELECT MAX(z.numero) FROM presupuestos z WHERE z.proyecto_id=p.id)
                LEFT JOIN presupuestos c ON c.proyecto_id=p.id AND c.numero=(
                    SELECT MAX(k.version_numero) FROM contrato_finanzas k WHERE k.proyecto_id=p.id)
                LEFT JOIN (SELECT proyecto_id,ROUND(SUM(importe),2) costo FROM (%s) movimientos GROUP BY proyecto_id) x ON x.proyecto_id=p.id
                %s
                """.formatted(vista==Vista.COORDINACION?"":",y.recibido",costos,pagos);
        var columnas=vista==Vista.COORDINACION ? cols("proyecto:Obra","presupuesto:Presupuesto vigente (S/)","costo:Gastos registrados (S/)")
                : cols("proyecto:Obra","contractual:Monto contractual (S/)","presupuesto:Presupuesto vigente (S/)","costo:Costo real registrado (S/)",
                "aprobado:Valorizado aprobado (S/)","recibido:Pagos recibidos (S/)","saldo:Saldo de expedientes (S/)");
        return new Consulta(sql,args,columnas,false);
    }

    private Consulta valorizaciones() {
        return new Consulta("""
                SELECT e.id ref,e.proyecto_id obra,p.nombre proyecto,e.inicio,e.fin,e.estado,e.responsable,e.detalle,
                    COALESCE((SELECT SUM(x.importe) FROM pago_finanzas x WHERE x.expediente_id=e.id),0) pagado
                FROM expediente_finanzas e JOIN proyectos p ON p.id=e.proyecto_id
                """,List.of(),cols("ref:Código","proyecto:Proyecto","inicio:Desde","fin:Hasta","anterior:Valorizado antes (S/)",
                "importe:Importe del período (S/)","acumulado:Acumulado (S/)","estado:Estado de aprobación","cobro:Estado de cobro",
                "responsable:Responsable"),true);
    }

    private List<Col> cols(String... specs) {
        return Arrays.stream(specs).map(s->s.split(":",2)).map(s->new Col(s[0],s[1])).toList();
    }

    private Fila fila(ResultSet r,Tipo tipo,List<Col> columnas,Map<Long,Cobros> cobrar) throws SQLException {
        long id = r.getLong("ref");
        var valores=new ArrayList<String>();
        Detalle detalle=tipo==Tipo.VALORIZACIONES ? detalle(r.getString("detalle")) : null;
        var c=cobrar.get(id);
        for(var columna:columnas) {
            String valor=switch(columna.clave()){
                case "ref" -> codigo(tipo,id);
                case "aprobado" -> c==null ? "" : numero(c.aprobado());
                case "saldo" -> c==null ? "" : numero(c.saldo());
                case "anterior" -> numero(detalle.aprobadoAnterior());
                case "importe" -> numero(detalle.total());
                case "acumulado" -> numero(detalle.aprobadoAnterior().add(detalle.total()));
                case "cobro" -> !"APROBADA".equals(r.getString("estado")) ? "" : r.getBigDecimal("pagado").signum()==0 && detalle.total().signum()>0
                        ? "PENDIENTE" : r.getBigDecimal("pagado").compareTo(detalle.total())>=0 ? "PAGADO" : "PARCIAL";
                default -> texto(r.getObject(columna.clave()));
            };
            valores.add(valor==null?"":valor);
        }
        return new Fila(tipo==Tipo.PROYECTOS || tipo==Tipo.VALORIZACIONES ? id : null,valores);
    }

    private String codigo(Tipo tipo,long id) {
        return switch(tipo){
            case PROYECTOS -> "OBR-%03d".formatted(id);
            case PERSONAL -> "TRA-%03d".formatted(id);
            case MAQUINARIA -> "MAQ-%03d".formatted(id);
            case VALORIZACIONES -> "VAL-%04d".formatted(id);
            default -> Long.toString(id);
        };
    }

    private String texto(Object valor) { return valor instanceof BigDecimal n ? numero(n) : valor==null ? "" : valor.toString(); }
    private String numero(BigDecimal n) { return n==null ? "" : n.stripTrailingZeros().toPlainString(); }

    private Detalle detalle(String original) {
        try{return json.readValue(original,Detalle.class);}
        catch(JsonProcessingException e){throw new IllegalStateException("Detalle financiero ilegible.",e);}
    }

    private Map<Long,Cobros> cobros(Filtros f) {
        var args=new ArrayList<Object>();
        var sql="SELECT * FROM ("+valorizaciones().sql()+") q WHERE estado='APROBADA'";
        if(f.obra()!=null){sql+=" AND obra=?";args.add(f.obra());}
        if(f.desde()!=null){sql+=" AND fin>=?";args.add(f.desde());}
        if(f.hasta()!=null){sql+=" AND inicio<=?";args.add(f.hasta());}
        var mapa=new LinkedHashMap<Long,Cobros>();
        jdbc.query(sql,r->{
            var dato=new Cobros(detalle(r.getString("detalle")).total(),r.getBigDecimal("pagado"));
            mapa.merge(r.getLong("obra"),dato,(a,b)->new Cobros(a.aprobado().add(b.aprobado()),a.pagado().add(b.pagado())));
        },args.toArray());
        return mapa;
    }

    private void estadisticas(Tipo tipo,Vista vista,String origen,Object[] args,long total,Filtros f,Map<Long,Cobros> cobros,
                              List<Indicador> indicadores,List<Grafico> graficos) {
        indicadores.add(new Indicador(tipo==Tipo.PROYECTOS?"Total de obras":"Resultados",Long.toString(total)));
        if(tipo==Tipo.MATERIALES && vista==Vista.FINANCIERA) {
            var costo=jdbc.queryForObject("SELECT ROUND(SUM(costo),2) FROM ("+origen+") z",BigDecimal.class,args);
            agregar(indicadores,"Costo de entregas netas (S/)",costo);
            if(costo!=null) graficos.add(new Grafico("Costo de entregas netas","barras",List.of(new Punto("Costo registrado",costo))));
            return;
        }
        if(tipo==Tipo.FINANZAS) {
            var campos = vista==Vista.COORDINACION ? "SUM(presupuesto),SUM(costo)"
                    : "SUM(presupuesto),SUM(costo),SUM(contractual),SUM(recibido)";
            var costos=jdbc.query("SELECT "+campos+" FROM ("+origen+") z",(r,i)->{
                var valores = new ArrayList<BigDecimal>();
                for(int columna=1;columna<=r.getMetaData().getColumnCount();columna++) valores.add(r.getBigDecimal(columna));
                return valores;
            },args).get(0);
            agregar(indicadores,"Presupuesto vigente (S/)",costos.get(0));
            agregar(indicadores,"Costo registrado (S/)",costos.get(1));
            var puntos=new ArrayList<Punto>();
            if(costos.get(0)!=null) puntos.add(new Punto("Presupuesto",costos.get(0)));
            if(costos.get(1)!=null) puntos.add(new Punto("Costo",costos.get(1)));
            graficos.add(new Grafico("Presupuesto frente a costo","barras",puntos));
            if(vista!=Vista.COORDINACION){
                agregar(indicadores,"Monto contractual (S/)",costos.get(2));
                agregar(indicadores,"Valorizado aprobado (S/)",cobros.values().stream().map(Cobros::aprobado).reduce(BigDecimal::add).orElse(null));
                agregar(indicadores,"Pagos recibidos (S/)",costos.get(3));
                agregar(indicadores,"Pendiente de cobro (S/)",cobros.values().stream().map(Cobros::saldo).reduce(BigDecimal::add).orElse(null));
                graficos.add(new Grafico("Evolución contractual aprobada","barras",montosMensuales(f)));
            }
            return;
        }
        String peso=tipo==Tipo.PERSONAL && vista==Vista.CONSOLIDADO?"SUM(personas)"
                :tipo==Tipo.MAQUINARIA && vista==Vista.CONSOLIDADO?"SUM(equipos)":"COUNT(*)";
        var estados=grupos(origen,args,"estado",peso,12);
        graficos.add(new Grafico(tipo==Tipo.PROYECTOS?"Estado de las obras":"Distribución por estado","dona",estados));
        if(tipo==Tipo.PROYECTOS) {
            for(var estado:List.of("PLANIFICADO","EN_EJECUCION","FINALIZADO")) agregar(indicadores,estado,
                    estados.stream().filter(p->p.etiqueta().equals(estado)).findFirst().map(Punto::valor).orElse(CERO));
            graficos.add(new Grafico("Avance físico por obra (%)","barras",
                    jdbc.query("SELECT obra,proyecto,fisico FROM ("+origen+") z WHERE fisico IS NOT NULL "
                            +"ORDER BY fisico DESC,proyecto,obra LIMIT 8",
                            (r,i)->new Punto(r.getString("proyecto")+" · "+codigo(Tipo.PROYECTOS,r.getLong("obra")),
                                    r.getBigDecimal("fisico")),args)));
        } else if(tipo==Tipo.ACTIVIDADES) {
            var puntos=jdbc.query("""
                    SELECT unidad,SUM(programado),SUM(ejecutado) FROM (%s) z
                    WHERE unidad IS NOT NULL AND programado IS NOT NULL AND ejecutado IS NOT NULL
                    GROUP BY unidad ORDER BY unidad LIMIT 8
                    """.formatted(origen),(r,i)->List.of(new Punto(r.getString(1)+" · Programado",r.getBigDecimal(2)),
                    new Punto(r.getString(1)+" · Ejecutado",r.getBigDecimal(3))),args).stream().flatMap(List::stream).toList();
            for(var unidad:puntos.stream().map(p->p.etiqueta().split(" · ")[0]).distinct().toList()){
                graficos.add(new Grafico("Metrado en "+unidad,"barras",puntos.stream().filter(p->p.etiqueta().startsWith(unidad+" · ")).toList()));
            }
        } else if(tipo==Tipo.VALORIZACIONES) {
            final BigDecimal[] importes={CERO,CERO};
            jdbc.query("SELECT detalle,estado FROM ("+origen+") z",r->{
                var importe=detalle(r.getString("detalle")).total();
                importes[0]=importes[0].add(importe);
                if("APROBADA".equals(r.getString("estado"))) importes[1]=importes[1].add(importe);
            },args);
            agregar(indicadores,"Importe de los resultados (S/)",importes[0]);
            agregar(indicadores,"Importe aprobado (S/)",importes[1]);
        } else {
            if(tipo==Tipo.PERSONAL){
                graficos.add(new Grafico("Trabajadores por obra","barras",grupos(origen,args,"proyecto",peso,8)));
                graficos.add(new Grafico("Distribución por cargo","barras",grupos(origen,args,"categoria",peso,8)));
            }
            for(var estado:estados.stream().limit(3).toList()) agregar(indicadores,estado.etiqueta(),estado.valor());
        }
    }

    private void agregar(List<Indicador> lista,String etiqueta,BigDecimal n){lista.add(new Indicador(etiqueta,numero(n)));}

    private List<Punto> grupos(String origen,Object[] args,String dimension,String agregado,int maximo){
        return jdbc.query("SELECT "+dimension+","+agregado+" AS cantidad FROM ("+origen+") z WHERE "+dimension+
                " IS NOT NULL GROUP BY "+dimension+" ORDER BY cantidad DESC,"+dimension+" LIMIT "+maximo,
                (r,i)->new Punto(r.getString(1),r.getBigDecimal(2)),args);
    }

    private List<Punto> montosMensuales(Filtros f) {
        var args=new ArrayList<Object>();
        var sql="SELECT * FROM ("+valorizaciones().sql()+") q WHERE estado='APROBADA'";
        if(f.obra()!=null){sql+=" AND obra=?";args.add(f.obra());}
        if(f.desde()!=null){sql+=" AND fin>=?";args.add(f.desde());}
        if(f.hasta()!=null){sql+=" AND inicio<=?";args.add(f.hasta());}
        var meses=new java.util.TreeMap<String,BigDecimal>();
        jdbc.query(sql,r->{
            meses.merge(r.getObject("fin",LocalDate.class).toString().substring(0,7),
                    detalle(r.getString("detalle")).total(),BigDecimal::add);
        },args.toArray());
        return meses.entrySet().stream().map(e->new Punto(e.getKey(),e.getValue())).toList();
    }

    @Override
    public Optional<Partidas> partidas(long id) {
        return jdbc.query(valorizaciones().sql()+" WHERE e.id=?",(r,i)->{
            var d=detalle(r.getString("detalle"));
            return new Partidas(codigo(Tipo.VALORIZACIONES,id),r.getString("proyecto"),r.getObject("inicio",LocalDate.class),
                    r.getObject("fin",LocalDate.class),List.of("Código","Descripción","Unidad","Contractual","Ejecutado",
                    "Acumulado","Precio unitario","Importe","Saldo"),d.partidas().stream().map(l->List.of(l.partida().codigo(),
                    l.partida().descripcion(),l.partida().unidad(),numero(l.partida().contractual()),numero(l.ejecutado()),
                    numero(l.acumulado()),numero(l.partida().precio()),numero(l.importe()),numero(l.saldo()))).toList());
        },id).stream().findFirst();
    }
}
