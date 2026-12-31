/*
 * Click nbfs://nbhost/SystemFileSystem/Templates/Licenses/license-default.txt to change this license
 * Click nbfs://nbhost/SystemFileSystem/Templates/Classes/Class.java to edit this template
 */
package com.req;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

import org.apache.hc.client5.http.HttpHostConnectException;
import org.apache.hc.client5.http.classic.methods.HttpGet;
import org.apache.hc.client5.http.config.RequestConfig;
import org.apache.hc.client5.http.impl.classic.CloseableHttpClient;
import org.apache.hc.core5.http.HttpEntity;
import org.apache.hc.core5.net.URIBuilder;
import org.apache.hc.core5.util.Timeout;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import com.errorsResponse.ResponseErrorParam;
import java.net.URISyntaxException;

/**
 *
 * @author eduardx_2
 */
@Service
public class ReqSearch {

    static final String DEFAULT_SEARCH_URI = "http://127.0.0.1:8000/api/v1/calibers/search";
    static final int MAX_BODY_BYTES = 1024 * 1024;

    private static final RequestConfig REQUEST_CONFIG = RequestConfig.custom()
            .setConnectionRequestTimeout(Timeout.ofSeconds(2))
            .setConnectTimeout(Timeout.ofSeconds(3))
            .setResponseTimeout(Timeout.ofSeconds(60))
            .setRedirectsEnabled(false)
            .build();

    private final CloseableHttpClient connect;
    private final String searchUri;

    @Autowired
    public ReqSearch(CloseableHttpClient connect) {
        this(connect, DEFAULT_SEARCH_URI);
    }

    public ReqSearch(CloseableHttpClient connect, String searchUri) {
        this.connect = connect;
        this.searchUri = searchUri;
    }

    public CaliberHttpResponse searchCaliber(String searchQuery) throws IOException, ResponseErrorParam.HandleConnectError {
        HttpGet request;
        try {
            request = new HttpGet(new URIBuilder(searchUri).addParameter("q", searchQuery).build());
        } catch (URISyntaxException ex) {
            throw new IOException("invalid search uri", ex);
        }
        request.setConfig(REQUEST_CONFIG);
        try {
            return connect.execute(request, response -> {
                HttpEntity entity = response.getEntity();
                String body = readBodyLimited(entity, request);
                return new CaliberHttpResponse(response.getCode(), body);
            });
        } catch (ResponseErrorParam.ResponseBodyTooLargeException ex) {
            throw ex;
        } catch (HttpHostConnectException ex) {
            throw new ResponseErrorParam.HandleConnectError("No se pudo conectar con el servicio de búsqueda.");
        }
    }

    private static String readBodyLimited(HttpEntity entity, HttpGet request) throws IOException {
        if (entity == null) {
            return "";
        }
        long contentLength = entity.getContentLength();
        if (contentLength > MAX_BODY_BYTES) {
            request.cancel();
            throw new ResponseErrorParam.ResponseBodyTooLargeException();
        }
        try (InputStream in = entity.getContent()) {
            byte[] buffer = in.readNBytes(MAX_BODY_BYTES + 1);
            if (buffer.length > MAX_BODY_BYTES) {
                request.cancel();
                throw new ResponseErrorParam.ResponseBodyTooLargeException();
            }
            return new String(buffer, StandardCharsets.UTF_8);
        }
    }

    
}
