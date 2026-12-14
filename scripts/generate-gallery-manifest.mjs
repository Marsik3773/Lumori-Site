import { mkdir, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';

const galleryDir = process.argv[2] ?? 'assets/gallery';
const imageExtension = /\.(?:avif|bmp|gif|jpe?g|png|svg|webp)$/i;
const alphabet = new Intl.Collator('ru', { sensitivity: 'base' });

const entries = await readdir(galleryDir, { withFileTypes: true });
const images = entries
  .filter((entry) => entry.isFile() && imageExtension.test(entry.name))
  .map((entry) => entry.name)
  .sort((a, b) => alphabet.compare(a, b) || a.localeCompare(b, 'ru'));

const previews = join(galleryDir, 'previews');
await mkdir(previews, { recursive: true });
for (const name of images) {
  if (!/\.(?:avif|jpe?g|png|webp)$/i.test(name)) continue;
  await sharp(join(galleryDir, name))
    .rotate()
    .resize({ width: 800, height: 800, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 80 })
    .toFile(join(previews, name + '.webp'));
}

const paths = images.map(name => `assets/gallery/${encodeURIComponent(name)}`);
await writeFile(join(galleryDir, 'index.json'), `${JSON.stringify(paths, null, 2)}\n`, 'utf8');
console.log(`Галерея: ${images.length} изображений.`);
