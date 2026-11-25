package com.constructora;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:proyectos;MODE=MySQL;DB_CLOSE_DELAY=-1",
        "spring.datasource.username=sa",
        "spring.datasource.password="
})
@AutoConfigureMockMvc
class ProyectosIntegrationTest {
    @Autowired
    private MockMvc mvc;

    @Test
    void registraYListaUnaObra() throws Exception {
        mvc.perform(post("/proyectos").param("nombre", "  Puente de Ayacucho  "))
                .andExpect(status().is3xxRedirection())
                .andExpect(redirectedUrl("/proyectos"));

        mvc.perform(get("/proyectos"))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString(">Puente de Ayacucho</td>")))
                .andExpect(content().string(containsString(">Planificado</td>")));
    }

    @Test
    void muestraUnErrorSiElNombreEstaVacio() throws Exception {
        mvc.perform(post("/proyectos").param("nombre", "   "))
                .andExpect(status().isOk())
                .andExpect(model().attributeHasFieldErrors("formulario", "nombre"))
                .andExpect(content().string(containsString("Ingresa el nombre de la obra.")));
    }
}
