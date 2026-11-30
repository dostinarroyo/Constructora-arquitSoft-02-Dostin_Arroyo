package com.constructora.modulos.finanzas.presentacion;

import com.constructora.modulos.finanzas.aplicacion.caso.GestionarExpedientes;
import com.constructora.modulos.finanzas.aplicacion.puerto.salida.RepositorioExpedientes;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.security.Principal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;
import static com.constructora.modulos.finanzas.dominio.ExpedienteFinanciero.*;

@RestController
@RequestMapping("/api/finanzas/gestion")
class GestionFinancieraController {
    private final GestionarExpedientes servicio;
    private final RepositorioExpedientes repositorio;

    GestionFinancieraController(GestionarExpedientes servicio, RepositorioExpedientes repositorio) {
        this.servicio=servicio; this.repositorio=repositorio;
    }

    record Borrador(long obra, LocalDate inicio, LocalDate fin, String observaciones) {}
    record Presupuesto(List<Partida> partidas, String motivo) {}
    record Decision(Accion accion, String motivo) {}
    record Cobro(LocalDate fecha, BigDecimal importe, String medio, String referencia, String observaciones) {}
    record Gasto(LocalDate fecha, Categoria categoria, String concepto, BigDecimal importe, String referencia, boolean independiente) {}

    @GetMapping("/obras/{obra}/resumen")
    Resumen resumen(@PathVariable long obra) { return servicio.resumen(obra); }

    @GetMapping("/obras/{obra}/presupuestos")
    GestionarExpedientes.Presupuestos presupuesto(@PathVariable long obra) { return servicio.presupuestos(obra); }

    @PostMapping("/obras/{obra}/presupuestos")
    @Transactional(isolation=Isolation.READ_COMMITTED)
    Contrato presupuesto(@PathVariable long obra,@RequestBody Presupuesto p,Principal usuario) {
        return servicio.presupuestar(obra,p.partidas(),p.motivo(),usuario.getName());
    }

    @GetMapping("/obras/{obra}/gastos")
    List<Egreso> gastos(@PathVariable long obra) { return servicio.gastos(obra); }

    @GetMapping("/obras/{obra}/pagos")
    List<Pago> pagos(@PathVariable long obra) { return servicio.pagos(obra); }

    @PostMapping("/obras/{obra}/gastos")
    @Transactional(isolation=Isolation.READ_COMMITTED)
    Egreso gasto(@PathVariable long obra,@RequestBody Gasto p,Principal usuario) {
        return servicio.gastar(obra,p.fecha(),p.categoria(),p.concepto(),p.importe(),p.referencia(),p.independiente(),usuario.getName());
    }

    @GetMapping("/obras/{obra}/prevision")
    Detalle prevision(@PathVariable long obra,@RequestParam LocalDate inicio,@RequestParam LocalDate fin,
                      @RequestParam(required=false) Long excepto) {
        return servicio.prever(obra,inicio,fin,excepto);
    }

    @GetMapping("/legadas")
    List<RepositorioExpedientes.Historico> legadas() { return repositorio.historicos(); }

    @GetMapping("/valorizaciones")
    List<Cuenta> listar(@RequestParam(required=false) Long obra) { return servicio.listar(obra); }

    @GetMapping("/valorizaciones/{id}")
    GestionarExpedientes.Ficha consultar(@PathVariable long id) { return servicio.ficha(id); }

    @PostMapping("/valorizaciones")
    @Transactional(isolation=Isolation.READ_COMMITTED)
    ResponseEntity<GestionarExpedientes.Ficha> crear(@RequestBody Borrador b,Principal p) {
        return ResponseEntity.status(201).body(servicio.guardar(null,b.obra(),b.inicio(),b.fin(),b.observaciones(),p.getName()));
    }

    @PutMapping("/valorizaciones/{id}")
    @Transactional(isolation=Isolation.READ_COMMITTED)
    GestionarExpedientes.Ficha editar(@PathVariable long id,@RequestBody Borrador b,Principal p) {
        return servicio.guardar(id,b.obra(),b.inicio(),b.fin(),b.observaciones(),p.getName());
    }

    @PostMapping("/valorizaciones/{id}/enviar")
    @Transactional(isolation=Isolation.READ_COMMITTED)
    GestionarExpedientes.Ficha enviar(@PathVariable long id,Principal p) {
        return servicio.decidir(id,Accion.ENVIAR,null,p.getName());
    }

    @PostMapping("/valorizaciones/{id}/observar")
    @Transactional(isolation=Isolation.READ_COMMITTED)
    GestionarExpedientes.Ficha observar(@PathVariable long id,@RequestBody Decision d,Principal p) {
        return servicio.decidir(id,Accion.OBSERVAR,d.motivo(),p.getName());
    }

    @PostMapping("/valorizaciones/{id}/resolver")
    @Transactional(isolation=Isolation.READ_COMMITTED)
    GestionarExpedientes.Ficha resolver(@PathVariable long id,@RequestBody Decision d,Principal p) {
        if (d.accion()!=Accion.APROBAR && d.accion()!=Accion.ANULAR) throw new IllegalArgumentException("Decisión inválida.");
        return servicio.decidir(id,d.accion(),d.motivo(),p.getName());
    }

    @PostMapping("/valorizaciones/{id}/pagos")
    @Transactional(isolation=Isolation.READ_COMMITTED)
    GestionarExpedientes.Ficha pagar(@PathVariable long id,@RequestBody Cobro c,Principal p) {
        return servicio.pagar(id,c.fecha(),c.importe(),c.medio(),c.referencia(),c.observaciones(),p.getName());
    }

    @GetMapping("/valorizaciones/{id}/pdf")
    ResponseEntity<byte[]> pdf(@PathVariable long id) {
        return ResponseEntity.ok().contentType(MediaType.APPLICATION_PDF)
                .header("Content-Disposition","attachment; filename=\"VAL-"+id+".pdf\"")
                .body(DocumentoValorizacion.pdf(servicio.ficha(id)));
    }

    @ExceptionHandler(IllegalArgumentException.class)
    ResponseEntity<Map<String,String>> invalido(IllegalArgumentException e) {
        return ResponseEntity.badRequest().body(Map.of("mensaje",e.getMessage()));
    }

    @ExceptionHandler(IllegalStateException.class)
    ResponseEntity<Map<String,String>> conflicto(IllegalStateException e) {
        return ResponseEntity.status(409).body(Map.of("mensaje",e.getMessage()));
    }

    @ExceptionHandler(DuplicateKeyException.class)
    ResponseEntity<Map<String,String>> duplicado() {
        return ResponseEntity.status(409).body(Map.of("mensaje","La referencia o la ejecución ya está registrada."));
    }

    @ExceptionHandler(NoSuchElementException.class)
    ResponseEntity<Void> ausente() { return ResponseEntity.notFound().build(); }
}
