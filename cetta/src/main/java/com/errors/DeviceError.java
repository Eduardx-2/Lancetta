/*
 * Click nbfs://nbhost/SystemFileSystem/Templates/Licenses/license-default.txt to change this license
 * Click nbfs://nbhost/SystemFileSystem/Templates/Classes/Class.java to edit this template
 */
package com.errors;

import com.errorsResponse.ResponseErrorParam;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.ControllerAdvice;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.ResponseStatus;

/**
 *
 * @author eduardx_2
 */

@ControllerAdvice
public class DeviceError {
    
    @ExceptionHandler(ResponseErrorParam.ResponseBodyTooLargeException.class)
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public String errorBodyApi(ResponseErrorParam.HandleConnectError e){
        return "error/longitud-invalida";
    }
    
    @ExceptionHandler(ResponseErrorParam.HandleConnectError.class)
    @ResponseStatus(HttpStatus.INTERNAL_SERVER_ERROR)
    public String errorConnectApi(ResponseErrorParam.HandleConnectError e){
        return "error/longitud-invalida";
    }
    
    @ExceptionHandler(ResponseErrorParam.ParamingChecking.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public String campoInvalido(ResponseErrorParam.ParamingChecking e){
        return "error/longitud-invalida";
    }
    
    @ExceptionHandler(ResponseErrorParam.LongitudeErroring.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public String campoVacio(ResponseErrorParam.LongitudeErroring e){
        return "error/campo-vacio";
    }
    
}
