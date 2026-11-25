package com.constructora.modulos.proyectos.infraestructura.persistencia;

import java.util.List;
import com.constructora.modulos.proyectos.aplicacion.puerto.salida.ProyectoRepository;
import com.constructora.modulos.proyectos.dominio.Proyecto;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Repository;

@Repository
public class ProyectoRepositoryAdapter implements ProyectoRepository {
    private final ProyectosJpaRepository repositorio;

    public ProyectoRepositoryAdapter(ProyectosJpaRepository repositorio) {
        this.repositorio = repositorio;
    }

    @Override
    public void guardar(Proyecto proyecto) {
        repositorio.save(new ProyectoJpa(proyecto));
    }

    @Override
    public List<Proyecto> listar() {
        return repositorio.findAll(Sort.by(Sort.Direction.DESC, "id")).stream()
                .map(ProyectoJpa::aDominio)
                .toList();
    }
}
