package com.json;

public sealed interface CaliberSearchResult {

    String viewState();

    record Found(JsonPojos.CaliberSuccessResponse caliber) implements CaliberSearchResult {
        @Override
        public String viewState() {
            return "found";
        }
    }

    record NotFound(String query) implements CaliberSearchResult {
        @Override
        public String viewState() {
            return "not_found";
        }
    }

    record Failed(String code, String userMessage) implements CaliberSearchResult {
        @Override
        public String viewState() {
            return "failed";
        }
    }

    static Failed invalidResponse() {
        return new Failed("INVALID_RESPONSE", "No pudimos obtener los datos del calibre. Probá de nuevo en unos minutos.");
    }

    static Failed validationError() {
        return new Failed("VALIDATION_ERROR", "Revisá la consulta e intentá de nuevo con un calibre, una marca o una referencia válida.");
    }

    static Failed rateLimited() {
        return new Failed("RATE_LIMITED", "Hay demasiadas búsquedas. Probá de nuevo en un momento.");
    }

    static Failed serviceUnavailable() {
        return new Failed("SERVICE_UNAVAILABLE", "No pudimos obtener los datos del calibre. Probá de nuevo en unos minutos.");
    }

    static Failed gatewayTimeout() {
        return new Failed("SOURCE_TIMEOUT", "La consulta tardó demasiado. Probá de nuevo en unos minutos.");
    }

    static Failed responseTooLarge() {
        return new Failed("RESPONSE_TOO_LARGE", "No pudimos obtener los datos del calibre. Probá de nuevo en unos minutos.");
    }

    static Failed genericError() {
        return new Failed("UPSTREAM_ERROR", "Ocurrió un error al buscar el calibre. Probá de nuevo.");
    }

    static Failed forHttpStatus(int httpStatus) {
        return switch (httpStatus) {
            case 429 -> rateLimited();
            case 502, 503 -> serviceUnavailable();
            case 504 -> gatewayTimeout();
            default -> genericError();
        };
    }
}
