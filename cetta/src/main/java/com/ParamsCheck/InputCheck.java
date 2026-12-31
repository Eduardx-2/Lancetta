/*
 * Click nbfs://nbhost/SystemFileSystem/Templates/Licenses/license-default.txt to change this license
 * Click nbfs://nbhost/SystemFileSystem/Templates/Classes/Class.java to edit this template
 */
package com.ParamsCheck;

import com.errorsResponse.ResponseErrorParam;
import org.ahocorasick.trie.Trie;
import org.springframework.stereotype.Component;

/**
 *
 * @author eduardx_2
 */
@Component
public class InputCheck {

    public static final int MAX_QUERY_LENGTH = 63;

    //Algoritmo Aho-Corasick
    private final Trie trie;
    //si no hay texto retorna true
    private static boolean valueParam(String p){
       return p == null || p.isBlank();
    }
    
    public InputCheck(){
        this.trie = Trie.builder()
                .ignoreCase()
                .onlyWholeWords()
                .addKeyword("SELECT")
                .addKeyword("DROP TABLE")
                .build();
    }
    
    
    
    public boolean CheckingInput(String input) throws ResponseErrorParam.LongitudeErroring, ResponseErrorParam.ParamingChecking{
        if(valueParam(input)){
           throw new ResponseErrorParam.LongitudeErroring("Campo de busqueda Vacio",400);
        }
        if (input.length() > MAX_QUERY_LENGTH){
            throw new ResponseErrorParam.ParamingChecking("Consulta con parametros extenso");
        }else{
            var result = trie.parseText(input);
            return result.isEmpty();
        }
            
       
        //Systelem.out.println(Arrays.toString(parts_check));
       
       
            
        
        
    }
    
}
