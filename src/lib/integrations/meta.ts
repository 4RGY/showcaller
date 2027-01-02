import type { ContentStatus } from "@/lib/types";

export interface MetaConfig {
  accessToken: string;
  igUserId?: string;
  graphVersion: string;
  baseUrl: string;
}

export interface MetaIgAccount {
  igUserId: string;
  username?: string;
  name?: string;
  pageId?: string;
  pageName?: string;
}

export type MetaDiscoveryResult =
  | {
      ok: true;
      resolvedIgUserId: string | null;
      accounts: MetaIgAccount[];
    }
  | {
      ok: false;
      error: string;
      statusCode?: number;
    };

export interface MetaPublishResult {
  ok: boolean;
  status: ContentStatus;
  platformPostId: string | null;
  platformPostUrl: string | null;
  rawResponse: Record<string, unknown>;
  errorMessage: string | null;
}

const DEFAULT_GRAPH_VERSION = "v21.0";
const DEFAULT_POLL_ATTEMPTS = 8;
const DEFAULT_POLL_INTERVAL_MS = 1500;

export function getMetaConfig(
  env: Record<string, string | undefined> = process.env
): MetaConfig | null {
  const accessToken = env.META_ACCESS_TOKEN?.trim() ?? "";
  if (!accessToken) return null;

  const igUserId = env.IG_USER_ID?.trim() || undefined;
  const graphVersion = env.META_GRAPH_VERSION?.trim() || DEFAULT_GRAPH_VERSION;
  const baseUrl = `https://graph.facebook.com/${graphVersion}`;

  return {
    accessToken,
    igUserId,
    graphVersion,
    baseUrl,
  };
}

export function isMetaConfigured(
  env: Record<string, string | undefined> = process.env
): boolean {
  return getMetaConfig(env) !== null;
}

function extractMetaErrorMessage(
  json: Record<string, unknown>,
  fallback: string
): string {
  const errObj =
    json.error && typeof json.error === "object"
      ? (json.error as Record<string, unknown>)
      : null;
  if (errObj && typeof errObj.message === "string" && errObj.message.trim()) {
    return errObj.message.trim();
  }
  if (typeof json.message === "string" && json.message.trim()) {
    return json.message.trim();
  }
  return fallback;
}

export async function discoverMetaInstagramAccounts(
  config: MetaConfig,
  fetchFn: typeof fetch = fetch
): Promise<MetaDiscoveryResult> {
  try {
    const accountsUrl = `${config.baseUrl}/me/accounts?fields=${encodeURIComponent(
      "id,name,instagram_business_account{id,username,name}"
    )}`;
    const res = await fetchFn(accountsUrl, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${config.accessToken}`,
      },
    });

    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) {
      return {
        ok: false,
        statusCode: res.status,
        error: extractMetaErrorMessage(
          json,
          `Meta Graph API mengembalikan HTTP ${res.status} saat mengambil halaman.`
        ),
      };
    }

    const rawPages = Array.isArray(json.data) ? json.data : [];
    const accounts: MetaIgAccount[] = [];

    for (const page of rawPages) {
      if (!page || typeof page !== "object") continue;
      const p = page as Record<string, unknown>;
      const ig =
        p.instagram_business_account && typeof p.instagram_business_account === "object"
          ? (p.instagram_business_account as Record<string, unknown>)
          : null;
      const igId = ig?.id !== undefined && ig?.id !== null ? String(ig.id).trim() : "";
      if (!igId) continue;

      accounts.push({
        igUserId: igId,
        username: typeof ig?.username === "string" ? ig.username : undefined,
        name: typeof ig?.name === "string" ? ig.name : undefined,
        pageId: p.id !== undefined && p.id !== null ? String(p.id) : undefined,
        pageName: typeof p.name === "string" ? p.name : undefined,
      });
    }

    if (config.igUserId) {
      const alreadyListed = accounts.some((acc) => acc.igUserId === config.igUserId);
      if (!alreadyListed) {
        const directRes = await fetchFn(
          `${config.baseUrl}/${encodeURIComponent(config.igUserId)}?fields=id,username,name`,
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${config.accessToken}`,
            },
          }
        );
        if (directRes.ok) {
          const directJson = (await directRes.json().catch(() => ({}))) as Record<
            string,
            unknown
          >;
          const directId =
            directJson.id !== undefined && directJson.id !== null
              ? String(directJson.id)
              : config.igUserId;
          accounts.unshift({
            igUserId: directId,
            username:
              typeof directJson.username === "string" ? directJson.username : undefined,
            name: typeof directJson.name === "string" ? directJson.name : undefined,
          });
        }
      }
      return {
        ok: true,
        resolvedIgUserId: config.igUserId,
        accounts,
      };
    }

    return {
      ok: true,
      resolvedIgUserId: accounts[0]?.igUserId ?? null,
      accounts,
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Network error saat menghubungi Meta Graph API.",
    };
  }
}

