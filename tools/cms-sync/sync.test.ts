import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdir, mkdtemp, readFile, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import sharp from 'sharp';
import type { ZennArticle } from './client.ts';
import { MAX_SIZE_BYTES } from './resize.ts';
import { LEGACY_MANIFEST_PATH, MANIFEST_PATH, syncArticles } from './sync.ts';

async function repo(files: Record<string, string | Buffer>): Promise<string> {
  const root = await mkdtemp(path.join(tmpdir(), 'cms-sync-'));
  for (const [file, content] of Object.entries(files)) {
    await mkdir(path.dirname(path.join(root, file)), { recursive: true });
    await writeFile(path.join(root, file), content);
  }
  return root;
}

async function read(root: string, file: string): Promise<string | undefined> {
  return readFile(path.join(root, file), 'utf8').catch(() => undefined);
}

function article(slug: string, images: string[] = []): ZennArticle {
  return {
    article_id: `id-${slug}`,
    revision: 1,
    slug,
    content: `# ${slug}\n${images.map((key) => `![](/images/${slug}/${key})`).join('\n')}\n`,
    images: images.map((key) => ({ src: `/images/${slug}/${key}`, url: `https://media.example/${key}` })),
  };
}

function serve(bodies: Record<string, Buffer>): typeof fetch & { requested: string[] } {
  const requested: string[] = [];
  const fake = async (input: string | URL | Request) => {
    const url = String(input);
    requested.push(url);
    const body = bodies[url];
    return body ? new Response(new Uint8Array(body)) : new Response('not found', { status: 404 });
  };
  return Object.assign(fake as typeof fetch, { requested });
}

const PNG = Buffer.from('small image');

