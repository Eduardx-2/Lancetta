package com.json;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.json.JsonTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ContextConfiguration;
import tools.jackson.databind.json.JsonMapper;

import com.lancetti.cetti.CettiApplication;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.InstanceOfAssertFactories.type;

@JsonTest
@ContextConfiguration(classes = CettiApplication.class)
@Import(CaliberResponseParser.class)
class CaliberResponseParserTest {

    @Autowired
    JsonMapper jsonMapper;

    @Autowired
    CaliberResponseParser parser;

    @Test
    void springProvidesJsonMapperBean() {
        assertThat(jsonMapper).isNotNull();
    }

    @Test
    void successWithSeikoMapsSnakeCaseAndAllFields() {
        CaliberSearchResult result = parser.parseCaliberResponse(200, json("success-seiko.json"));
        assertThat(result).asInstanceOf(type(CaliberSearchResult.Found.class)).satisfies(found -> {
            JsonPojos.CaliberSuccessResponse caliber = found.caliber();
            assertThat(caliber.status()).isEqualTo("ok");
            assertThat(caliber.query()).isEqualTo("2824-2");
            assertThat(caliber.matchedName()).isEqualTo("ETA 2824-2");
            assertThat(caliber.sources()).extracting(JsonPojos.CaliberLink::name).containsExactly("ranfft", "mizeni");
            assertThat(caliber.sources().get(0).safeUrl()).isEqualTo("https://ranfft.org/eta2824");
            assertThat(caliber.sources().get(1).safeUrl()).isEqualTo("http://mizeni.com/eta2824");
            JsonPojos.CaliberSummary summary = caliber.data().summary();
            assertThat(summary.dimensions()).isEqualTo("25.6 mm");
            assertThat(summary.height()).isEqualTo("4.6 mm");
            assertThat(summary.jewels()).isEqualTo("25");
            assertThat(caliber.data().movement()).containsEntry("Winding", "Automatic");
            assertThat(caliber.data().timegrapher()).containsEntry("Beat", "28800");
            assertThat(caliber.data().originAndReferences()).containsEntry("Manufacturer", "ETA");
            assertThat(caliber.data().specifications()).containsEntry("Frequency", "4 Hz");
            JsonPojos.SeikoDetails seiko = caliber.data().seikoDetails();
            assertThat(seiko).isNotNull();
            assertThat(seiko.accuracy()).isEqualTo("+/-20 s/d");
            assertThat(seiko.dayDate()).isEqualTo("Yes");
            assertThat(seiko.gmtWorldTime()).isEqualTo("No");
            assertThat(seiko.chronograph()).isEqualTo("No");
            assertThat(seiko.rate()).isEqualTo("28800");
            assertThat(seiko.notes()).isEqualTo("Mizeni notes");
            assertThat(seiko.extraAttributes()).containsEntry("Power reserve", "38h");
            assertThat(seiko.toOrderedAttributes()).containsKeys("Precisión", "Día y fecha", "GMT / hora mundial", "Cronógrafo", "Marcha", "Notas", "Power reserve");
            assertThat(caliber.alternatives()).extracting(JsonPojos.CaliberLink::name).containsExactly("ETA 2824-2A");
            assertThat(caliber.data().hasDisplayableDetails()).isTrue();
        });
    }

    @Test
    void successKeepsNullSeikoDetails() {
        CaliberSearchResult result = parser.parseCaliberResponse(200, json("success-seiko-null.json"));
        assertThat(result).asInstanceOf(type(CaliberSearchResult.Found.class))
                .extracting(found -> found.caliber().data().seikoDetails())
                .isNull();
    }

    @Test
    void successKeepsMissingSeikoDetailsNull() {
        CaliberSearchResult result = parser.parseCaliberResponse(200, json("success-seiko-absent.json"));
        assertThat(result).asInstanceOf(type(CaliberSearchResult.Found.class))
                .extracting(found -> found.caliber().data().seikoDetails())
                .isNull();
    }