export async function pollMediaContainerStatus(
  params: {
    config: MetaConfig;
    creationId: string;
    maxAttempts?: number;
    intervalMs?: number;
  },
  fetchFn: typeof fetch = fetch,
  sleepFn: (ms: number) => Promise<void> = (ms) =>
    new Promise((resolve) => setTimeout(resolve, ms))
): Promise<{ ok: boolean; statusCode: string; error?: string }> {
  const maxAttempts = Math.max(1, params.maxAttempts ?? DEFAULT_POLL_ATTEMPTS);
  const intervalMs = Math.max(0, params.intervalMs ?? DEFAULT_POLL_INTERVAL_MS);

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const res = await fetchFn(
      `${params.config.baseUrl}/${encodeURIComponent(
        params.creationId
      )}?fields=status_code,status`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${params.config.accessToken}`,
        },
      }
    );

    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) {
      return {
        ok: false,
        statusCode: `HTTP_${res.status}`,
        error: extractMetaErrorMessage(
          json,
          `Gagal mengecek status container Meta (HTTP ${res.status}).`
        ),
      };
    }

    const statusCode = String(json.status_code ?? "").toUpperCase();
    if (statusCode === "FINISHED" || statusCode === "PUBLISHED") {
      return { ok: true, statusCode };
    }
    if (statusCode === "ERROR" || statusCode === "EXPIRED") {
      const detail =
        typeof json.status === "string" && json.status.trim()
          ? json.status.trim()
          : `Media container Meta berstatus ${statusCode}.`;
      return { ok: false, statusCode, error: detail };
    }

    if (attempt < maxAttempts && intervalMs > 0) {
      await sleepFn(intervalMs);
    }
  }

  return {
    ok: false,
    statusCode: "TIMEOUT",
    error: "Media container Meta belum selesai diproses (timeout polling).",
  };
}

export async function fetchInstagramPermalink(
  config: MetaConfig,
  mediaId: string,
  fetchFn: typeof fetch = fetch
): Promise<string | null> {
  try {
    const res = await fetchFn(
      `${config.baseUrl}/${encodeURIComponent(mediaId)}?fields=permalink`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${config.accessToken}`,
        },
      }
    );
    if (!res.ok) return null;
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    return typeof json.permalink === "string" && json.permalink.startsWith("https://")
      ? json.permalink
      : null;
  } catch {
    return null;
  }
}

