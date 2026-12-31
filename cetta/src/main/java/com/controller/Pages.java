/*
 * Click nbfs://nbhost/SystemFileSystem/Templates/Licenses/license-default.txt to change this license
 * Click nbfs://nbhost/SystemFileSystem/Templates/Classes/Class.java to edit this template
 */
package com.controller;

import java.io.IOException;

import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestParam;

import com.ParamsCheck.InputCheck;
import com.errorsResponse.ResponseErrorParam;
import com.json.CaliberResponseParser;
import com.json.CaliberSearchResult;
import com.req.CaliberHttpResponse;
import com.req.ReqSearch;

/**
 *
 * @author eduardx_2
 */
@Controller
public class Pages {

    private final ReqSearch req;
    private final InputCheck inputCheck;
    private final CaliberResponseParser caliberResponseParser;

    public Pages(ReqSearch req, InputCheck inputCheck, CaliberResponseParser caliberResponseParser) {
        this.req = req;
        this.inputCheck = inputCheck;
        this.caliberResponseParser = caliberResponseParser;
    }

    @GetMapping("/index")
    public String index() {
        return "pages/index";
    }

    @GetMapping("/")
    public String indexPage() {
        return "pages/index";
    }

    @GetMapping("/buscar")
    public String buscarReloj(@RequestParam(name = "q") String paramSearch,Model model,@RequestHeader(name = "HX-Request", required = false) String htmxRequest
    ) throws ResponseErrorParam.LongitudeErroring, ResponseErrorParam.ParamingChecking {
        if (!inputCheck.CheckingInput(paramSearch)) {
            throw new ResponseErrorParam.ParamingChecking("Campo de busqueda no valido.");
        }
        CaliberSearchResult resultado;
        try {
            resultado = requestAndParseCaliber(paramSearch);
        } catch (ResponseErrorParam.ResponseBodyTooLargeException ex) {
            resultado = CaliberSearchResult.responseTooLarge();
        } catch (IOException ex) {
            resultado = CaliberSearchResult.serviceUnavailable();
        }
        model.addAttribute("resultado", resultado);
        model.addAttribute("q", paramSearch);
        if ("true".equalsIgnoreCase(htmxRequest)) {
            return "fragments/resultados :: resultados";
        }
        return "fragments/resultados";
    }

    private CaliberSearchResult requestAndParseCaliber(String searchQuery) throws IOException {
        CaliberHttpResponse httpResponse = req.searchCaliber(searchQuery);
        return caliberResponseParser.parseCaliberResponse(httpResponse.statusCode(), httpResponse.body());
    }
}
