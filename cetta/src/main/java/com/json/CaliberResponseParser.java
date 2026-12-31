package com.json;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectReader;
import tools.jackson.databind.json.JsonMapper;

@Component
public class CaliberResponseParser {

    private static final Logger log = LoggerFactory.getLogger(CaliberResponseParser.class);
    private static final String STATUS_OK = "ok";
    private static final String CODE_NOT_FOUND = "CALIBER_NOT_FOUND";
    private static final String CODE_VALIDATION = "VALIDATION_ERROR";

    private final ObjectReader treeReader;
    private final ObjectReader successReader;
    private final ObjectReader errorReader;

    public CaliberResponseParser(JsonMapper jsonMapper) {
        this.treeReader = jsonMapper.readerFor(JsonNode.class)
                .with(DeserializationFeature.FAIL_ON_TRAILING_TOKENS);
        this.successReader = jsonMapper.readerFor(JsonPojos.CaliberSuccessResponse.class);
        this.errorReader = jsonMapper.readerFor(JsonPojos.CaliberErrorResponse.class);
    }

    public CaliberSearchResult parseCaliberResponse(int httpStatus, String body) {
        if (httpStatus >= 200 && httpStatus < 300) {
            return parseSuccessResponse(httpStatus, body);
        }
        return parseErrorResponse(httpStatus, body);
    }

    private JsonNode readJsonTree(String body) {
        if (body == null || body.isBlank()) {
            throw new IllegalArgumentException("empty body");
        }
        JsonNode root = treeReader.readTree(body);
        if (root == null || !root.isObject()) {
            throw new IllegalArgumentException("root is not an object");
        }
        return root;
    }

    private CaliberSearchResult parseSuccessResponse(int httpStatus, String body) {
        try {
            JsonNode root = readJsonTree(body);
            JsonPojos.CaliberSuccessResponse success = successReader.treeToValue(root, JsonPojos.CaliberSuccessResponse.class);
            if (success == null|| !STATUS_OK.equals(success.status())|| !hasText(success.matchedName())|| success.data() == null|| success.data().summary() == null) {
                logRejected(httpStatus, "invalid_success");
                return CaliberSearchResult.invalidResponse();
            }
            return new CaliberSearchResult.Found(success);
        } catch (JacksonException | IllegalArgumentException | NullPointerException ex) {
            logRejected(httpStatus, "invalid_response");
            return CaliberSearchResult.invalidResponse();
        }
    }

    private CaliberSearchResult parseErrorResponse(int httpStatus, String body) {
        JsonPojos.CaliberErrorResponse error = tryReadError(body);
        if (httpStatus == 404 && error != null && CODE_NOT_FOUND.equals(error.code())) {
            String query = error.query() == null ? "" : error.query();
            return new CaliberSearchResult.NotFound(query);
        }
        if (httpStatus == 422 && error != null && CODE_VALIDATION.equals(error.code())) {
            return CaliberSearchResult.validationError();
        }
        if (error == null) {
            logRejected(httpStatus, "unreadable_error_body");
        }
        return CaliberSearchResult.forHttpStatus(httpStatus);
    }

    private JsonPojos.CaliberErrorResponse tryReadError(String body) {
        try {
            JsonNode root = readJsonTree(body);
            return errorReader.treeToValue(root, JsonPojos.CaliberErrorResponse.class);
        } catch (JacksonException | IllegalArgumentException | NullPointerException ex) {
            return null;
        }
    }

    private static boolean hasText(String value) {
        return value != null && !value.isBlank();
    }

    private static void logRejected(int httpStatus, String category) {
        log.warn("caliber response rejected: httpStatus={} category={}", httpStatus, category);
    }
}
