package com.constructora.modulos.reportes.presentacion;

import com.constructora.modulos.reportes.aplicacion.ConsultarCentroReportes;
import com.constructora.modulos.usuariosyroles.dominio.Cuenta.Rol;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.Locale;
import java.util.Map;
import static com.constructora.modulos.reportes.dominio.CentroReportes.*;
import static org.springframework.http.HttpStatus.*;

@RestController
@RequestMapping("/api/reportes/centro")
class CentroReportesController {
    private final ConsultarCentroReportes centro;

    CentroReportesController(ConsultarCentroReportes centro) { this.centro=centro; }

    @GetMapping
    Catalogo catalogo(Authentication usuario) { return centro.catalogo(rol(usuario)); }

    @GetMapping("/{tipoReporte}")
    Resultado consultar(@PathVariable String tipoReporte,@ModelAttribute Filtros filtros,
                        @RequestParam(defaultValue="1") int pagina,@RequestParam(defaultValue="8") int tamano,
                        Authentication usuario) {
        return centro.consultar(rol(usuario),tipo(tipoReporte),filtros,pagina,tamano,false)
                .orElseThrow(()->new ResponseStatusException(FORBIDDEN));
    }

    @GetMapping("/{tipoReporte}/exportaciones/{formato}")
    ResponseEntity<byte[]> exportar(@PathVariable String tipoReporte,@PathVariable String formato,
                                   @ModelAttribute Filtros filtros,@RequestParam(defaultValue="false") boolean impresion,
                                   Authentication usuario) {
        var tipo=tipo(tipoReporte);
        var reporte=centro.consultar(rol(usuario),tipo,filtros,1,8,true)
                .orElseThrow(()->new ResponseStatusException(FORBIDDEN));
        var documento=DocumentoCentroReporte.generar(formato,reporte,usuario.getName());
        String nombre="constructorasys-"+tipo.name().toLowerCase(Locale.ROOT)+"."+documento.extension();
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(documento.tipo()))
                .header("Content-Disposition",(impresion && formato.equals("pdf") ? "inline" : "attachment")+"; filename=\""+nombre+"\"")
                .body(documento.datos());
    }

    @GetMapping("/valorizaciones/{id}/partidas")
    Partidas partidas(@PathVariable long id,Authentication usuario) {
        if(!centro.autorizado(rol(usuario),Tipo.VALORIZACIONES)) throw new ResponseStatusException(FORBIDDEN);
        return centro.partidas(id).orElseThrow(()->new ResponseStatusException(NOT_FOUND));
    }

    @ExceptionHandler(IllegalArgumentException.class)
    ResponseEntity<Map<String,String>> invalido(IllegalArgumentException error) {
        return ResponseEntity.badRequest().body(Map.of("mensaje",error.getMessage()));
    }

    private Tipo tipo(String texto) {
        try{return Tipo.valueOf(texto.toUpperCase(Locale.ROOT));}
        catch(IllegalArgumentException e){throw new ResponseStatusException(NOT_FOUND);}
    }

    private Rol rol(Authentication usuario) {
        return Rol.valueOf(usuario.getAuthorities().iterator().next().getAuthority().substring(5));
    }
}
