import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';
import pLimit from 'p-limit';
import cliProgress from 'cli-progress';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PROJECT_ROOT = path.resolve(__dirname, '..');
const ORIGIN_DIR = path.join(PROJECT_ROOT, 'public/images');
const THUMB_DIR = path.join(PROJECT_ROOT, 'public/thumbs');
const WEBP_DIR = path.join(PROJECT_ROOT, 'public/images-webp');
const DATA_DIR = path.join(PROJECT_ROOT, 'public/data');
const OUTPUT_JSON = path.join(DATA_DIR, 'images.json');

const SUPPORTED_EXTS = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];
const THUMB_SIZE = 400;
const WEBP_QUALITY = 80;
const CONCURRENCY = 8; // 同时处理 8 张图片

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

// 递归扫描所有图片，返回相对路径列表
function scanImages(dir, baseDir = ORIGIN_DIR) {
  let results = [];
  const items = fs.readdirSync(dir);
  for (const item of items) {
    const fullPath = path.join(dir, item);
    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) {
      results = results.concat(scanImages(fullPath, baseDir));
    } else if (SUPPORTED_EXTS.includes(path.extname(item).toLowerCase())) {
      const relativePath = path.relative(baseDir, fullPath);
      results.push({
        original: fullPath,
        relative: relativePath,
        name: item,
        mtime: stat.mtimeMs
      });
    }
  }
  return results;
}

// 检查缩略图是否存在且比原图新（可选）
function needGenerateThumb(img) {
  const thumbPath = path.join(THUMB_DIR, img.relative);
  if (!fs.existsSync(thumbPath)) return true;
  const thumbStat = fs.statSync(thumbPath);
  return thumbStat.mtimeMs < img.mtime; // 原图更新则重新生成
}

function needGenerateWebP(img) {
  const webpPath = path.join(WEBP_DIR, img.relative.replace(/\.(jpe?g|png|gif)$/i, '.webp'));
  if (!fs.existsSync(webpPath)) return true;
  const webpStat = fs.statSync(webpPath);
  return webpStat.mtimeMs < img.mtime;
}

async function generateThumb(img) {
  const outPath = path.join(THUMB_DIR, img.relative);
  ensureDir(path.dirname(outPath));
  await sharp(img.original)
    .resize(THUMB_SIZE, null, { withoutEnlargement: true })
    .jpeg({ quality: 75 })
    .toFile(outPath);
  return `/thumbs/${img.relative}`;
}

async function generateWebP(img) {
  const ext = path.extname(img.original).toLowerCase();
  if (ext === '.gif') return null; // GIF 不适合转 WebP
  const outPath = path.join(WEBP_DIR, img.relative.replace(/\.(jpe?g|png)$/i, '.webp'));
  ensureDir(path.dirname(outPath));
  await sharp(img.original)
    .webp({ quality: WEBP_QUALITY })
    .toFile(outPath);
  return `/images-webp/${img.relative.replace(/\.(jpe?g|png)$/i, '.webp')}`;
}

async function getDimensions(imgPath) {
  const meta = await sharp(imgPath).metadata();
  return { width: meta.width, height: meta.height };
}

async function main() {
  console.log('🔍 扫描图片目录...');
  if (!fs.existsSync(ORIGIN_DIR)) {
    console.error(`❌ 图片目录不存在: ${ORIGIN_DIR}`);
    process.exit(1);
  }
  const images = scanImages(ORIGIN_DIR);
  console.log(`📸 找到 ${images.length} 张图片`);

  // 增量处理：只处理需要生成缩略图或 WebP 的图片
  const toProcess = images.filter(img => needGenerateThumb(img) || needGenerateWebP(img));
  console.log(`🖼️ 需要处理 ${toProcess.length} 张图片（跳过已存在的）`);

  const limit = pLimit(CONCURRENCY);
  const progressBar = new cliProgress.SingleBar({
    format: '处理进度 |{bar}| {percentage}% | {value}/{total} 张',
    barCompleteChar: '█',
    barIncompleteChar: '░',
    hideCursor: true
  });
  progressBar.start(toProcess.length, 0);

  const imageList = [];
  let processedCount = 0;

  // 并发处理
  const tasks = images.map(async (img) => {
    // 即使已存在，也读取原图尺寸（用于 JSON）
    const dimensions = await getDimensions(img.original);
    const thumbPath = needGenerateThumb(img) ? await generateThumb(img) : `/thumbs/${img.relative}`;
    const webpPath = needGenerateWebP(img) ? await generateWebP(img) : (() => {
      const testPath = path.join(WEBP_DIR, img.relative.replace(/\.(jpe?g|png)$/i, '.webp'));
      return fs.existsSync(testPath) ? `/images-webp/${img.relative.replace(/\.(jpe?g|png)$/i, '.webp')}` : null;
    })();

    imageList.push({
      src: `/images/${img.relative}`,
      thumb: thumbPath,
      webp: webpPath,
      width: dimensions.width,
      height: dimensions.height,
      name: img.name,
      mtime: img.mtime
    });

    processedCount++;
    progressBar.update(processedCount);
  });

  await Promise.all(tasks);
  progressBar.stop();

  // 按文件名排序
  imageList.sort((a, b) => a.name.localeCompare(b.name));

  ensureDir(DATA_DIR);
  fs.writeFileSync(OUTPUT_JSON, JSON.stringify(imageList, null, 2));
  console.log(`✅ 已生成 ${imageList.length} 条图片记录 -> ${OUTPUT_JSON}`);
}

main().catch(console.error);