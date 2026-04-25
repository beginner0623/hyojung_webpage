import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const root = process.cwd();
const imagesDir = path.join(root, 'public', 'images', 'anniversary');
const optimizedDir = path.join(imagesDir, 'optimized');
const photosFile = path.join(root, 'src', 'data', 'photos.ts');

const supportedPattern = /\.(jpe?g|png)$/i;
const formattedNamePattern = /^\d{4}-\d{2}-\d{2}-\d{2}\.[A-Za-z0-9]+$/;

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function toOptimizedFileName(fileName) {
  return `${path.parse(fileName).name}.webp`;
}

function toWithBasePath(relativePath) {
  return `withBase('${relativePath.replace(/\\/g, '/')}')`;
}

function parsePhotoEntries(raw) {
  const objectBlocks = raw.match(/\{\s*id:[\s\S]*?\n\s*\}/g) ?? [];

  return objectBlocks
    .map((block) => {
      const id = block.match(/id:\s*'([^']+)'/)?.[1];
      const srcFile =
        block.match(/src:\s*withBase\('images\/anniversary\/([^']+)'\)/)?.[1] ??
        block.match(/modalSrc:\s*withBase\('images\/anniversary\/([^']+)'\)/)?.[1];
      const title = block.match(/title:\s*'((?:\\'|[^'])*)'/)?.[1];
      const date = block.match(/date:\s*'([^']+)'/)?.[1];
      const description = block.match(/description:\s*'((?:\\'|[^'])*)'/)?.[1];
      const alt = block.match(/alt:\s*'((?:\\'|[^'])*)'/)?.[1];

      if (!id || !srcFile || !title || !date || !description || !alt) {
        return null;
      }

      return {
        id,
        fileName: srcFile,
        title: title.replace(/\\'/g, "'"),
        date,
        description: description.replace(/\\'/g, "'"),
        alt: alt.replace(/\\'/g, "'"),
      };
    })
    .filter(Boolean);
}

function escapeSingleQuotes(value) {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

function writePhotosFile(entries) {
  const lines = [
    "const withBase = (path: string) => `${import.meta.env.BASE_URL}${path}`.replace(/(?<!:)\\/{2,}/g, '/');",
    '',
    'export type PhotoItem = {',
    '  id: string;',
    '  carouselSrc: string;',
    '  modalSrc: string;',
    '  title: string;',
    '  date: string;',
    '  description: string;',
    '  alt: string;',
    '};',
    '',
    'export const photos: PhotoItem[] = [',
  ];

  for (const entry of entries) {
    lines.push('  {');
    lines.push(`    id: '${escapeSingleQuotes(entry.id)}',`);
    lines.push(
      `    carouselSrc: ${toWithBasePath(`images/anniversary/optimized/${toOptimizedFileName(entry.fileName)}`)},`,
    );
    lines.push(`    modalSrc: ${toWithBasePath(`images/anniversary/${entry.fileName}`)},`);
    lines.push(`    title: '${escapeSingleQuotes(entry.title)}',`);
    lines.push(`    date: '${entry.date}',`);
    lines.push(`    description: '${escapeSingleQuotes(entry.description)}',`);
    lines.push(`    alt: '${escapeSingleQuotes(entry.alt)}',`);
    lines.push('  },');
  }

  lines.push('];');
  fs.writeFileSync(photosFile, `${lines.join('\n')}\n`, 'utf8');
}

async function createOptimizedImages(entries) {
  ensureDir(optimizedDir);

  for (const entry of entries) {
    const inputPath = path.join(imagesDir, entry.fileName);
    const outputPath = path.join(optimizedDir, toOptimizedFileName(entry.fileName));

    await sharp(inputPath)
      .rotate()
      .resize({ width: 800, withoutEnlargement: true })
      .webp({ quality: 76, effort: 4 })
      .toFile(outputPath);
  }
}

async function main() {
  const raw = fs.readFileSync(photosFile, 'utf8');
  const parsedEntries = parsePhotoEntries(raw);

  if (parsedEntries.length === 0) {
    throw new Error('No photo entries found in src/data/photos.ts');
  }

  const availableFiles = new Set(
    fs
      .readdirSync(imagesDir, { withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => entry.name),
  );

  const entries = parsedEntries
    .filter((entry) => formattedNamePattern.test(entry.fileName))
    .filter((entry) => supportedPattern.test(entry.fileName))
    .filter((entry) => availableFiles.has(entry.fileName));

  await createOptimizedImages(entries);
  writePhotosFile(entries);

  console.log(`optimized=${entries.length}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