    @Test
    void unknownFieldsAreIgnored() {
        CaliberSearchResult result = parser.parseCaliberResponse(200, json("success-unknown-fields.json"));
        assertThat(result).asInstanceOf(type(CaliberSearchResult.Found.class)).satisfies(found -> {
            assertThat(found.caliber().matchedName()).isEqualTo("Seiko NH35");
            assertThat(found.caliber().data().summary().jewels()).isEqualTo("24");
        });
    }

    @Test
    void nullCollectionsBecomeEmptyImmutable() {
        CaliberSearchResult result = parser.parseCaliberResponse(200, json("success-null-collections.json"));
        assertThat(result).asInstanceOf(type(CaliberSearchResult.Found.class)).satisfies(found -> {
            JsonPojos.CaliberData data = found.caliber().data();
            assertThat(found.caliber().sources()).isEmpty();
            assertThat(found.caliber().alternatives()).isEmpty();
            assertThat(data.movement()).isEmpty();
            assertThat(data.timegrapher()).isEmpty();
            assertThat(data.originAndReferences()).isEmpty();
            assertThat(data.specifications()).isEmpty();
            assertThat(found.caliber().sources()).isUnmodifiable();
            assertThat(data.movement()).isUnmodifiable();
        });
    }

    @Test
    void notFoundWithCaliberCode() {
        CaliberSearchResult result = parser.parseCaliberResponse(404, json("not-found.json"));
        assertThat(result).isEqualTo(new CaliberSearchResult.NotFound("zzzz"));
    }

    @Test
    void other404IsGenericFailure() {
        CaliberSearchResult otherCode = parser.parseCaliberResponse(404, json("not-found-other.json"));
        CaliberSearchResult fastapi = parser.parseCaliberResponse(404, json("not-found-detail.json"));
        assertThat(otherCode).isInstanceOf(CaliberSearchResult.Failed.class);
        assertThat(fastapi).isInstanceOf(CaliberSearchResult.Failed.class);
        assertThat(((CaliberSearchResult.Failed) otherCode).userMessage()).doesNotContain("No calibers");
        assertThat(((CaliberSearchResult.Failed) fastapi).code()).isNotEqualTo("CALIBER_NOT_FOUND");
    }

    @Test
    void validationErrorWithAndWithoutDetails() {
        CaliberSearchResult withDetails = parser.parseCaliberResponse(422, json("validation-details.json"));
        CaliberSearchResult withoutDetails = parser.parseCaliberResponse(422, json("validation-no-details.json"));
        assertThat(withDetails).isEqualTo(CaliberSearchResult.validationError());
        assertThat(withoutDetails).isEqualTo(CaliberSearchResult.validationError());
        assertThat(((CaliberSearchResult.Failed) withDetails).userMessage())
                .doesNotContain("String should have at least 1 character");
    }

    @Test
    void gatewayAndRateLimitStatuses() {
        assertThat(parser.parseCaliberResponse(429, json("error-429.json"))).isEqualTo(CaliberSearchResult.rateLimited());
        assertThat(parser.parseCaliberResponse(502, json("error-502.json"))).isEqualTo(CaliberSearchResult.serviceUnavailable());
        assertThat(parser.parseCaliberResponse(503, json("error-503.json"))).isEqualTo(CaliberSearchResult.serviceUnavailable());
        assertThat(parser.parseCaliberResponse(504, json("error-504.json"))).isEqualTo(CaliberSearchResult.gatewayTimeout());
    }

