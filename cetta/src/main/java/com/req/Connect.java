/*
 * Click nbfs://nbhost/SystemFileSystem/Templates/Licenses/license-default.txt to change this license
 * Click nbfs://nbhost/SystemFileSystem/Templates/Classes/Class.java to edit this template
 */
package com.req;

import org.apache.hc.client5.http.impl.classic.CloseableHttpClient;
import org.apache.hc.client5.http.impl.classic.HttpClients;
import org.apache.hc.client5.http.impl.io.PoolingHttpClientConnectionManager;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 *
 * @author eduardx_2
 */
@Configuration
public class Connect {
    
    private static PoolingHttpClientConnectionManager POOLING;
  
    
    @Bean(destroyMethod = "close")
    public static PoolingHttpClientConnectionManager poolSession(){
        POOLING = new PoolingHttpClientConnectionManager();
        POOLING.setMaxTotal(15);
        POOLING.setDefaultMaxPerRoute(20);
        return POOLING;
    }
    
    @Bean(destroyMethod = "close")
    public static CloseableHttpClient connectSession(){
        return HttpClients.custom()
                .setConnectionManager(POOLING)
                .build();
    }
    
    
}
