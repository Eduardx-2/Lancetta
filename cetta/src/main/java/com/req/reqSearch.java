/*
 * Click nbfs://nbhost/SystemFileSystem/Templates/Licenses/license-default.txt to change this license
 * Click nbfs://nbhost/SystemFileSystem/Templates/Classes/Class.java to edit this template
 */
package com.req;

import java.io.IOException;
import java.net.http.HttpResponse;
import lombok.RequiredArgsConstructor;
import org.apache.hc.client5.http.impl.classic.BasicHttpClientResponseHandler;
import org.apache.hc.client5.http.impl.classic.CloseableHttpClient;
import org.apache.hc.client5.http.impl.classic.HttpClients;
import org.apache.hc.client5.http.impl.io.PoolingHttpClientConnectionManager;
import org.apache.hc.core5.http.ClassicHttpRequest;
import org.apache.hc.core5.http.io.support.ClassicRequestBuilder;
import org.springframework.http.HttpHeaders;
import org.springframework.stereotype.Service;

/**
 *
 * @author eduardx_2
 */
@Service
@RequiredArgsConstructor
public class reqSearch {
    
    private static final String URI = "http://127.0.0.1:8000/api/v1/calibers/search";
    
    private static CloseableHttpClient client;
    
    public static void reqCalibreSearch(String busqueda) throws IOException{
        ClassicHttpRequest getSession = ClassicRequestBuilder.get(URI).addParameter("q",busqueda).build();
        String bodyClient = client.execute(getSession, new BasicHttpClientResponseHandler());
        System.out.println(bodyClient);
 
    }
    
}
