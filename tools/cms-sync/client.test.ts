import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createCmsClient } from './client.ts';

const ARTICLE = {
  article_id: 'a1',
  revision: 2,
  slug: 'page-a',
  content: '---\ntitle: a\n---\n',
  images: [{ src: '/images/page-a/k.png', url: 'https://media.example/k.png' }],
};

function respond(response: Response) {
  const calls: { url: string; init: RequestInit | undefined }[] = [];
  const fake = async (input: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(input), init });
    return response;
  };
  return { fetch: fake as typeof fetch, calls };
}

describe('createCmsClient', () => {
  it('reads the Zenn articles with the Access service token and does not follow redirects', async () => {
    const { fetch, calls } = respond(Response.json({ articles: [ARTICLE] }));
    const env = { CMS_ACCESS_CLIENT_ID: 'id', CMS_ACCESS_CLIENT_SECRET: 'secret' };

    assert.deepEqual(await createCmsClient({ fetch, env }).fetchArticles(), [ARTICLE]);
    assert.equal(calls[0]?.url, 'https://cms.lacolaco.dev/content/zenn/articles');
    assert.deepEqual(calls[0]?.init?.headers, { 'CF-Access-Client-Id': 'id', 'CF-Access-Client-Secret': 'secret' });
    assert.equal(calls[0]?.init?.redirect, 'manual');
  });

  it('rejects only one of the service token variables', async () => {
    const { fetch } = respond(Response.json({ articles: [] }));
    await assert.rejects(
      createCmsClient({ fetch, env: { CMS_ACCESS_CLIENT_ID: 'id' } }).fetchArticles(),
      /Set both CMS_ACCESS_CLIENT_ID and CMS_ACCESS_CLIENT_SECRET/,
    );
  });

  it('reports an Access login redirect as an Access rejection', async () => {
    const { fetch } = respond(new Response(null, { status: 302 }));
    await assert.rejects(createCmsClient({ fetch, env: {} }).fetchArticles(), /returned 302\. Cloudflare Access/);
  });

  it('rejects a response of an unexpected shape', async () => {
    const { fetch } = respond(Response.json({ articles: [{ ...ARTICLE, images: [{ src: 'x' }] }] }));
    await assert.rejects(createCmsClient({ fetch, env: {} }).fetchArticles(), /unexpected shape/);
  });
});
