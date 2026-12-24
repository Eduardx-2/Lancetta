/*
 * Click nbfs://nbhost/SystemFileSystem/Templates/Licenses/license-default.txt to change this license
 * Click nbfs://nbhost/SystemFileSystem/Templates/Classes/Class.java to edit this template
 */
package com.errorsResponse;

/**
 *
 * @author eduardx_2
 */
public class ResponseErrorParam extends Exception{
    
    //muestra el mensaje de error; cuando se encuentra un patron de ataque
    public static class ParamingChecking extends Exception{
        public ParamingChecking(String message){
            super(message);
        }
    }
    
    //Longitud error, cuando hay un error en el paramtro: q= vacio
    public static class LongitudeErroring extends Exception{
        private int codeError;

        public void setCodeError(int codeError) {
            this.codeError = codeError;
        }
        
        public LongitudeErroring(String p, int codeError){
            super(p);
            this.codeError = codeError;
        }
        
    }
}