export async function publishInstagramViaMeta(
  params: {
    config: MetaConfig;
    imageUrl: string;
    caption: string;
    maxPollAttempts?: number;
    pollIntervalMs?: number;
  },
  fetchFn: typeof fetch = fetch,
  sleepFn?: (ms: number) => Promise<void>
): Promise<MetaPublishResult> {
  if (!params.imageUrl.startsWith("https://")) {
    const errorMessage =
      "URL gambar harus berupa HTTPS publik agar bisa ditarik server Meta.";
    return {
      ok: false,
      status: "GAGAL",
      platformPostId: null,
      platformPostUrl: null,
      rawResponse: { ok: false, provider: "meta-graph-api", error: errorMessage },
      errorMessage,
    };
  }

  try {
    let igUserId = params.config.igUserId;
    if (!igUserId) {
      const discovery = await discoverMetaInstagramAccounts(params.config, fetchFn);
      if (!discovery.ok) {
        return {
          ok: false,
          status: "GAGAL",
          platformPostId: null,
          platformPostUrl: null,
          rawResponse: {
            ok: false,
            provider: "meta-graph-api",
            error: discovery.error,
          },
          errorMessage: discovery.error,
        };
      }
      if (!discovery.resolvedIgUserId) {
        const errorMessage =
          "Tidak ditemukan akun Instagram Business yang terhubung ke halaman Meta.";
        return {
          ok: false,
          status: "GAGAL",
          platformPostId: null,
          platformPostUrl: null,
          rawResponse: {
            ok: false,
            provider: "meta-graph-api",
            error: errorMessage,
          },
          errorMessage,
        };
      }
      igUserId = discovery.resolvedIgUserId;
    }

    const createRes = await fetchFn(
      `${params.config.baseUrl}/${encodeURIComponent(igUserId)}/media`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${params.config.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          image_url: params.imageUrl,
          caption: params.caption,
        }),
      }
    );

    const createJson = (await createRes.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;
    const creationId =
      createJson.id !== undefined && createJson.id !== null
        ? String(createJson.id)
        : "";

    if (!createRes.ok || !creationId) {
      const errorMessage = extractMetaErrorMessage(
        createJson,
        "Gagal membuat media container Instagram."
      );
      return {
        ok: false,
        status: "GAGAL",
        platformPostId: null,
        platformPostUrl: null,
        rawResponse: {
          ok: false,
          provider: "meta-graph-api",
          ...createJson,
        },
        errorMessage,
      };
    }

    const pollRes = await pollMediaContainerStatus(
      {
        config: params.config,
        creationId,
        maxAttempts: params.maxPollAttempts,
        intervalMs: params.pollIntervalMs,
      },
      fetchFn,
      sleepFn
    );

    if (!pollRes.ok) {
      const errorMessage = pollRes.error ?? "Media container Meta gagal diproses.";
      return {
        ok: false,
        status: "GAGAL",
        platformPostId: null,
        platformPostUrl: null,
        rawResponse: {
          ok: false,
          provider: "meta-graph-api",
          creationId,
          containerStatus: pollRes.statusCode,
          error: errorMessage,
        },
        errorMessage,
      };
    }

    const pubRes = await fetchFn(
      `${params.config.baseUrl}/${encodeURIComponent(igUserId)}/media_publish`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${params.config.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          creation_id: creationId,
        }),
      }
    );

    const pubJson = (await pubRes.json().catch(() => ({}))) as Record<string, unknown>;
    const postId =
      pubJson.id !== undefined && pubJson.id !== null ? String(pubJson.id) : "";

    if (!pubRes.ok || !postId) {
      const errorMessage = extractMetaErrorMessage(
        pubJson,
        "Gagal media_publish ke Instagram Graph API."
      );
      return {
        ok: false,
        status: "GAGAL",
        platformPostId: null,
        platformPostUrl: null,
        rawResponse: {
          ok: false,
          provider: "meta-graph-api",
          creationId,
          ...pubJson,
        },
        errorMessage,
      };
    }

    const permalink = await fetchInstagramPermalink(params.config, postId, fetchFn);

    return {
      ok: true,
      status: "TAYANG",
      platformPostId: postId,
      platformPostUrl: permalink,
      rawResponse: {
        ok: true,
        provider: "meta-graph-api",
        liveGraphApi: true,
        igUserId,
        creationId,
        postId,
        permalink,
      },
      errorMessage: null,
    };
  } catch (err) {
    const errorMessage =
      err instanceof Error ? err.message : "Network error saat menghubungi Meta API.";
    return {
      ok: false,
      status: "TIDAK_PASTI",
      platformPostId: null,
      platformPostUrl: null,
      rawResponse: {
        provider: "meta-graph-api",
        networkError: errorMessage,
      },
      errorMessage,
    };
  }
}

export interface MetaMediaInsightsResult {
  ok: boolean;
  impressions: number | null;
  reach: number | null;
  likes: number | null;
  comments: number | null;
  error?: string;
}

export async function fetchInstagramMediaInsights(
  params: { config: MetaConfig; mediaId: string },
  fetchFn: typeof fetch = fetch
): Promise<MetaMediaInsightsResult> {
  try {
    const mediaRes = await fetchFn(
      `${params.config.baseUrl}/${encodeURIComponent(params.mediaId)}?fields=like_count,comments_count`,
      {
        method: "GET",
        headers: { Authorization: `Bearer ${params.config.accessToken}` },
      }
    );
    const mediaJson = (await mediaRes.json().catch(() => ({}))) as Record<string, unknown>;
    if (!mediaRes.ok) {
      return {
        ok: false,
        impressions: null,
        reach: null,
        likes: null,
        comments: null,
        error: extractMetaErrorMessage(mediaJson, "Gagal membaca data media Instagram."),
      };
    }

    const likes = typeof mediaJson.like_count === "number" ? mediaJson.like_count : null;
    const comments =
      typeof mediaJson.comments_count === "number" ? mediaJson.comments_count : null;

    let impressions: number | null = null;
    let reach: number | null = null;

    const insightsRes = await fetchFn(
      `${params.config.baseUrl}/${encodeURIComponent(params.mediaId)}/insights?metric=impressions,reach`,
      {
        method: "GET",
        headers: { Authorization: `Bearer ${params.config.accessToken}` },
      }
    );
    if (insightsRes.ok) {
      const insightsJson = (await insightsRes.json().catch(() => ({}))) as {
        data?: Array<{ name?: string; values?: Array<{ value?: number }> }>;
      };
      for (const row of insightsJson.data ?? []) {
        const val = row.values?.[0]?.value;
        if (typeof val !== "number") continue;
        if (row.name === "impressions") impressions = val;
        if (row.name === "reach") reach = val;
      }
    }

    return {
      ok: true,
      impressions,
      reach,
      likes,
      comments,
    };
  } catch (err) {
    return {
      ok: false,
      impressions: null,
      reach: null,
      likes: null,
      comments: null,
      error: err instanceof Error ? err.message : "Network error saat menarik insights Meta.",
    };
  }
}
