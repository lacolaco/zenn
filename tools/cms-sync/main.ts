// Writes the CMS's published Zenn articles and their images into this repository.
// Run by .github/workflows/cms-sync.yml on the CMS's cms_publish event.
import path from 'node:path';
import { createCmsClient } from './client.ts';
import { syncArticles } from './sync.ts';

const rootDir = path.resolve(import.meta.dirname, '../..');
const articles = await createCmsClient().fetchArticles();
const result = await syncArticles({ rootDir, articles });

console.log(`Wrote ${result.articles} articles`);
console.log(`Downloaded ${result.downloaded.length} images${result.downloaded.map((f) => `\n  ${f}`).join('')}`);
console.log(`Deleted ${result.deleted.length} files${result.deleted.map((f) => `\n  ${f}`).join('')}`);
