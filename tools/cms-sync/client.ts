import { z } from 'zod';

export const CMS_BASE_URL = 'https://cms.lacolaco.dev';

// Keeps an unresponsive CMS from holding the job until the CI timeout.
const DEFAULT_TIMEOUT_MS = 60_000;

const ZennArticle = z.object({
  article_id: z.string(),
  revision: z.number(),
  slug: z.string(),
  content: z.string(),
  images: z.array(z.object({ src: z.string(), url: z.url() })),
});
export type ZennArticle = z.infer<typeof ZennArticle>;

const ArticlesResponse = z.object({ articles: z.array(ZennArticle) });

interface CmsClientOptions {
  fetch?: typeof fetch;
  env?: Record<string, string | undefined>;
  timeoutMs?: number;
}

export function createCmsClient({
  fetch: fetchImpl = fetch,
  env = process.env,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}: CmsClientOptions = {}) {
  function authHeaders(): Record<string, string> {
    const id = env['CMS_ACCESS_CLIENT_ID'];
    const secret = env['CMS_ACCESS_CLIENT_SECRET'];
    const token = env['CMS_ACCESS_TOKEN'];
    if (id || secret) {
      if (!id || !secret) {
        throw new Error('Set both CMS_ACCESS_CLIENT_ID and CMS_ACCESS_CLIENT_SECRET, or neither');
      }
      return { 'CF-Access-Client-Id': id, 'CF-Access-Client-Secret': secret };
    }
    // Local runs: `cloudflared access token -app=https://cms.lacolaco.dev`, or WARP device auth with no header.
    return token ? { 'cf-access-token': token } : {};
  }

  async function fetchArticles(): Promise<ZennArticle[]> {
    const url = `${CMS_BASE_URL}/content/zenn/articles`;
    const reportTimeout = (error: unknown): never => {
      if (error instanceof DOMException && error.name === 'TimeoutError') {
        throw new Error(`CMS Content API did not respond within ${timeoutMs / 1000} s: GET ${url}`);
      }
      throw error;
    };
    // Access redirects unauthenticated requests to its login page; treat that as a failure instead of following it.
    const response = await fetchImpl(url, {
      headers: authHeaders(),
      redirect: 'manual',
      signal: AbortSignal.timeout(timeoutMs),
    }).catch(reportTimeout);
    if (response.status !== 200) {
      const hint = [302, 401, 403].includes(response.status)
        ? ' Cloudflare Access rejected the request. In CI, set CMS_ACCESS_CLIENT_ID and CMS_ACCESS_CLIENT_SECRET; locally, set CMS_ACCESS_TOKEN.'
        : '';
      throw new Error(`CMS Content API request failed: GET ${url} returned ${response.status}.${hint}`);
    }
    const parsed = ArticlesResponse.safeParse(await response.json().catch(reportTimeout));
    if (!parsed.success) {
      throw new Error(`CMS Content API response has an unexpected shape: GET ${url}\n${parsed.error.message}`);
    }
    return parsed.data.articles;
  }

  return { fetchArticles };
}
