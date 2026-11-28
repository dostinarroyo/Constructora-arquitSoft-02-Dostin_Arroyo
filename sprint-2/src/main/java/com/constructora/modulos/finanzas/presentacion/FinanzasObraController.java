package com.constructora.modulos.finanzas.presentacion;

import com.constructora.modulos.finanzas.aplicacion.caso.GestionarFinanzasObra;
import com.constructora.modulos.finanzas.dominio.FinanzasObra.Gasto;
import com.constructora.modulos.finanzas.dominio.FinanzasObra.Presupuesto;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.security.Principal;
import java.time.Instant;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/finanzas/obras/{obra}")
class FinanzasObraController {
    private final GestionarFinanzasObra finanzas;

    FinanzasObraController(GestionarFinanzasObra finanzas) {
        this.finanzas = finanzas;
    }

    record Revision(BigDecimal importe, String motivo) {}
    record Egreso(BigDecimal importe, String concepto) {}
    record VersionWeb(long numero, String importe, Instant fecha, String usuario, String motivo) {
        static VersionWeb de(Presupuesto version) {
            return new VersionWeb(version.numero(), version.importe().toPlainString(), version.fecha(),
                    version.usuario(), version.motivo());
        }
    }
    record GastoWeb(long id, String importe, Instant fecha, String usuario, String concepto) {
        static GastoWeb de(Gasto gasto) {
            return new GastoWeb(gasto.id(), gasto.importe().toPlainString(), gasto.fecha(), gasto.usuario(), gasto.concepto());
        }
    }
    record ConsultaWeb(VersionWeb vigente, List<VersionWeb> historial, List<GastoWeb> gastos) {
        static ConsultaWeb de(GestionarFinanzasObra.Consulta consulta) {
            return new ConsultaWeb(consulta.vigente() == null ? null : VersionWeb.de(consulta.vigente()),
                    consulta.historial().stream().map(VersionWeb::de).toList(),
                    consulta.gastos().stream().map(GastoWeb::de).toList());
        }
    }

    @GetMapping
    ResponseEntity<ConsultaWeb> consultar(@PathVariable long obra) {
        return ResponseEntity.of(finanzas.consultar(obra).map(ConsultaWeb::de));
    }

    @PostMapping("/presupuestos")
    @Transactional
    ResponseEntity<VersionWeb> presupuestar(@PathVariable long obra, @RequestBody Revision datos, Principal usuario) {
        return finanzas.presupuestar(obra, datos.importe(), datos.motivo(), usuario.getName())
                .map(version -> ResponseEntity.status(201).body(VersionWeb.de(version)))
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PostMapping("/gastos")
    @Transactional
    ResponseEntity<GastoWeb> gastar(@PathVariable long obra, @RequestBody Egreso datos, Principal usuario) {
        return finanzas.gastar(obra, datos.importe(), datos.concepto(), usuario.getName())
                .map(gasto -> ResponseEntity.status(201).body(GastoWeb.de(gasto)))
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @ExceptionHandler(IllegalArgumentException.class)
    ResponseEntity<Map<String, String>> entradaInvalida(IllegalArgumentException error) {
        return ResponseEntity.badRequest().body(Map.of("mensaje", error.getMessage()));
    }
}
