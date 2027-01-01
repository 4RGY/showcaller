import { describe, expect, it, vi } from "vitest";
import {
  discoverMetaInstagramAccounts,
  getMetaConfig,
  isMetaConfigured,
  pollMediaContainerStatus,
  publishInstagramViaMeta,
} from "@/lib/integrations/meta";

describe("Meta Business Instagram Graph API adapter", () => {
  it("parses config from env and handles unconfigured state", () => {
    expect(isMetaConfigured({})).toBe(false);
    expect(getMetaConfig({ META_ACCESS_TOKEN: "   " })).toBeNull();

    const cfg = getMetaConfig({
      META_ACCESS_TOKEN: "  EAABsbCS123  ",
      IG_USER_ID: " 17841400000001 ",
      META_GRAPH_VERSION: " v22.0 ",
    });

    expect(cfg).toEqual({
      accessToken: "EAABsbCS123",
      igUserId: "17841400000001",
      graphVersion: "v22.0",
      baseUrl: "https://graph.facebook.com/v22.0",
    });

    const defaultCfg = getMetaConfig({ META_ACCESS_TOKEN: "EAAB_DEF" });
    expect(defaultCfg?.graphVersion).toBe("v21.0");
    expect(defaultCfg?.baseUrl).toBe("https://graph.facebook.com/v21.0");
    expect(defaultCfg?.igUserId).toBeUndefined();
    expect(isMetaConfigured({ META_ACCESS_TOKEN: "EAAB_DEF" })).toBe(true);
  });

  it("discovers linked Instagram Business accounts using Bearer header without leaking token in URL", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: [
            { id: "1001", name: "Page Tanpa IG" },
            {
              id: "1002",
              name: "Kopi Senja Official",
              instagram_business_account: {
                id: "178414999999",
                username: "kopisenja.id",
                name: "Kopi Senja",
              },
            },
          ],
        }),
        { status: 200 }
      )
    );

    const config = getMetaConfig({ META_ACCESS_TOKEN: "secret-meta-token" })!;
    const res = await discoverMetaInstagramAccounts(config, fetchMock);

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.resolvedIgUserId).toBe("178414999999");
      expect(res.accounts).toEqual([
        {
          igUserId: "178414999999",
          username: "kopisenja.id",
          name: "Kopi Senja",
          pageId: "1002",
          pageName: "Kopi Senja Official",
        },
      ]);
    }

    const [calledUrl, calledInit] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(calledUrl).not.toContain("secret-meta-token");
    expect(calledUrl).toContain("https://graph.facebook.com/v21.0/me/accounts");
    expect((calledInit.headers as Record<string, string>).Authorization).toBe(
      "Bearer secret-meta-token"
    );
  });

  it("supports explicit IG_USER_ID lookup when not present in /me/accounts and handles API error", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ data: [] }), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ id: "178414777", username: "brand.direct", name: "Brand Direct" }),
          { status: 200 }
        )
      );

    const config = getMetaConfig({
      META_ACCESS_TOKEN: "tok",
      IG_USER_ID: "178414777",
    })!;
    const res = await discoverMetaInstagramAccounts(config, fetchMock);

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.resolvedIgUserId).toBe("178414777");
      expect(res.accounts[0]?.username).toBe("brand.direct");
    }

    const errorFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ error: { message: "Invalid OAuth access token." } }),
        { status: 401 }
      )
    );
    const errRes = await discoverMetaInstagramAccounts(config, errorFetch);
    expect(errRes).toEqual({
      ok: false,
      statusCode: 401,
      error: "Invalid OAuth access token.",
    });
  });

  it("polls media container status through IN_PROGRESS, FINISHED, ERROR, and TIMEOUT", async () => {
    const config = getMetaConfig({ META_ACCESS_TOKEN: "tok" })!;
    const noSleep = vi.fn().mockResolvedValue(undefined);

    const immediateFetch = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ status_code: "FINISHED" }), { status: 200 }));
    const immediateRes = await pollMediaContainerStatus(
      { config, creationId: "c1" },
      immediateFetch,
      noSleep
    );
    expect(immediateRes).toEqual({ ok: true, statusCode: "FINISHED" });
    expect(noSleep).not.toHaveBeenCalled();

    const retryFetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ status_code: "IN_PROGRESS" }), { status: 200 })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ status_code: "FINISHED" }), { status: 200 })
      );
    const retryRes = await pollMediaContainerStatus(
      { config, creationId: "c2", maxAttempts: 3, intervalMs: 10 },
      retryFetch,
      noSleep
    );
    expect(retryRes).toEqual({ ok: true, statusCode: "FINISHED" });
    expect(noSleep).toHaveBeenCalledTimes(1);

    const errFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ status_code: "ERROR", status: "Image format unsupported" }),
        { status: 200 }
      )
    );
    const errRes = await pollMediaContainerStatus(
      { config, creationId: "c3" },
      errFetch,
      noSleep
    );
    expect(errRes).toEqual({
      ok: false,
      statusCode: "ERROR",
      error: "Image format unsupported",
    });

    const timeoutFetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ status_code: "IN_PROGRESS" }), { status: 200 })
    );
    const timeoutRes = await pollMediaContainerStatus(
      { config, creationId: "c4", maxAttempts: 2, intervalMs: 10 },
      timeoutFetch,
      noSleep
    );
    expect(timeoutRes.ok).toBe(false);
    expect(timeoutRes.statusCode).toBe("TIMEOUT");
  });

  it("publishes via Meta Graph API with polling and real permalink", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: "container_1" }), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ status_code: "IN_PROGRESS" }), { status: 200 })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ status_code: "FINISHED" }), { status: 200 })
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: "17900000123" }), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ permalink: "https://www.instagram.com/p/CRealShortcode/" }),
          { status: 200 }
        )
      );

    const config = getMetaConfig({
      META_ACCESS_TOKEN: "meta-live-token",
      IG_USER_ID: "17841400000001",
    })!;
    const noSleep = vi.fn().mockResolvedValue(undefined);

    const res = await publishInstagramViaMeta(
      {
        config,
        imageUrl: "https://showcaller.example.com/api/uploads/kopi.jpg",
        caption: "Promo Kopi Senja hari ini",
        maxPollAttempts: 3,
        pollIntervalMs: 5,
      },
      fetchMock,
      noSleep
    );

    expect(res.ok).toBe(true);
    expect(res.status).toBe("TAYANG");
    expect(res.platformPostId).toBe("17900000123");
    expect(res.platformPostUrl).toBe("https://www.instagram.com/p/CRealShortcode/");
    expect(res.errorMessage).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(5);

    const [createUrl, createInit] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(createUrl).toBe("https://graph.facebook.com/v21.0/17841400000001/media");
    expect((createInit.headers as Record<string, string>).Authorization).toBe(
      "Bearer meta-live-token"
    );
    expect(JSON.parse(createInit.body as string)).toEqual({
      image_url: "https://showcaller.example.com/api/uploads/kopi.jpg",
      caption: "Promo Kopi Senja hari ini",
    });
  });

  it("auto-discovers IG_USER_ID when omitted from config", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [
              {
                id: "page_1",
                name: "Page Brand",
                instagram_business_account: { id: "178414888", username: "brand.ig" },
              },
            ],
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: "c_auto" }), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ status_code: "FINISHED" }), { status: 200 })
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: "post_auto" }), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ permalink: "https://www.instagram.com/p/AutoLink/" }), {
          status: 200,
        })
      );

    const config = getMetaConfig({ META_ACCESS_TOKEN: "meta-tok" })!;
    const res = await publishInstagramViaMeta(
      {
        config,
        imageUrl: "https://app.example.com/img.jpg",
        caption: "Auto discovery test",
      },
      fetchMock,
      async () => {}
    );

    expect(res.ok).toBe(true);
    expect(res.platformPostId).toBe("post_auto");
    expect(res.platformPostUrl).toBe("https://www.instagram.com/p/AutoLink/");
    expect(fetchMock.mock.calls[1]?.[0]).toBe(
      "https://graph.facebook.com/v21.0/178414888/media"
    );
  });

  it("rejects non-HTTPS imageUrl immediately without calling fetch", async () => {
    const fetchMock = vi.fn();
    const config = getMetaConfig({
      META_ACCESS_TOKEN: "meta-tok",
      IG_USER_ID: "1784140001",
    })!;

    const res = await publishInstagramViaMeta(
      {
        config,
        imageUrl: "http://localhost:3000/api/uploads/test.jpg",
        caption: "Local test",
      },
      fetchMock
    );

    expect(res.ok).toBe(false);
    expect(res.status).toBe("GAGAL");
    expect(res.platformPostUrl).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("handles media_publish error, network failure, and missing permalink without fabricating URL", async () => {
    const config = getMetaConfig({
      META_ACCESS_TOKEN: "meta-tok",
      IG_USER_ID: "1784140001",
    })!;

    const publishFailFetch = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: "c1" }), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ status_code: "FINISHED" }), { status: 200 })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ error: { message: "Media publish limit reached" } }),
          { status: 400 }
        )
      );

    const failRes = await publishInstagramViaMeta(
      { config, imageUrl: "https://cdn.example.com/a.jpg", caption: "x" },
      publishFailFetch,
      async () => {}
    );
    expect(failRes.ok).toBe(false);
    expect(failRes.status).toBe("GAGAL");
    expect(failRes.errorMessage).toContain("Media publish limit reached");

    const networkErrFetch = vi.fn().mockRejectedValue(new Error("ECONNRESET"));
    const netRes = await publishInstagramViaMeta(
      { config, imageUrl: "https://cdn.example.com/a.jpg", caption: "x" },
      networkErrFetch
    );
    expect(netRes.ok).toBe(false);
    expect(netRes.status).toBe("TIDAK_PASTI");
    expect(netRes.errorMessage).toBe("ECONNRESET");

    const noPermalinkFetch = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: "c2" }), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ status_code: "FINISHED" }), { status: 200 })
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: "1799999" }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: { message: "not ready" } }), { status: 400 }));

    const noLinkRes = await publishInstagramViaMeta(
      { config, imageUrl: "https://cdn.example.com/a.jpg", caption: "x" },
      noPermalinkFetch,
      async () => {}
    );
    expect(noLinkRes.ok).toBe(true);
    expect(noLinkRes.status).toBe("TAYANG");
    expect(noLinkRes.platformPostId).toBe("1799999");
    expect(noLinkRes.platformPostUrl).toBeNull();
  });
});