    @Test
    void malformedEmptyNullArrayTrailingAndWrongTypesAreInvalidOn2xx() {
        assertThat(parser.parseCaliberResponse(200, "{")).isEqualTo(CaliberSearchResult.invalidResponse());
        assertThat(parser.parseCaliberResponse(200, "")).isEqualTo(CaliberSearchResult.invalidResponse());
        assertThat(parser.parseCaliberResponse(200, null)).isEqualTo(CaliberSearchResult.invalidResponse());
        assertThat(parser.parseCaliberResponse(200, "[]")).isEqualTo(CaliberSearchResult.invalidResponse());
        assertThat(parser.parseCaliberResponse(200, json("success-seiko.json") + " true")).isEqualTo(CaliberSearchResult.invalidResponse());
        assertThat(parser.parseCaliberResponse(200, """
                {"status":"ok","query":"x","matched_name":"x","sources":"nope","data":{"summary":{}},"alternatives":[]}
                """)).isEqualTo(CaliberSearchResult.invalidResponse());
        assertThat(parser.parseCaliberResponse(200, json("success-incomplete.json"))).isEqualTo(CaliberSearchResult.invalidResponse());
        assertThat(parser.parseCaliberResponse(200, """
                {"status":"pending","query":"x","matched_name":"x","sources":[],"data":{"summary":{}},"alternatives":[]}
                """)).isEqualTo(CaliberSearchResult.invalidResponse());
    }

    @Test
    void nullCollectionElementIsInvalid() {
        assertThat(parser.parseCaliberResponse(200, """
                {"status":"ok","query":"x","matched_name":"x","sources":[null],"data":{"summary":{}},"alternatives":[]}
                """)).isEqualTo(CaliberSearchResult.invalidResponse());
        assertThat(parser.parseCaliberResponse(200, """
                {"status":"ok","query":"x","matched_name":"x","sources":[],"data":{"summary":{},"movement":{"k":null}},"alternatives":[]}
                """)).isEqualTo(CaliberSearchResult.invalidResponse());
    }

    @Test
    void non2xxHtmlOrFakeSuccessIsStillFailed() {
        CaliberSearchResult html = parser.parseCaliberResponse(502, "<html>error</html>");
        CaliberSearchResult fakeSuccess = parser.parseCaliberResponse(502, json("success-seiko.json"));
        assertThat(html).isEqualTo(CaliberSearchResult.serviceUnavailable());
        assertThat(fakeSuccess).isEqualTo(CaliberSearchResult.serviceUnavailable());
        assertThat(html).isNotInstanceOf(CaliberSearchResult.Found.class);
    }

    @Test
    void safeUrlAllowsHttpAndHttpsAndRejectsTheRest() {
        CaliberSearchResult result = parser.parseCaliberResponse(200, json("success-xss.json"));
        assertThat(result).asInstanceOf(type(CaliberSearchResult.Found.class)).satisfies(found -> {
            List<JsonPojos.CaliberLink> sources = found.caliber().sources();
            assertThat(sources.get(0).safeUrl()).isNull();
            assertThat(sources.get(1).safeUrl()).isNull();
            assertThat(sources.get(2).safeUrl()).isNull();
            assertThat(sources.get(3).safeUrl()).isNull();
            assertThat(sources.get(4).safeUrl()).isNull();
            assertThat(sources.get(5).safeUrl()).isEqualTo("https://ranfft.org/safe");
        });
    }

    @Test
    void emptyDetailsAreFoundWithoutDisplayableContent() {
        CaliberSearchResult result = parser.parseCaliberResponse(200, json("success-empty-details.json"));
        assertThat(result).asInstanceOf(type(CaliberSearchResult.Found.class))
                .extracting(found -> found.caliber().data().hasDisplayableDetails())
                .isEqualTo(false);
    }

    private static String json(String name) {
        String path = "/json/" + name;
        try (InputStream in = CaliberResponseParserTest.class.getResourceAsStream(path)) {
            if (in == null) {
                throw new IllegalStateException("missing fixture " + path);
            }
            return new String(in.readAllBytes(), StandardCharsets.UTF_8);
        } catch (IOException ex) {
            throw new IllegalStateException(ex);
        }
    }
}
