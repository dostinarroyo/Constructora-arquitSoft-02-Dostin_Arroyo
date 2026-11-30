package com.constructora;

import com.constructora.modulos.proyectos.aplicacion.caso.GestionarArchivoProyectos;

import com.constructora.modulos.actividades.aplicacion.GestionarActividades;
import com.constructora.modulos.actividades.aplicacion.RepositorioActividades;
import com.constructora.modulos.materialesyalmacen.aplicacion.GestionarAlmacen;
import com.constructora.modulos.materialesyalmacen.aplicacion.RepositorioAlmacen;
import com.constructora.modulos.maquinaria.aplicacion.GestionarEquipos;
import com.constructora.modulos.maquinaria.aplicacion.RepositorioEquipos;
import com.constructora.modulos.personal.aplicacion.GestionarPersonal;
import com.constructora.modulos.personal.aplicacion.RepositorioPersonal;
import com.constructora.modulos.reportes.aplicacion.FuenteReportes;
import com.constructora.modulos.reportes.aplicacion.FuenteCentroReportes;
import com.constructora.modulos.reportes.aplicacion.ConsultarCentroReportes;
import com.constructora.modulos.reportes.aplicacion.GenerarReportes;
import com.constructora.modulos.finanzas.aplicacion.caso.CalcularValorizacion;
import com.constructora.modulos.finanzas.aplicacion.caso.GestionarFinanzasObra;
import com.constructora.modulos.finanzas.aplicacion.puerto.salida.RepositorioFinanzasObra;
import com.constructora.modulos.finanzas.aplicacion.caso.GestionarValorizaciones;
import com.constructora.modulos.finanzas.infraestructura.persistencia.RepositorioValorizacionesConCache;
import com.constructora.modulos.finanzas.infraestructura.persistencia.RepositorioValorizacionesJdbc;
import com.constructora.modulos.proyectos.aplicacion.caso.GestionarProyectos;
import com.constructora.modulos.proyectos.aplicacion.puerto.salida.RepositorioProyectos;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.beans.factory.annotation.Value;

@SpringBootApplication
public class ConstructoraSys {

    public static void main(String[] args) {
        SpringApplication.run(ConstructoraSys.class, args);
    }

    @Bean
    CalcularValorizacion calcularValorizacion() {
        return new CalcularValorizacion();
    }

    @Bean
    GestionarValorizaciones gestionarValorizaciones(CalcularValorizacion calcular,
                                                   RepositorioValorizacionesJdbc jdbc,
                                                   GestionarProyectos proyectos,
                                                   @Value("${constructora.cache.valorizaciones:true}") boolean cache) {
        var repositorio = cache ? new RepositorioValorizacionesConCache(jdbc, 256) : jdbc;
        return new GestionarValorizaciones(calcular, repositorio, proyectos::bloquearOperable);
    }

    @Bean
    GestionarProyectos gestionarProyectos(RepositorioProyectos repositorio) {
        return new GestionarProyectos(repositorio);
    }

    @Bean
    GestionarActividades gestionarActividades(RepositorioActividades actividades, RepositorioProyectos proyectos) {
        return new GestionarActividades(actividades, proyectos::existe, proyectos::bloquearOperable);
    }

    @Bean
    GestionarAlmacen gestionarAlmacen(RepositorioAlmacen almacen, RepositorioProyectos proyectos, RepositorioActividades actividades) {
        return new GestionarAlmacen(almacen, proyectos::bloquearOperable,
                (obra, actividad) -> actividades.listar(obra).stream().anyMatch(fila -> fila.id() == actividad));
    }

    @Bean
    GestionarFinanzasObra gestionarFinanzasObra(RepositorioFinanzasObra finanzas, RepositorioProyectos proyectos) {
        return new GestionarFinanzasObra(finanzas, proyectos::existe, proyectos::bloquearOperable);
    }

    @Bean
    com.constructora.modulos.finanzas.aplicacion.caso.GestionarExpedientes gestionarExpedientes(
            com.constructora.modulos.finanzas.aplicacion.puerto.salida.RepositorioExpedientes repositorio,
            GestionarFinanzasObra finanzas, RepositorioProyectos proyectos, RepositorioActividades actividades,
            GestionarAlmacen almacen, GestionarPersonal personal, GestionarEquipos equipos) {
        return new com.constructora.modulos.finanzas.aplicacion.caso.GestionarExpedientes(
                repositorio,finanzas,proyectos,actividades,almacen,personal,equipos);
    }

    @Bean
    GestionarEquipos gestionarEquipos(RepositorioEquipos equipos, RepositorioProyectos proyectos) {
        return new GestionarEquipos(equipos, proyectos::bloquearOperable);
    }

    @Bean
    GestionarPersonal gestionarPersonal(RepositorioPersonal personal, RepositorioProyectos proyectos,
                                        RepositorioActividades actividades) {
        return new GestionarPersonal(personal, obra -> proyectos.bloquearOperable(obra)
                && proyectos.buscar(obra).filter(p -> p.estado() != com.constructora.modulos.proyectos.dominio.Proyecto.Estado.FINALIZADO).isPresent(),
                (obra, actividad) -> actividades.listar(obra).stream().anyMatch(fila -> fila.id() == actividad));
    }

    @Bean
    GestionarArchivoProyectos gestionarArchivoProyectos(GestionarArchivoProyectos.Repositorio repositorio) {
        return new GestionarArchivoProyectos(repositorio);
    }

    @Bean
    GenerarReportes generarReportes(FuenteReportes fuente) {
        return new GenerarReportes(fuente);
    }

    @Bean
    ConsultarCentroReportes consultarCentroReportes(FuenteCentroReportes fuente) {
        return new ConsultarCentroReportes(fuente);
    }
}
