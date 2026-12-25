import { access, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { ZennArticle } from './client.ts';
import { resizeIfOversized } from './resize.ts';

export const MANIFEST_PATH = 'cms-sync.manifest.json';
// Written by the Notion sync before this tool; its files are owned here until the first sync removes it.
export const LEGACY_MANIFEST_PATH = 'notion-sync.manifest.json';

/** The files this tool owns, as repository-relative paths. Every other file is never touched. */
interface Manifest {
  files: string[];
}

interface DesiredFiles {
  articles: Map<string, string>;
  images: Map<string, string>;
}

const SLUG = /^[A-Za-z0-9_-]+$/;
const FILE_NAME = /^[A-Za-z0-9_-][A-Za-z0-9._-]*$/;
const OWNABLE_PATH = /^(articles\/[A-Za-z0-9_-]+\.md|images\/[A-Za-z0-9_-]+\/[A-Za-z0-9_-][A-Za-z0-9._-]*)$/;

/** Maps each article to `articles/<slug>.md` and each image to `images/<slug>/<file>`, rejecting unsafe paths. */
export function desiredFiles(articles: readonly ZennArticle[]): DesiredFiles {
  const desired: DesiredFiles = { articles: new Map(), images: new Map() };
  for (const article of articles) {
    if (!SLUG.test(article.slug)) throw new Error(`Unsafe slug: ${JSON.stringify(article.slug)}`);
    const articlePath = `articles/${article.slug}.md`;
    if (desired.articles.has(articlePath)) throw new Error(`Duplicate slug: ${article.slug}`);
    desired.articles.set(articlePath, article.content);
    for (const image of article.images) {
      const prefix = `/images/${article.slug}/`;
      const name = image.src.slice(prefix.length);
      if (!image.src.startsWith(prefix) || !FILE_NAME.test(name)) {
        throw new Error(`Unsafe image src in ${article.slug}: ${JSON.stringify(image.src)}`);
      }
      desired.images.set(`images/${article.slug}/${name}`, image.url);
    }
  }
  return desired;
}

async function readJson(file: string): Promise<unknown> {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw error;
  }
}

/** The files owned before this run: the manifest's, plus those of the Notion sync's manifest while it remains. */
export async function readOwnedFiles(rootDir: string): Promise<Set<string>> {
  const owned = new Set<string>();
  const manifest = (await readJson(path.join(rootDir, MANIFEST_PATH))) as Manifest | undefined;
  for (const file of manifest?.files ?? []) owned.add(file);
  const legacy = (await readJson(path.join(rootDir, LEGACY_MANIFEST_PATH))) as
    | Record<string, { filePath: string; imagePaths?: string[] }>
    | undefined;
  for (const entry of Object.values(legacy ?? {})) {
    owned.add(entry.filePath);
    for (const image of entry.imagePaths ?? []) owned.add(image);
  }
  for (const file of owned) {
    if (!OWNABLE_PATH.test(file)) throw new Error(`Manifest lists a path this tool may not own: ${file}`);
  }
  return owned;
}

async function exists(file: string): Promise<boolean> {
  return access(file).then(
    () => true,
    () => false,
  );
}

interface SyncOptions {
  rootDir: string;
  articles: readonly ZennArticle[];
  fetch?: typeof fetch;
  timeoutMs?: number;
}

export interface SyncResult {
  articles: number;
  downloaded: string[];
  deleted: string[];
}

/**
 * Makes the repository hold exactly the CMS's articles and images among the files this tool owns.
 * Image files are named by content hash, so an owned image already on disk is kept as is.
 */
export async function syncArticles({
  rootDir,
  articles,
  fetch: fetchImpl = fetch,
  timeoutMs = 60_000,
}: SyncOptions): Promise<SyncResult> {
  // An empty response would delete every synced article; Zenn always has published articles.
  if (articles.length === 0) throw new Error('CMS Content API returned no Zenn articles; refusing to delete them');
  const desired = desiredFiles(articles);
  const owned = await readOwnedFiles(rootDir);
  const desiredPaths = [...desired.articles.keys(), ...desired.images.keys()];

  for (const file of desiredPaths) {
    if (!owned.has(file) && (await exists(path.join(rootDir, file)))) {
      throw new Error(`Refusing to overwrite ${file}: it exists and was not written by this sync`);
    }
  }

  // Claim every file this run may write before writing any, so a run that fails midway can be rerun.
  const claimed: Manifest = { files: [...new Set([...owned, ...desiredPaths])].sort() };
  await writeFile(path.join(rootDir, MANIFEST_PATH), JSON.stringify(claimed, null, 2) + '\n');

  for (const [file, content] of desired.articles) {
    await mkdir(path.dirname(path.join(rootDir, file)), { recursive: true });
    await writeFile(path.join(rootDir, file), content);
  }

  const downloaded: string[] = [];
  for (const [file, url] of desired.images) {
    const target = path.join(rootDir, file);
    if (await exists(target)) continue;
    const response = await fetchImpl(url, { signal: AbortSignal.timeout(timeoutMs) });
    if (response.status !== 200) throw new Error(`Image download failed: GET ${url} returned ${response.status}`);
    await mkdir(path.dirname(target), { recursive: true });
    // Write under a temporary name and rename, so an interrupted run never leaves a truncated image
    // that a rerun would skip as already downloaded.
    // The prefix keeps the extension, which the resize step reads.
    const partial = path.join(path.dirname(target), `.partial-${path.basename(target)}`);
    await writeFile(partial, Buffer.from(await response.arrayBuffer()));
    try {
      await resizeIfOversized(partial);
    } catch (error) {
      // Same as the former Notion sync: an image that cannot be shrunk is published at its original size.
      console.warn(`[image-resize] failed for ${target}, continuing:`, error);
    }
    await rename(partial, target);
    downloaded.push(file);
  }

  const keep = new Set(desiredPaths);
  const deleted = [...owned].filter((file) => !keep.has(file)).sort();
  for (const file of deleted) await rm(path.join(rootDir, file), { force: true });

  const manifest: Manifest = { files: desiredPaths.sort() };
  await writeFile(path.join(rootDir, MANIFEST_PATH), JSON.stringify(manifest, null, 2) + '\n');
  await rm(path.join(rootDir, LEGACY_MANIFEST_PATH), { force: true });

  return { articles: desired.articles.size, downloaded, deleted };
}
