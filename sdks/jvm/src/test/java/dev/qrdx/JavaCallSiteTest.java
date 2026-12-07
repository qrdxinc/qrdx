package dev.qrdx;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

/** The library as a Java program calls it: builders, getters, loops and checked-free errors. */
class JavaCallSiteTest {
  private final MockApi mock = new MockApi();
  private final QrdxClient client =
      QrdxClient.builder()
          .apiKey(MockApi.TEST_KEY)
          .baseUrl(mock.getBaseUrl())
          .maxRetries(0)
          .timeout(30, TimeUnit.SECONDS)
          .header("X-Caller", "java")
          .build();

  @AfterEach
  void close() {
    client.close();
    mock.close();
    mock.assertClean();
  }

  @Test
  void codes() {
    Style style =
        Style.builder()
            .bodyPattern("rounded")
            .fgColor(
                Paint.linearGradient(
                    45, GradientStop.of("#1d4ed8", 0), GradientStop.of("#9333ea", 100)))
            .frame(new Frame("banner-bottom", "Scan me"))
            .build();
    CodeInput input =
        CodeInput.builder("https://example.com/menu").title("Menu").style(style).build();
    Code code = client.codes().create(input);
    assertTrue(code.getShortLink().startsWith("https://"));
    assertEquals(
        "{\"destinationUrl\":\"https://example.com/menu\",\"title\":\"Menu\",\"style\":{\"bodyPattern\":\"rounded\","
            + "\"fgColor\":{\"type\":\"linear\",\"stops\":[{\"color\":\"#1d4ed8\",\"offset\":0},{\"color\":\"#9333ea\",\"offset\":100}],\"angle\":45},"
            + "\"frame\":{\"style\":\"banner-bottom\",\"text\":\"Scan me\"}}}",
        mock.getCalls().get(0).getBody());

    Page<Code> page =
        client.codes().list(CodeListParams.builder().status(CodeStatus.ALL).limit(10).build());
    assertTrue(page.getTotal() >= page.getData().size());

    List<String> ids = new ArrayList<>();
    for (Code each : client.codes().iterate()) {
      ids.add(each.getId());
    }
    assertEquals(page.getData().size(), ids.size());
    assertEquals(ids.size(), client.codes().iterate().stream().count());

    Code updated =
        client
            .codes()
            .update(code.getId(), CodeUpdate.builder().title(null).archived(false).build());
    assertEquals(code.getId().isEmpty(), updated.getId().isEmpty());
    assertEquals(
        "{\"title\":null,\"archived\":false}",
        mock.getCalls().get(mock.getCalls().size() - 1).getBody());

    ScanAnalytics scans = client.codes().scans(code.getId(), ScanRange.DAYS_30);
    assertTrue(scans.getTotal() >= 0);
  }

  @Test
  void render() {
    Image image =
        client.render(
            "https://qrdx.dev",
            RenderParams.builder()
                .format(ImageFormat.PNG)
                .size(512)
                .style(Style.builder().fgColor(Paint.color("#111111")).build())
                .build());
    assertEquals("image/png", image.getContentType());
    assertTrue(image.getSize() > 0);
    assertNull(mock.getCalls().get(0).getAuthorization());

    Image svg = client.render("https://qrdx.dev");
    assertTrue(svg.text().startsWith("<svg"));

    Image barcode =
        client
            .barcodes()
            .render(
                BarcodeRenderParams.builder(BarcodeFormat.EAN13, "4006381333931").scale(3).build());
    assertEquals("image/svg+xml", barcode.getContentType());
  }

  @Test
  void errors() {
    mock.respond(404, "{\"code\":\"NOT_FOUND\",\"message\":\"No code\",\"status\":404}", Map.of());
    NotFoundException error =
        assertThrows(NotFoundException.class, () -> client.codes().get("missing"));
    assertEquals(404, error.getStatus());
    assertEquals("NOT_FOUND", error.getCode());
    assertEquals("No code", error.getErrorMessage());
    QrdxClient keyless = QrdxClient.builder().apiKey("").baseUrl(mock.getBaseUrl()).build();
    assertThrows(MissingApiKeyException.class, () -> keyless.me());
    assertThrows(IllegalArgumentException.class, () -> client.codes().get(""));
  }

  @Test
  void webhooks() {
    String secret = "whsec_java";
    String body =
        "{\"id\":\"evt_1\",\"type\":\"scan.created\",\"created_at\":\"2026-12-07T00:00:00.000Z\",\"data\":{}}";
    String header = Webhooks.sign(body, secret);
    Webhooks.verify(body.getBytes(StandardCharsets.UTF_8), header, secret);
    WebhookEvent event = Webhooks.constructEvent(body, header, secret);
    assertEquals(HookEvent.SCAN_CREATED, event.getType());
    assertThrows(
        InvalidSignatureException.class, () -> Webhooks.verify(body, header, "whsec_other"));
    assertEquals(false, Webhooks.isValid(body, null, secret));
  }

  @Test
  void hooksAndCommunity() {
    CreatedHook hook =
        client
            .hooks()
            .create("https://example.com/hook", HookEvent.SCAN_CREATED, HookEvent.CODE_CREATED);
    assertTrue(hook.getSecret().length() > 0);
    for (CommunityItem item :
        client
            .community()
            .iterate(CommunityListParams.builder().type(CommunityItemType.THEME).build())) {
      assertTrue(item.getId().length() > 0);
    }
    Conversion conversion =
        client
            .conversions()
            .create(
                ConversionParams.builder()
                    .sid("sid_1")
                    .value(new java.math.BigDecimal("19.90"))
                    .currency("EUR")
                    .build());
    assertTrue(conversion.getCodeId().length() > 0);
    assertTrue(
        mock.getCalls().get(mock.getCalls().size() - 1).getBody().contains("\"value\":\"19.90\""));
  }
}
