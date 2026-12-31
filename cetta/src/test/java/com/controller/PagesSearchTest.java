package com.controller;

import java.io.IOException;
import java.io.InputStream;
import java.net.SocketTimeoutException;
import java.nio.charset.StandardCharsets;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ContextConfiguration;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.json.JsonMapper;

import com.ParamsCheck.InputCheck;
import com.errors.DeviceError;
import com.lancetti.cetti.CettiApplication;
import com.errorsResponse.ResponseErrorParam;
import com.json.CaliberResponseParser;
import com.req.CaliberHttpResponse;
import com.req.ReqSearch;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.view;

@WebMvcTest(controllers = Pages.class)
@ContextConfiguration(classes = CettiApplication.class)
@Import({CaliberResponseParser.class, InputCheck.class, DeviceError.class})
class PagesSearchTest {

    @Autowired
    MockMvc mockMvc;

    @Autowired
    JsonMapper jsonMapper;

    @MockitoBean
    ReqSearch reqSearch;

    @Test
    void usesSpringJsonMapper() {
        org.assertj.core.api.Assertions.assertThat(jsonMapper).isNotNull();
    }

    @Test
    void htmxSuccessRendersCaliberWithoutMocksOrHtmlShell() throws Exception {
        when(reqSearch.searchCaliber("2824-2")).thenReturn(new CaliberHttpResponse(200, json("success-seiko.json")));

        mockMvc.perform(get("/buscar").param("q", "2824-2").header("HX-Request", "true"))
                .andExpect(status().isOk())
                .andExpect(view().name("fragments/resultados :: resultados"))
                .andExpect(content().string(containsString("ETA 2824-2")))
                .andExpect(content().string(containsString("1 resultado para")))
                .andExpect(content().string(containsString("Resumen")))
                .andExpect(content().string(containsString("Movimiento")))
                .andExpect(content().string(containsString("Timegrapher")))
                .andExpect(content().string(containsString("Origen y referencias")))
                .andExpect(content().string(containsString("Especificaciones")))
                .andExpect(content().string(containsString("Seiko")))
                .andExpect(content().string(containsString("Fuentes")))
                .andExpect(content().string(containsString("Alternativas")))
                .andExpect(content().string(containsString("https://ranfft.org/eta2824")))
                .andExpect(content().string(not(containsString("SRPD55K1"))))
                .andExpect(content().string(not(containsString("<html"))));
    }

