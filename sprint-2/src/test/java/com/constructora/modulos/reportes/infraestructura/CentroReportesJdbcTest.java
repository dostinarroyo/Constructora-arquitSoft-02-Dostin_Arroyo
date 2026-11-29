package com.constructora.modulos.reportes.infraestructura;

import com.constructora.modulos.reportes.aplicacion.ConsultarCentroReportes;
import com.constructora.modulos.usuariosyroles.dominio.Cuenta.Rol;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.embedded.EmbeddedDatabase;
import org.springframework.jdbc.datasource.embedded.EmbeddedDatabaseBuilder;
import org.springframework.jdbc.datasource.embedded.EmbeddedDatabaseType;

import java.time.LocalDate;
import java.util.List;

import static com.constructora.modulos.reportes.dominio.CentroReportes.*;
import static org.junit.jupiter.api.Assertions.*;

class CentroReportesJdbcTest {
    private EmbeddedDatabase base;
    private JdbcTemplate jdbc;
    private ConsultarCentroReportes centro;

    @BeforeEach
    void preparar() {
        base = new EmbeddedDatabaseBuilder().setType(EmbeddedDatabaseType.H2).generateUniqueName(true)
                .addScript("schema-h2.sql").build();
        jdbc = new JdbcTemplate(base);
        centro = new ConsultarCentroReportes(new CentroReportesJdbc(jdbc, new ObjectMapper().findAndRegisterModules()));
        jdbc.update("INSERT INTO proyectos (id,nombre) VALUES (1,'Obra'),(2,'Obra')");
    }

    @AfterEach
    void cerrar() {
        if (base != null) base.shutdown();
    }

    @Test
    void consultaLasSieteCategoriasYAplicaElMismoFiltroEnLaExportacion() {
        var filtros = new Filtros(null, null, null, null, null, null);
        for (var tipo : Tipo.values()) {
            assertDoesNotThrow(() -> centro.consultar(Rol.GERENCIA, tipo, filtros, 1, 1, false).orElseThrow(), tipo.name());
        }
        var pagina = centro.consultar(Rol.GERENCIA, Tipo.PROYECTOS, filtros, 2, 1, false).orElseThrow();
        var completo = centro.consultar(Rol.GERENCIA, Tipo.PROYECTOS, filtros, 1, 1, true).orElseThrow();
        assertEquals(2, pagina.total());
        assertEquals(List.of(completo.filas().get(1)), pagina.filas());
        assertEquals(completo.indicadores(), pagina.indicadores());
        assertEquals(2, pagina.graficos().get(1).puntos().size());
        assertEquals(0, centro.consultar(Rol.GERENCIA, Tipo.PROYECTOS,
                new Filtros(1L, null, null, "FINALIZADO", null, null), 1, 1, false).orElseThrow().total());
        assertTrue(centro.consultar(Rol.ALMACEN, Tipo.FINANZAS, filtros, 1, 1, true).isEmpty());
        assertFalse(centro.autorizado(Rol.PROYECTOS, Tipo.VALORIZACIONES));
        assertTrue(centro.catalogo(Rol.ADMINISTRADOR).obras().isEmpty());
    }

    @Test
    void conservaMaterialUnidadYObraEnElConsumo() {
        jdbc.update("INSERT INTO materiales (id,nombre,unidad,stock) VALUES (1,'Cemento','kg',40),(2,'Madera','m³',10)");
        jdbc.update("""
                INSERT INTO movimientos_almacen (material_id,tipo,cantidad,proyecto_id,fecha,usuario)
                VALUES (1,'SALIDA',3,1,TIMESTAMP '2026-01-07 10:00:00','prueba'),
                       (1,'SALIDA',5,2,TIMESTAMP '2026-01-07 10:00:00','prueba'),
                       (2,'SALIDA',1,1,TIMESTAMP '2026-02-07 10:00:00','prueba')
                """);
        var enero = new Filtros(1L, LocalDate.of(2026, 1, 1), LocalDate.of(2026, 1, 31), null, null, null);
        var reporte = centro.consultar(Rol.ALMACEN, Tipo.MATERIALES, enero, 1, 8, false).orElseThrow();
        assertEquals(1, reporte.total());
        assertEquals("kg", reporte.filas().get(0).datos().get(reporte.columnas().indexOf("Unidad")));
        assertEquals("3", reporte.filas().get(0).datos().get(reporte.columnas().indexOf("Consumo neto")));
    }