describe('syncArticles', () => {
  it('replaces the files it owns and never touches hand-written articles', async () => {
    const legacy = {
      'page-old': { lastModified: 'x', filePath: 'articles/old.md', imagePaths: ['images/old/a.1234.png'] },
      'page-kept': { lastModified: 'x', filePath: 'articles/kept.md', imagePaths: ['images/kept/shot.abcd.png'] },
    };
    const root = await repo({
      [LEGACY_MANIFEST_PATH]: JSON.stringify(legacy),
      'articles/old.md': 'old',
      'images/old/a.1234.png': 'old image',
      'articles/kept.md': 'stale',
      'images/kept/shot.abcd.png': 'renamed image',
      'articles/hand-written.md': 'mine',
      'images/hand-written/pic.png': 'mine',
    });

    const fetch = serve({ 'https://media.example/f00d.png': PNG });
    const result = await syncArticles({ rootDir: root, articles: [article('kept', ['f00d.png'])], fetch });

    assert.equal(await read(root, 'articles/kept.md'), '# kept\n![](/images/kept/f00d.png)\n');
    assert.equal(await read(root, 'images/kept/f00d.png'), 'small image');
    assert.deepEqual(result.deleted, ['articles/old.md', 'images/kept/shot.abcd.png', 'images/old/a.1234.png']);
    for (const file of result.deleted) assert.equal(await read(root, file), undefined);
    assert.equal(await read(root, 'articles/hand-written.md'), 'mine');
    assert.equal(await read(root, 'images/hand-written/pic.png'), 'mine');
    assert.equal(await read(root, LEGACY_MANIFEST_PATH), undefined);
    assert.deepEqual(JSON.parse((await read(root, MANIFEST_PATH))!), {
      files: ['articles/kept.md', 'images/kept/f00d.png'],
    });
  });

  it('deletes an article the CMS stops returning on a later run and keeps images it already has', async () => {
    const root = await repo({});
    const fetch = serve({ 'https://media.example/f00d.png': PNG });
    await syncArticles({ rootDir: root, articles: [article('a', ['f00d.png']), article('b')], fetch });

    const result = await syncArticles({ rootDir: root, articles: [article('a', ['f00d.png'])], fetch });

    assert.deepEqual(result.deleted, ['articles/b.md']);
    assert.deepEqual(result.downloaded, []);
    assert.equal(fetch.requested.length, 1);
    assert.equal(await read(root, 'images/a/f00d.png'), 'small image');
  });

  it('refuses to overwrite a file it does not own, before changing anything', async () => {
    const root = await repo({ 'articles/hand-written.md': 'mine', 'articles/old.md': 'old' });
    await writeFile(path.join(root, MANIFEST_PATH), JSON.stringify({ files: ['articles/old.md'] }));

    await assert.rejects(
      syncArticles({ rootDir: root, articles: [article('hand-written')], fetch: serve({}) }),
      /Refusing to overwrite articles\/hand-written\.md/,
    );
    assert.equal(await read(root, 'articles/hand-written.md'), 'mine');
    assert.equal(await read(root, 'articles/old.md'), 'old');
  });

  it('fails on zero articles without deleting anything', async () => {
    const root = await repo({ 'articles/old.md': 'old' });
    await writeFile(path.join(root, MANIFEST_PATH), JSON.stringify({ files: ['articles/old.md'] }));

    await assert.rejects(syncArticles({ rootDir: root, articles: [], fetch: serve({}) }), /no Zenn articles/);
    assert.equal(await read(root, 'articles/old.md'), 'old');
  });

  for (const slug of ['../escape', 'a/b', '..', '']) {
    it(`rejects the slug ${JSON.stringify(slug)}`, async () => {
      const root = await repo({});
      await assert.rejects(
        syncArticles({ rootDir: root, articles: [{ ...article('x'), slug }], fetch: serve({}) }),
        /Unsafe slug/,
      );
    });
  }

  for (const src of ['/images/x/../../escape.png', '/images/x/sub/a.png', '/images/x/..', '/images/other/a.png']) {
    it(`rejects the image src ${src}`, async () => {
      const root = await repo({});
      const bad = { ...article('x'), images: [{ src, url: 'https://media.example/a.png' }] };
      await assert.rejects(syncArticles({ rootDir: root, articles: [bad], fetch: serve({}) }), /Unsafe image src/);
    });
  }

  it('rejects a manifest that claims a path outside articles and images', async () => {
    const root = await repo({ 'package.json': '{}' });
    await writeFile(path.join(root, MANIFEST_PATH), JSON.stringify({ files: ['package.json'] }));

    await assert.rejects(syncArticles({ rootDir: root, articles: [article('a')], fetch: serve({}) }), /may not own/);
    assert.equal(await read(root, 'package.json'), '{}');
  });

  it('shrinks a downloaded image over 2 MB below the limit and keeps smaller ones as they are', async () => {
    const width = 1400;
    const noise = randomBytes(width * width * 3);
    const large = await sharp(noise, { raw: { width, height: width, channels: 3 } }).png().toBuffer();
    assert.ok(large.length > MAX_SIZE_BYTES);

    const root = await repo({});
    const fetch = serve({ 'https://media.example/big.png': large, 'https://media.example/f00d.png': PNG });
    await syncArticles({ rootDir: root, articles: [article('a', ['big.png', 'f00d.png'])], fetch });

    const resized = path.join(root, 'images/a/big.png');
    assert.ok((await stat(resized)).size <= MAX_SIZE_BYTES);
    // sharp declares Metadata.width as number, and tsc checks this annotation.
    const resizedWidth: number = (await sharp(resized).metadata()).width;
    assert.ok(resizedWidth < width);
    assert.equal(await read(root, 'images/a/f00d.png'), 'small image');
  });

  it('fails when an image cannot be downloaded', async () => {
    const root = await repo({});
    await assert.rejects(
      syncArticles({ rootDir: root, articles: [article('a', ['gone.png'])], fetch: serve({}) }),
      /Image download failed: GET https:\/\/media\.example\/gone\.png returned 404/,
    );
  });

  it('can rerun after a run that failed midway', async () => {
    const root = await repo({});
    await assert.rejects(
      syncArticles({ rootDir: root, articles: [article('a', ['back.png'])], fetch: serve({}) }),
      /Image download failed/,
    );
    const result = await syncArticles({
      rootDir: root,
      articles: [article('a', ['back.png'])],
      fetch: serve({ 'https://media.example/back.png': PNG }),
    });
    assert.deepEqual(result.downloaded, ['images/a/back.png']);
  });
});
