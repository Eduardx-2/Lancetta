/*
 * Click nbfs://nbhost/SystemFileSystem/Templates/Licenses/license-default.txt to change this license
 * Click nbfs://nbhost/SystemFileSystem/Templates/Classes/Class.java to edit this template
 */
package com.json;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import java.net.URI;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 *
 * @author eduardx_2
 */
public final class JsonPojos {

    private JsonPojos() {
    }

    private static boolean hasText(String value) {
        return value != null && !value.isBlank();
    }

    private static <T> List<T> immutableList(List<T> values) {
        if (values == null) {
            return List.of();
        }
        return List.copyOf(values);
    }

    private static Map<String, String> immutableMap(Map<String, String> values) {
        if (values == null || values.isEmpty()) {
            return Map.of();
        }
        Map<String, String> copy = new LinkedHashMap<>();
        for (Map.Entry<String, String> entry : values.entrySet()) {
            if (entry.getKey() == null || entry.getValue() == null) {
                throw new IllegalArgumentException("map entries must not contain null");
            }
            copy.put(entry.getKey(), entry.getValue());
        }
        return Collections.unmodifiableMap(copy);
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record CaliberSuccessResponse(
            String status,
            String query,
            @JsonProperty("matched_name") String matchedName,
            List<CaliberLink> sources,
            CaliberData data,
            List<CaliberLink> alternatives
    ) {
        public CaliberSuccessResponse {
            sources = immutableList(sources);
            alternatives = immutableList(alternatives);
        }
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record CaliberLink(String name, String url) {
        public String safeUrl() {
            if (!hasText(url)) {
                return null;
            }
            for (int i = 0; i < url.length(); i++) {
                if (Character.isISOControl(url.charAt(i))) {
                    return null;
                }
            }
            final URI uri;
            try {
                uri = URI.create(url.trim());
            } catch (IllegalArgumentException ex) {
                return null;
            }
            if (!uri.isAbsolute() || uri.getHost() == null || uri.getHost().isBlank() || uri.getUserInfo() != null) {
                return null;
            }
            String scheme = uri.getScheme();
            if (scheme == null) {
                return null;
            }
            String normalizedScheme = scheme.toLowerCase(Locale.ROOT);
            if (!"http".equals(normalizedScheme) && !"https".equals(normalizedScheme)) {
                return null;
            }
            return url;
        }
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record CaliberData(
            CaliberSummary summary,
            Map<String, String> movement,
            Map<String, String> timegrapher,
            @JsonProperty("origin_and_references") Map<String, String> originAndReferences,
            Map<String, String> specifications,
            @JsonProperty("seiko_details") SeikoDetails seikoDetails
    ) {
        public CaliberData {
            movement = immutableMap(movement);
            timegrapher = immutableMap(timegrapher);
            originAndReferences = immutableMap(originAndReferences);
            specifications = immutableMap(specifications);
        }

        public boolean hasDisplayableDetails() {
            if (summary != null && summary.hasDisplayableFields()) {
                return true;
            }
            if (!movement.isEmpty() || !timegrapher.isEmpty() || !originAndReferences.isEmpty() || !specifications.isEmpty()) {
                return true;
            }
            return seikoDetails != null && !seikoDetails.toOrderedAttributes().isEmpty();
        }
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record CaliberSummary(String dimensions, String height, String jewels) {
        public boolean hasDisplayableFields() {
            return hasText(dimensions) || hasText(height) || hasText(jewels);
        }
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record SeikoDetails(
            String accuracy,
            @JsonProperty("day_date") String dayDate,
            @JsonProperty("gmt_world_time") String gmtWorldTime,
            String chronograph,
            String rate,
            String notes,
            @JsonProperty("extra_attributes") Map<String, String> extraAttributes
    ) {
        public SeikoDetails {
            extraAttributes = immutableMap(extraAttributes);
        }

        public Map<String, String> toOrderedAttributes() {
            Map<String, String> ordered = new LinkedHashMap<>();
            putIfPresent(ordered, "Precisión", accuracy);
            putIfPresent(ordered, "Día y fecha", dayDate);
            putIfPresent(ordered, "GMT / hora mundial", gmtWorldTime);
            putIfPresent(ordered, "Cronógrafo", chronograph);
            putIfPresent(ordered, "Marcha", rate);
            putIfPresent(ordered, "Notas", notes);
            extraAttributes.forEach(ordered::put);
            return Collections.unmodifiableMap(ordered);
        }

        private static void putIfPresent(Map<String, String> target, String label, String value) {
            if (hasText(value)) {
                target.put(label, value);
            }
        }
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record CaliberErrorResponse(
            String status,
            String code,
            String message,
            String query
    ) {
    }
}
