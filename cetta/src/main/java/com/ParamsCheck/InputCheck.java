/*
 * Click nbfs://nbhost/SystemFileSystem/Templates/Licenses/license-default.txt to change this license
 * Click nbfs://nbhost/SystemFileSystem/Templates/Classes/Class.java to edit this template
 */
package com.ParamsCheck;

import com.errorsResponse.ResponseErrorParam;
import java.util.Arrays;
import java.util.Collection;
import org.ahocorasick.trie.Emit;
import org.ahocorasick.trie.Trie;

/**
 *
 * @author eduardx_2
 */
public class InputCheck {
    
    //Algoritmo Aho-Corasick
    private final Trie trie;
    //si no hay texto retorna true
    private static boolean valueParam(String p){
       return p == null || p.isBlank();
    }
    
    public InputCheck(){
        this.trie = Trie.builder()
                .addKeyword("SELECT")
                .addKeyword("DROP TABLE")
                .ignoreCase()
                .build();
    }
    
    
    
    public boolean CheckingInput(String input) throws ResponseErrorParam.LongitudeErroring, ResponseErrorParam.ParamingChecking{
        if(valueParam(input)){
           throw new ResponseErrorParam.LongitudeErroring("Campo de busqueda Vacio",400);
        } 
        var result = trie.parseText(input);
        
        System.out.println(result.isEmpty());
        if(!result.isEmpty()){
            throw new ResponseErrorParam.ParamingChecking("Campo de busqueda no valido.");
        }
       
        return true;
            
        
        
        //Systelem.out.println(Arrays.toString(parts_check));
    }
    
}
