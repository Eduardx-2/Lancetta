/*
 * Click nbfs://nbhost/SystemFileSystem/Templates/Licenses/license-default.txt to change this license
 * Click nbfs://nbhost/SystemFileSystem/Templates/Classes/Class.java to edit this template
 */
package com.controller;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import com.ParamsCheck.InputCheck;
import com.errorsResponse.ResponseErrorParam;
/**
 *
 * @author eduardx_2
 */

@Controller
public class Pages {
    
    @GetMapping("/index")
    public String index(){
        return "pages/index";
    }
    
    @GetMapping("/")
    public String indexPage(){
        return "pages/index";
    }
    
    
    @GetMapping("/buscar")
    public String buscarReloj(@RequestParam("q") String paramSearch) throws ResponseErrorParam.LongitudeErroring, ResponseErrorParam.ParamingChecking{
        InputCheck n = new InputCheck();
        if(n.CheckingInput(paramSearch)){
            return "fragments/resultados";
        }
        return "fragments/resultados";
       
    }
}
