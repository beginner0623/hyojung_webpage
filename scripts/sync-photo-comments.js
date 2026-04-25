import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import xlsx from 'xlsx';

const rootDir = process.cwd();
const excelPath = path.join(rootDir, 'picture_comment.xlsx');
const photosPath = path.join(rootDir, 'src', 'data', 'photos.ts');

const photoObjectPattern =
  /\{(?<prefix>[\s\S]*?)title: '(?<title>(?:\\'|[^'])*)',(?<middle>[\s\S]*?)description: '(?<description>(?:\\'|[^'])*)',(?<suffix>[\s\S]*?)\}/g;

function escapeForSingleQuotedTs(value) {
  return String(value).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

function readExcelRows() {
  if (!fs.existsSync(excelPath)) {
    throw new Error(`Excel file not found: ${path.relative(rootDir, excelPath)}`);
  }

  const workbook = xlsx.readFile(excelPath);
  const firstSheetName = workbook.SheetNames[0];

  if (!firstSheetName) {
    throw new Error('The workbook does not contain any sheets.');
  }

  const sheet = workbook.Sheets[firstSheetName];
  const rows = xlsx.utils.sheet_to_json(sheet, {
    header: 1,
    raw: false,
    defval: '',
  });

  return rows.slice(1).map((row, index) => ({
    excelRow: index + 2,
    title: String(row[1] ?? '').trim(),
    description: String(row[2] ?? '').trim(),
  }));
}

function syncPhotoComments() {
  const excelRows = readExcelRows();
  const photosSource = fs.readFileSync(photosPath, 'utf8');

  let photoObjectCount = 0;
  let updatedCount = 0;
  const blankCellWarnings = [];

  const nextSource = photosSource.replace(photoObjectPattern, (match, ...args) => {
    const groups = args.at(-1);
    const row = excelRows[photoObjectCount];
    photoObjectCount += 1;

    if (!row) {
      return match;
    }

    const nextTitle = row.title ? escapeForSingleQuotedTs(row.title) : groups.title;
    const nextDescription = row.description
      ? escapeForSingleQuotedTs(row.description)
      : groups.description;

    if (!row.title) {
      blankCellWarnings.push(`row ${row.excelRow} column B(title)`);
    }

    if (!row.description) {
      blankCellWarnings.push(`row ${row.excelRow} column C(description)`);
    }

    if (nextTitle !== groups.title || nextDescription !== groups.description) {
      updatedCount += 1;
    }

    return `{${groups.prefix}title: '${nextTitle}',${groups.middle}description: '${nextDescription}',${groups.suffix}}`;
  });

  fs.writeFileSync(photosPath, nextSource, 'utf8');

  const mappedRows = Math.min(photoObjectCount, excelRows.length);
  const remainingPhotos = Math.max(photoObjectCount - excelRows.length, 0);
  const extraExcelRows = Math.max(excelRows.length - photoObjectCount, 0);

  console.log(`[sync-photo-comments] photo objects: ${photoObjectCount}`);
  console.log(`[sync-photo-comments] Excel rows: ${excelRows.length}`);
  console.log(`[sync-photo-comments] mapped rows: ${mappedRows}`);
  console.log(`[sync-photo-comments] updated objects: ${updatedCount}`);

  if (remainingPhotos > 0) {
    console.warn(
      `[sync-photo-comments] warning: ${remainingPhotos} photo objects had no matching Excel row and were left unchanged.`,
    );
  }

  if (extraExcelRows > 0) {
    console.warn(
      `[sync-photo-comments] warning: ${extraExcelRows} Excel rows were not used because photos.ts has fewer objects.`,
    );
  }

  if (blankCellWarnings.length > 0) {
    console.warn(
      `[sync-photo-comments] warning: kept existing values for blank cells -> ${blankCellWarnings.join(', ')}`,
    );
  }
}

try {
  syncPhotoComments();
} catch (error) {
  console.error(
    `[sync-photo-comments] failed: ${error instanceof Error ? error.message : String(error)}`,
  );
  process.exitCode = 1;
}
