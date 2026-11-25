package com.constructora.modulos.proyectos.presentacion;

import com.constructora.modulos.proyectos.aplicacion.caso.GestionProyectos;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.validation.BindingResult;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

@Controller
public class ProyectosController {
    private final GestionProyectos gestion;

    public ProyectosController(GestionProyectos gestion) {
        this.gestion = gestion;
    }

    @GetMapping("/")
    public String inicio() {
        return "redirect:/proyectos";
    }

    @GetMapping("/proyectos")
    public String listar(@ModelAttribute("formulario") ProyectoFormulario formulario, Model model) {
        model.addAttribute("proyectos", gestion.listar());
        return "proyectos";
    }

    @PostMapping("/proyectos")
    public String registrar(@Valid @ModelAttribute("formulario") ProyectoFormulario formulario,
                            BindingResult errores, Model model, RedirectAttributes redirect) {
        if (errores.hasErrors()) {
            return listar(formulario, model);
        }

        gestion.registrar(formulario.nombre());
        redirect.addFlashAttribute("mensaje", "Proyecto registrado correctamente.");
        return "redirect:/proyectos";
    }

    public record ProyectoFormulario(
            @NotBlank(message = "Ingresa el nombre de la obra.")
            @Size(max = 150, message = "El nombre debe tener como máximo 150 caracteres.")
            String nombre) {}
}
