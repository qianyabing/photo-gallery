import Masonry from 'masonry-layout';
import { Lightbox } from './lightbox.js';
import { initThemeToggle, initHeroScroll, showSkeleton } from './utils.js';

let galleryData = [];
let msnry = null;

async function fetchImages() {
  showSkeleton(true);
  const res = await fetch('/data/images.json');
  galleryData = await res.json();
  renderGallery(galleryData);
  showSkeleton(false);
}

function renderGallery(images) {
  const grid = document.getElementById('grid');
  grid.innerHTML = '';
  
  // 创建所有卡片，图片 src 先指向缩略图（但不确保加载完成）
  images.forEach((img, idx) => {
    const item = document.createElement('div');
    item.className = 'grid-item';
    const imgEl = document.createElement('img');
    imgEl.src = img.thumb;   // 直接设置 src 开始加载
    imgEl.alt = img.name;
    imgEl.style.display = 'block';
    imgEl.style.width = '100%';
    item.appendChild(imgEl);
    item.addEventListener('click', () => new Lightbox(images, idx));
    grid.appendChild(item);
  });

  // 等待所有图片加载完成后初始化 Masonry
  let loadedCount = 0;
  const totalImages = images.length;
  const imagesNodes = document.querySelectorAll('.grid-item img');

  function onImageLoad() {
    loadedCount++;
    if (loadedCount === totalImages) {
      // 所有图片加载完毕，初始化瀑布流
      msnry = new Masonry(grid, {
        itemSelector: '.grid-item',
        columnWidth: '.grid-item',
        gutter: 20,
        fitWidth: true,
        transitionDuration: '0.2s'
      });
    }
  }

  imagesNodes.forEach(img => {
    if (img.complete) {
      onImageLoad();
    } else {
      img.addEventListener('load', onImageLoad);
      img.addEventListener('error', onImageLoad); // 失败也计数
    }
  });
}

async function setHeroImage() {
  const res = await fetch('/data/images.json');
  const images = await res.json();
  if (images.length) {
    const heroBg = document.getElementById('hero-bg');
    heroBg.style.backgroundImage = `url(${images[0].src})`;
    const link = document.getElementById('hero-preload');
    if (link) link.href = images[0].src;
  }
}

async function init() {
  await setHeroImage();
  await fetchImages();
  initThemeToggle();
  initHeroScroll();
}

init();