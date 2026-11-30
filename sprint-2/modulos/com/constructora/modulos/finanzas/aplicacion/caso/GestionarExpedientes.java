package com.constructora.modulos.finanzas.aplicacion.caso;

import com.constructora.modulos.finanzas.aplicacion.puerto.salida.RepositorioExpedientes;
import com.constructora.modulos.finanzas.dominio.FinanzasObra;
import com.constructora.modulos.actividades.aplicacion.RepositorioActividades;
import com.constructora.modulos.proyectos.aplicacion.puerto.salida.RepositorioProyectos;
import com.constructora.modulos.materialesyalmacen.aplicacion.GestionarAlmacen;
import com.constructora.modulos.materialesyalmacen.dominio.Material;
import com.constructora.modulos.personal.aplicacion.GestionarPersonal;
import com.constructora.modulos.maquinaria.aplicacion.GestionarEquipos;
import com.constructora.modulos.maquinaria.dominio.Equipo;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Objects;
import java.util.stream.Collectors;
import static com.constructora.modulos.finanzas.dominio.ExpedienteFinanciero.*;

public record GestionarExpedientes(RepositorioExpedientes repo, GestionarFinanzasObra base,
                                  RepositorioProyectos proyectos, RepositorioActividades actividades,
                                  GestionarAlmacen almacen, GestionarPersonal personal, GestionarEquipos equipos) {
    public record Ficha(Cuenta cuenta, List<Auditoria> historial, List<Pago> pagos) {}
    public record Presupuestos(List<Contrato> versiones, List<ActividadContrato> actividades) {}
    public record ActividadContrato(long id, String nombre, String codigo, String unidad) {}
    private record Preparado(Detalle detalle, List<Long> eventos) {}

    public Presupuestos presupuestos(long obra) {
        var versiones = base.consultar(obra).orElseThrow(() -> new IllegalArgumentException("Obra inexistente.")).historial();
        return new Presupuestos(versiones.stream().map(v -> new Contrato(v,repo.partidas(obra,v.numero()))).toList(), actividades(obra));
    }

    private List<ActividadContrato> actividades(long obra) {
        return actividades.listar(obra).stream().filter(a -> a.ficha()!=null && a.ficha().partida()!=null)
                .map(a -> new ActividadContrato(a.id(),a.nombre(),a.ficha().partida(),a.ficha().unidad())).toList();
    }

    public Contrato presupuestar(long obra, List<Partida> partidas, String motivo, String actor) {
        bloquear(obra);
        if (partidas == null || partidas.isEmpty() || partidas.size() > 500 || partidas.stream().anyMatch(Objects::isNull))
            throw new IllegalArgumentException("Incluye de una a 500 partidas contractuales.");
        var opciones = actividades(obra).stream().collect(Collectors.toMap(ActividadContrato::id,a->a));
        var ids = new HashSet<Long>();
        for (var p : partidas) {
            var a = opciones.get(p.actividadId());
            if (!ids.add(p.actividadId()) || a == null || !a.codigo().equals(p.codigo()) || !a.unidad().equals(p.unidad()))
                throw new IllegalArgumentException("Cada partida debe coincidir con una actividad distinta de esta obra.");
        }
        var anterior = cantidades(repo.registros(obra),null,false);
        for (var p : partidas) {
            if (p.contractual().compareTo(anterior.getOrDefault(p.actividadId(),BigDecimal.ZERO))<0)
                throw new IllegalArgumentException("La revisión no puede reducir un metrado por debajo de lo ya reservado.");
        }
        if (!ids.containsAll(anterior.keySet()))
            throw new IllegalArgumentException("Conserva las partidas que ya tienen ejecuciones reservadas.");
        var importe = suma(partidas.stream().map(Partida::importe));
        var version = base.presupuestar(obra,importe,motivo,actor).orElseThrow();
        repo.contrato(obra,version.numero(),partidas);
        return new Contrato(version,partidas);
    }

    private void bloquear(long obra) {
        if (!proyectos.bloquearOperable(obra)) throw new IllegalArgumentException("Selecciona una obra operable.");
    }

    public List<Cuenta> listar(Long obra) {
        var importes = repo.pagos(null).stream().collect(Collectors.groupingBy(Pago::expediente,
                Collectors.reducing(BigDecimal.ZERO,Pago::importe,BigDecimal::add)));
        return repo.registros(obra).stream().map(r -> cuenta(r,importes.getOrDefault(r.id(),BigDecimal.ZERO))).toList();
    }

    public Ficha ficha(long id) {
        var registro = requerir(id);
        var pagos = repo.pagos(id);
        return new Ficha(cuenta(registro,suma(pagos.stream().map(Pago::importe))),repo.auditoria(id),pagos);
    }

    private Registro requerir(long id) {
        return repo.buscar(id).orElseThrow(() -> new java.util.NoSuchElementException("Valorización inexistente."));
    }

    private Cuenta cuenta(Registro r, BigDecimal pagos) {
        if (r.estado()!=Estado.APROBADA) return new Cuenta(r,pagos,null,null);
        var saldo = r.detalle().total().subtract(pagos);
        return new Cuenta(r,pagos,saldo,saldo.signum()==0 ? "PAGADO" : pagos.signum()==0 ? "PENDIENTE" : "PARCIAL");
    }

    public Detalle prever(long obra, LocalDate inicio, LocalDate fin, Long excepto) {
        if (excepto != null) verificarEdicion(excepto,obra);
        return preparar(obra,inicio,fin,excepto).detalle();
    }

    private Preparado preparar(long obra, LocalDate inicio, LocalDate fin, Long excepto) {
        periodo(inicio,fin);
        var version = vigente(obra);
        var contrato = repo.partidas(obra,version.numero());
        if (contrato.isEmpty()) throw new IllegalStateException("Registra un presupuesto vigente con partidas contractuales.");
        var catalogo = contrato.stream().collect(Collectors.toMap(Partida::actividadId,p->p));
        var reservados = repo.reservados(obra,excepto);
        var ejecutadas = new HashMap<Long,BigDecimal>();
        var eventos = new ArrayList<Long>();
        for (var e : actividades.ejecuciones(obra,inicio,fin)) {
            if (reservados.contains(e.id())) continue;
            var partida = catalogo.get(e.actividadId());
            if (partida==null || !partida.codigo().equals(e.partida()) || !partida.unidad().equals(e.unidad()))
                throw new IllegalStateException("Hay un avance sin partida contractual compatible: " + e.partida());
            ejecutadas.merge(e.actividadId(),e.incremento(),BigDecimal::add);
            eventos.add(e.id());
        }
        var registros = repo.registros(obra);
        var aprobados = cantidades(registros,excepto,true);
        var comprometidos = cantidades(registros,excepto,false);
        var lineas = new ArrayList<Linea>();
        for (var p : contrato) {
            var ejecutado = ejecutadas.get(p.actividadId());
            if (ejecutado==null) continue;
            if (ejecutado.signum()<0 || comprometidos.getOrDefault(p.actividadId(),BigDecimal.ZERO).add(ejecutado).compareTo(p.contractual())>0)
                throw new IllegalStateException("El metrado del período es negativo o supera el contrato: " + p.codigo());
            var anterior = aprobados.getOrDefault(p.actividadId(),BigDecimal.ZERO);
            var acumulado = anterior.add(ejecutado);
            lineas.add(new Linea(p,anterior,ejecutado,acumulado,p.contractual().subtract(acumulado),p.valorizado(ejecutado)));
        }
        if (lineas.stream().noneMatch(l -> l.ejecutado().signum()>0))
            throw new IllegalStateException("El período no tiene metrados positivos pendientes de valorizar.");
        var anterior = suma(registros.stream().filter(r->r.estado()==Estado.APROBADA).map(r->r.detalle().total()));
        return new Preparado(new Detalle(version.numero(),lineas,suma(lineas.stream().map(Linea::importe)),anterior,version.importe()),eventos);
    }

    private FinanzasObra.Presupuesto vigente(long obra) {
        var actual = base.consultar(obra).orElseThrow(() -> new IllegalArgumentException("Obra inexistente.")).vigente();
        if (actual==null) throw new IllegalStateException("La obra carece de presupuesto vigente.");
        return actual;
    }

    private HashMap<Long,BigDecimal> cantidades(List<Registro> registros, Long excepto, boolean soloAprobadas) {
        var totales = new HashMap<Long,BigDecimal>();
        for (var r : registros) {
            if (Objects.equals(r.id(),excepto) || r.estado()==Estado.ANULADA || soloAprobadas && r.estado()!=Estado.APROBADA) continue;
            for (var l : r.detalle().partidas()) totales.merge(l.partida().actividadId(),l.ejecutado(),BigDecimal::add);
        }
        return totales;
    }

    private Registro verificarEdicion(long id, long obra) {
        var registro = requerir(id);
        if (registro.obra()!=obra || registro.estado()!=Estado.BORRADOR && registro.estado()!=Estado.OBSERVADA)
            throw new IllegalStateException("Solo puedes editar el borrador o subsanar la valorización observada en su obra original.");
        return registro;
    }

    public Ficha guardar(Long id,long obra,LocalDate inicio,LocalDate fin,String observaciones,String actor) {
        bloquear(obra);
        var previo = id==null ? null : verificarEdicion(id,obra);
        var detalle = preparar(obra,inicio,fin,id);
        var registro = new Registro(id==null ? 0 : id,obra,null,inicio,fin,previo==null ? Instant.now() : previo.fecha(),
                previo==null ? actor : previo.responsable(),texto(observaciones,1000,false),Estado.BORRADOR,detalle.detalle());
        long guardado;
        if (id==null) guardado=repo.crear(registro);
        else {
            guardado=id;
            repo.actualizar(registro);
            repo.liberar(id);
        }
        repo.reservar(guardado,detalle.eventos());
        String accion = previo==null ? "GUARDAR" : previo.estado()==Estado.OBSERVADA ? "SUBSANAR" : "EDITAR";
        auditar(guardado,Estado.BORRADOR,accion,actor,registro.observaciones());
        return ficha(guardado);
    }

    public Ficha decidir(long id,Accion accion,String motivo,String actor) {
        if (accion==null) throw new IllegalArgumentException("Selecciona una acción.");
        bloquear(requerir(id).obra());
        var r = requerir(id);
        var estado = siguiente(r.estado(),accion);
        motivo = texto(motivo,1000,accion==Accion.OBSERVAR || accion==Accion.ANULAR);
        if (accion==Accion.APROBAR && r.detalle().version()!=vigente(r.obra()).numero())
            throw new IllegalStateException("El presupuesto cambió. Observa el expediente para que Finanzas actualice el borrador.");
        if (accion==Accion.ANULAR) {
            if (!repo.pagos(id).isEmpty()) throw new IllegalStateException("La valorización tiene pagos registrados.");
            repo.liberar(id);
        }
        var detalle = accion==Accion.APROBAR ? actualizarAcumulados(r) : r.detalle();
        repo.actualizar(new Registro(id,r.obra(),r.proyecto(),r.inicio(),r.fin(),r.fecha(),r.responsable(),r.observaciones(),estado,detalle));
        auditar(id,estado,accion.name(),actor,motivo);
        return ficha(id);
    }

    private Detalle actualizarAcumulados(Registro registro) {
        var aprobadas = repo.registros(registro.obra()).stream().filter(r -> r.estado()==Estado.APROBADA).toList();
        var cantidades = cantidades(aprobadas,null,true);
        var detalle = registro.detalle();
        var lineas = detalle.partidas().stream().map(l -> {
            var anterior = cantidades.getOrDefault(l.partida().actividadId(),BigDecimal.ZERO);
            var acumulado = anterior.add(l.ejecutado());
            return new Linea(l.partida(),anterior,l.ejecutado(),acumulado,l.partida().contractual().subtract(acumulado),l.importe());
        }).toList();
        return new Detalle(detalle.version(),lineas,detalle.total(),suma(aprobadas.stream().map(r->r.detalle().total())),detalle.contractual());
    }

    private void auditar(long id,Estado estado,String accion,String actor,String motivo) {
        repo.auditar(id,new Auditoria(estado,accion,Instant.now(),actor,motivo));
    }

    public Ficha pagar(long id,LocalDate fecha,BigDecimal importe,String medio,String referencia,String observaciones,String actor) {
        bloquear(requerir(id).obra());
        var cuenta = ficha(id).cuenta();
        importe = FinanzasObra.importe(importe,false);
        if (cuenta.saldo()==null || importe.compareTo(cuenta.saldo())>0)
            throw new IllegalStateException("El pago requiere una valorización aprobada y saldo suficiente.");
        repo.pagar(new Pago(0,id,fecha(fecha),importe,texto(medio,60,true),
                normalizarReferencia(referencia),texto(observaciones,1000,false),actor));
        auditar(id,Estado.APROBADA,"PAGO",actor,referencia);
        return ficha(id);
    }

    private String normalizarReferencia(String referencia) {
        return texto(referencia,120,true).toUpperCase(java.util.Locale.ROOT);
    }

    public List<Egreso> gastos(long obra) { return repo.gastos(obra); }

    public List<Pago> pagos(long obra) {
        var ids = repo.registros(obra).stream().map(Registro::id).collect(Collectors.toSet());
        return repo.pagos(null).stream().filter(p -> ids.contains(p.expediente())).toList();
    }

    public Egreso gastar(long obra,LocalDate fecha,Categoria categoria,String concepto,BigDecimal importe,
                         String referencia,boolean independiente,String actor) {
        if (categoria==null || !independiente) throw new IllegalArgumentException("Indica la categoría y confirma que el gasto es independiente.");
        fecha=fecha(fecha);
        referencia=normalizarReferencia(referencia);
        var gasto=base.gastar(obra,importe,concepto,actor).orElseThrow(() -> new IllegalArgumentException("Obra no operable."));
        var detalle=new Egreso(gasto.id(),fecha,categoria,gasto.concepto(),gasto.importe(),referencia,actor);
        repo.clasificar(obra,detalle);
        return detalle;
    }

    public Resumen resumen(long obra) {
        var finanzas=base.consultar(obra).orElseThrow(() -> new IllegalArgumentException("Obra inexistente."));
        var contractual=repo.importeContractual(obra).orElse(null);
        var presupuesto=finanzas.vigente()==null ? null : finanzas.vigente().importe();
        var cuentas=listar(obra);
        var aprobadas=cuentas.stream().filter(c->c.saldo()!=null).toList();
        var aprobado=suma(aprobadas.stream().map(c->c.registro().detalle().total()));
        var costoPersonal=personal.costo(obra,null,null);
        var materiales=almacen.entregas(obra);
        var costoMateriales=suma(materiales.stream().filter(m->m.detalle()!=null && m.detalle().operacion().costoUnitario()!=null)
                .map(m->m.detalle().operacion().costoUnitario().multiply(m.cantidad())
                        .multiply(BigDecimal.valueOf(m.tipo()==Material.Tipo.SALIDA ? 1 : -1))));
        var costos=List.of(new Costo("Materiales",costoMateriales.setScale(2,RoundingMode.HALF_UP),
                        materiales.stream().filter(m->m.detalle()==null || m.detalle().operacion().costoUnitario()==null).count()),
                new Costo("Personal",costoPersonal.total(),costoPersonal.pendientes()),
                new Costo("Maquinaria",suma(equipos.historial().stream().filter(e->Objects.equals(e.proyectoId(),obra)
                        && e.tipo()==Equipo.Tipo.UTILIZACION).map(Equipo.Evento::costo)),0),
                new Costo("Otros gastos",suma(finanzas.gastos().stream().map(FinanzasObra.Gasto::importe)),0));
        return new Resumen(contractual,presupuesto,aprobado,suma(aprobadas.stream().map(Cuenta::pagado)),suma(aprobadas.stream().map(Cuenta::saldo)),
                suma(costos.stream().map(Costo::total)),contractual==null || contractual.signum()==0 ? null
                : aprobado.multiply(BigDecimal.valueOf(100)).divide(contractual,2,RoundingMode.HALF_UP),costos,cuentas);
    }
}