    @Test
    void htmxSuccessWithoutSeikoOmitsSeikoSection() throws Exception {
        when(reqSearch.searchCaliber("2824-2")).thenReturn(new CaliberHttpResponse(200, json("success-seiko-null.json")));

        mockMvc.perform(get("/buscar").param("q", "2824-2").header("HX-Request", "true"))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("ETA 2824-2")))
                .andExpect(content().string(not(containsString("<h4>Seiko</h4>"))));
    }

    @Test
    void htmxSuccessWithoutDetailsShowsEmptyState() throws Exception {
        when(reqSearch.searchCaliber("ghost")).thenReturn(new CaliberHttpResponse(200, json("success-empty-details.json")));

        mockMvc.perform(get("/buscar").param("q", "ghost").header("HX-Request", "true"))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("Encontramos el calibre, pero no hay detalles disponibles")));
    }

    @Test
    void htmxNotFoundShowsNotFoundState() throws Exception {
        when(reqSearch.searchCaliber("zzzz")).thenReturn(new CaliberHttpResponse(404, json("not-found.json")));

        mockMvc.perform(get("/buscar").param("q", "zzzz").header("HX-Request", "true"))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("No encontramos resultados para «zzzz»")))
                .andExpect(content().string(not(containsString("No calibers match your search."))));
    }

    @Test
    void htmxValidationErrorReusesLongitudInvalida() throws Exception {
        when(reqSearch.searchCaliber("??")).thenReturn(new CaliberHttpResponse(422, json("validation-details.json")));

        mockMvc.perform(get("/buscar").param("q", "??").header("HX-Request", "true"))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("Revisá la consulta e intentá de nuevo")))
                .andExpect(content().string(not(containsString("Invalid request parameters"))))
                .andExpect(content().string(not(containsString("query.q"))));
    }

    @Test
    void htmxBadGatewayAndMalformedStayGeneric() throws Exception {
        when(reqSearch.searchCaliber("502")).thenReturn(new CaliberHttpResponse(502, json("error-502.json")));
        mockMvc.perform(get("/buscar").param("q", "502").header("HX-Request", "true"))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("No pudimos obtener los datos del calibre")))
                .andExpect(content().string(not(containsString("The upstream source is unavailable."))));

        when(reqSearch.searchCaliber("bad")).thenReturn(new CaliberHttpResponse(200, "{"));
        mockMvc.perform(get("/buscar").param("q", "bad").header("HX-Request", "true"))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("No pudimos obtener los datos del calibre")));
    }

    @Test
    void connectErrorAndTimeoutBecomeControlledFailedState() throws Exception {
        when(reqSearch.searchCaliber("down")).thenThrow(new ResponseErrorParam.HandleConnectError("secret upstream"));
        mockMvc.perform(get("/buscar").param("q", "down").header("HX-Request", "true"))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("No pudimos obtener los datos del calibre")))
                .andExpect(content().string(not(containsString("secret upstream"))));

        when(reqSearch.searchCaliber("slow")).thenThrow(new SocketTimeoutException("read timed out"));
        mockMvc.perform(get("/buscar").param("q", "slow").header("HX-Request", "true"))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("No pudimos obtener los datos del calibre")))
                .andExpect(content().string(not(containsString("read timed out"))));
    }

    @Test
    void invalidQueryDoesNotCallReqSearch() throws Exception {
        mockMvc.perform(get("/buscar").param("q", "SELECT").header("HX-Request", "true"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(get("/buscar").param("q", "x".repeat(64)).header("HX-Request", "true"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(get("/buscar").param("q", "   ").header("HX-Request", "true"))
                .andExpect(status().isBadRequest());
        verify(reqSearch, never()).searchCaliber(anyString());
    }

    @Test
    void htmlInFieldsIsEscapedAndUnsafeUrlsAreNotLinked() throws Exception {
        when(reqSearch.searchCaliber("xss")).thenReturn(new CaliberHttpResponse(200, json("success-xss.json")));

        mockMvc.perform(get("/buscar").param("q", "xss").header("HX-Request", "true"))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("&lt;img src=x onerror=alert(1)&gt;")))
                .andExpect(content().string(containsString("&lt;i&gt;Winding&lt;/i&gt;")))
                .andExpect(content().string(containsString("&lt;b&gt;Auto&lt;/b&gt;")))
                .andExpect(content().string(not(containsString("javascript:alert(1)"))))
                .andExpect(content().string(not(containsString("href=\"data:"))))
                .andExpect(content().string(containsString("href=\"https://ranfft.org/safe\"")));
    }

    @Test
    void directAccessReturnsFullDocument() throws Exception {
        when(reqSearch.searchCaliber("2824-2")).thenReturn(new CaliberHttpResponse(200, json("success-seiko.json")));

        mockMvc.perform(get("/buscar").param("q", "2824-2"))
                .andExpect(status().isOk())
                .andExpect(view().name("fragments/resultados"))
                .andExpect(content().string(containsString("<html")))
                .andExpect(content().string(containsString("ETA 2824-2")));
    }

    private static String json(String name) throws IOException {
        String path = "/json/" + name;
        try (InputStream in = PagesSearchTest.class.getResourceAsStream(path)) {
            if (in == null) {
                throw new IllegalStateException("missing fixture " + path);
            }
            return new String(in.readAllBytes(), StandardCharsets.UTF_8);
        }
    }
}
