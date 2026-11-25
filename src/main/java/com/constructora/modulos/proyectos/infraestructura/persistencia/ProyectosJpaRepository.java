package com.constructora.modulos.proyectos.infraestructura.persistencia;

import org.springframework.data.jpa.repository.JpaRepository;

interface ProyectosJpaRepository extends JpaRepository<ProyectoJpa, Long> {}
