package com.constructora.modulos.proyectos.infraestructura.persistencia;

import com.constructora.modulos.proyectos.dominio.Proyecto;
import jakarta.persistence.*;

@Entity
@Table(name = "proyectos")
public class ProyectoJpa {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = Proyecto.MAX_NOMBRE)
    private String nombre;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private Proyecto.Estado estado;

    protected ProyectoJpa() {}

    ProyectoJpa(Proyecto proyecto) {
        nombre = proyecto.nombre();
        estado = proyecto.estado();
    }

    Proyecto aDominio() {
        return new Proyecto(id, nombre, estado);
    }
}
