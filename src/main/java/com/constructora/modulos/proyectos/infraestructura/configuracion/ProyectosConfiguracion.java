package com.constructora.modulos.proyectos.infraestructura.configuracion;

import com.constructora.modulos.proyectos.aplicacion.caso.GestionProyectos;
import com.constructora.modulos.proyectos.aplicacion.puerto.salida.ProyectoRepository;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class ProyectosConfiguracion {
    @Bean
    GestionProyectos gestionProyectos(ProyectoRepository repositorio) {
        return new GestionProyectos(repositorio);
    }
}