    @Test
    void paginaUnCatalogoGrandeYLimitaLaExportacion() {
        jdbc.update("""
                INSERT INTO proyectos (id,nombre)
                SELECT X, CONCAT('Obra ',X) FROM SYSTEM_RANGE(3,5001)
                """);
        var sinFiltros = new Filtros(null, null, null, null, null, null);
        var reporte = centro.consultar(Rol.GERENCIA, Tipo.PROYECTOS, sinFiltros, 250, 20, false).orElseThrow();
        assertEquals(5001, reporte.total());
        assertEquals(20, reporte.filas().size());
        assertEquals(4981L, reporte.filas().get(0).id());
        assertThrows(IllegalArgumentException.class,
                () -> centro.consultar(Rol.GERENCIA, Tipo.PROYECTOS, sinFiltros, 1, 8, true));
    }

    @Test
    void atribuyeCadaUsoDeMaquinariaASuObra() {
        jdbc.update("UPDATE proyectos SET nombre='Obra actual' WHERE id=2");
        jdbc.update("INSERT INTO equipos (id,nombre,estado,proyecto_id) VALUES (1,'Excavadora','ASIGNADA',2)");
        jdbc.update("""
                INSERT INTO bitacora_equipo (equipo_id,tipo,proyecto_id,fecha,horas,costo)
                VALUES (1,'UTILIZACION',1,DATE '2026-03-01',3,90),
                       (1,'UTILIZACION',2,DATE '2026-03-03',2,60)
                """);
        var general = new Filtros(null,null,null,null,null,null);
        var primera = new Filtros(1L,null,null,null,null,null);
        var todas = centro.consultar(Rol.PROYECTOS,Tipo.MAQUINARIA,general,1,10,false).orElseThrow();
        var filtradas = centro.consultar(Rol.PROYECTOS,Tipo.MAQUINARIA,primera,1,10,false).orElseThrow();
        assertEquals(2,todas.total());
        assertEquals(todas.filas().get(0),filtradas.filas().get(0));
        assertEquals(List.of("Obra","3","90"),todas.filas().get(0).datos().subList(4,7));
        assertEquals(List.of("Obra actual","2","60"),todas.filas().get(1).datos().subList(4,7));
    }

    @Test
    void separaVersionContractualPresupuestoPagosYSaldo() {
        jdbc.update("""
                INSERT INTO presupuestos (proyecto_id,numero,importe,fecha,usuario,motivo)
                VALUES (1,1,1000,CURRENT_TIMESTAMP,'prueba','Contrato'),
                       (1,2,2000,CURRENT_TIMESTAMP,'prueba','Revisión')
                """);
        jdbc.update("INSERT INTO contrato_finanzas VALUES (1,1,'[]')");
        jdbc.update("""
                INSERT INTO expediente_finanzas (id,proyecto_id,inicio,fin,fecha,responsable,estado,detalle)
                VALUES (1,1,DATE '2026-01-01',DATE '2026-01-31',CURRENT_TIMESTAMP,'prueba','APROBADA',
                        '{"version":1,"partidas":[],"total":400,"aprobadoAnterior":0,"contractual":1000}')
                """);
        jdbc.update("""
                INSERT INTO pago_finanzas (expediente_id,fecha,importe,medio,referencia,usuario)
                VALUES (1,DATE '2026-02-10',150,'Banco','p1','prueba')
                """);
        var enero = new Filtros(1L, LocalDate.of(2026, 1, 1), LocalDate.of(2026, 1, 31), null, null, null);
        var febrero = new Filtros(1L, LocalDate.of(2026, 2, 1), LocalDate.of(2026, 2, 28), null, null, null);
        assertEquals(List.of("Obra","1000","2000","","400","","250"),
                centro.consultar(Rol.FINANZAS, Tipo.FINANZAS, enero, 1, 8, false).orElseThrow().filas().get(0).datos());
        assertEquals(List.of("Obra","1000","2000","","","150",""),
                centro.consultar(Rol.FINANZAS, Tipo.FINANZAS, febrero, 1, 8, false).orElseThrow().filas().get(0).datos());
        assertEquals("VAL-0001", centro.partidas(1).orElseThrow().codigo());
    }
}
