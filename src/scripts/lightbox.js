export class Lightbox {
  constructor(images, startIndex = 0) {
    this.images = images;     // 数组 { src, thumb, webp, width, height }
    this.currentIndex = startIndex;
    this.scale = 1;
    this.translateX = 0;
    this.translateY = 0;
    this.isDragging = false;
    this.dragHappened = false;
    this.dragStart = { x: 0, y: 0 };
    this.lastTranslate = { x: 0, y: 0 };
    this.swipeThreshold = 50;
    this.element = null;
    this.imgElement = null;
    this.init();
  }

  init() {
    this.element = document.createElement('div');
    this.element.className = 'lightbox';
    this.element.innerHTML = `
      <div class="lightbox-overlay"></div>
      <div class="lightbox-content">
        <button class="lightbox-close" aria-label="关闭">✕</button>
        <button class="lightbox-prev" aria-label="上一张">‹</button>
        <div class="lightbox-image-container">
          <img class="lightbox-image" alt="放大预览">
        </div>
        <button class="lightbox-next" aria-label="下一张">›</button>
        <div class="lightbox-counter"></div>
      </div>
    `;
    document.body.appendChild(this.element);
    document.body.style.overflow = 'hidden';
    this.imgElement = this.element.querySelector('.lightbox-image');
    this.counterEl = this.element.querySelector('.lightbox-counter');
    this.closeBtn = this.element.querySelector('.lightbox-close');
    this.prevBtn = this.element.querySelector('.lightbox-prev');
    this.nextBtn = this.element.querySelector('.lightbox-next');
    this.overlay = this.element.querySelector('.lightbox-overlay');

    this.bindEvents();
    this.loadImage(this.currentIndex);
    this.updateCounter();
    this.applyStyles();
  }

  bindEvents() {
    this.closeBtn.addEventListener('click', () => this.destroy());
    this.overlay.addEventListener('click', () => this.destroy());
    this.prevBtn.addEventListener('click', (e) => { e.stopPropagation(); this.prev(); });
    this.nextBtn.addEventListener('click', (e) => { e.stopPropagation(); this.next(); });
    this.imgElement.addEventListener('click', (e) => { e.stopPropagation(); this.handleImageClick(); });
    this.imgElement.addEventListener('wheel', (e) => this.handleWheel(e), { passive: false });
    // 鼠标拖拽
    this.imgElement.addEventListener('mousedown', (e) => this.onMouseDown(e));
    window.addEventListener('mousemove', (e) => this.onMouseMove(e));
    window.addEventListener('mouseup', () => this.onMouseUp());
    // 键盘
    window.addEventListener('keydown', (e) => this.onKeyDown(e));
    // 触屏
    this.imgElement.addEventListener('touchstart', (e) => this.onTouchStart(e), { passive: false });
    window.addEventListener('touchmove', (e) => this.onTouchMove(e), { passive: false });
    window.addEventListener('touchend', () => this.onTouchEnd());
  }

  applyStyles() {
    const style = document.createElement('style');
    style.textContent = `
      .lightbox {
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        z-index: 10000;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .lightbox-overlay {
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0,0,0,0.9);
        cursor: pointer;
      }
      .lightbox-content {
        position: relative;
        width: 90%;
        height: 98%;
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 10001;
      }
      .lightbox-image-container {
        width: 100%;
        height: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
        cursor: zoom-in;
      }
      .lightbox-image {
        max-width: 100%;
        max-height: 100%;
        object-fit: contain;
        transition: transform 0.1s linear;
        user-select: none;
        cursor: zoom-in;
      }
      .lightbox-image.zoomed {
        cursor: grab;
      }
      .lightbox-image.zoomed:active {
        cursor: grabbing;
      }
      .lightbox-close, .lightbox-prev, .lightbox-next {
        position: absolute;
        background: rgba(30,30,30,0.7);
        border: none;
        color: white;
        font-size: 28px;
        width: 48px;
        height: 48px;
        border-radius: 50%;
        cursor: pointer;
        backdrop-filter: blur(8px);
        transition: 0.2s;
        z-index: 10002;
      }
      .lightbox-close { top: 20px; right: 20px; }
      .lightbox-prev { left: 20px; top: 50%; transform: translateY(-50%); }
      .lightbox-next { right: 20px; top: 50%; transform: translateY(-50%); }
      .lightbox-counter {
        position: absolute;
        bottom: 20px;
        left: 50%;
        transform: translateX(-50%);
        color: white;
        background: rgba(0,0,0,0.6);
        padding: 4px 12px;
        border-radius: 20px;
        font-size: 14px;
      }
      @media (max-width: 768px) {
        .lightbox-prev, .lightbox-next { width: 36px; height: 36px; font-size: 24px; }
        .lightbox-close { width: 36px; height: 36px; font-size: 20px; top: 12px; right: 12px; }
      }
    `;
    document.head.appendChild(style);
  }

  loadImage(index) {
    const imgData = this.images[index];
    if (!imgData) return;
    const srcSet = imgData.webp || imgData.src;
    this.imgElement.src = srcSet;
    this.resetTransform();
    this.updateCursor();
  }

  resetTransform() {
    this.scale = 1;
    this.translateX = 0;
    this.translateY = 0;
    this.updateImageTransform();
  }

  updateImageTransform() {
    this.imgElement.style.transform = `translate(${this.translateX}px, ${this.translateY}px) scale(${this.scale})`;
    const isZoomed = this.scale > 1;
    this.imgElement.style.cursor = isZoomed ? 'grab' : 'zoom-in';
    if (isZoomed) {
      this.imgElement.classList.add('zoomed');
    } else {
      this.imgElement.classList.remove('zoomed');
    }
  }

  handleImageClick() {
    // 如果刚刚发生了拖拽，则忽略本次点击，防止误还原
    if (this.dragHappened) {
      this.dragHappened = false;
      return;
    }
    if (this.scale === 1) {
      this.scale = 2.0;
    } else {
      this.resetTransform();
    }
    this.updateImageTransform();
    this.updateCursor();
  }

  handleWheel(e) {
    e.preventDefault();
    if (this.scale === 1) {
      if (e.deltaY > 0) this.next();
      else if (e.deltaY < 0) this.prev();
    } else {
      const delta = e.deltaY > 0 ? -0.2 : 0.2;
      let newScale = this.scale + delta;
      newScale = Math.min(5, Math.max(1, newScale));
      if (newScale !== this.scale) {
        this.scale = newScale;
        this.updateImageTransform();
      }
    }
  }

  onMouseDown(e) {
    e.preventDefault();
    this.isDragging = true;
    this.dragHappened = false;
    this.dragStart = { x: e.clientX, y: e.clientY };
    this.lastTranslate = { x: this.translateX, y: this.translateY };
    this.imgElement.style.cursor = 'grabbing';
  }

  onMouseMove(e) {
    if (!this.isDragging) return;
    const dx = e.clientX - this.dragStart.x;
    const dy = e.clientY - this.dragStart.y;
    if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
      this.dragHappened = true;
    }
    if (this.scale === 1) {
      if (Math.abs(dx) > this.swipeThreshold) {
        if (dx > 0) this.prev();
        else this.next();
        this.isDragging = false;
      }
    } else {
      this.translateX = this.lastTranslate.x + dx;
      this.translateY = this.lastTranslate.y + dy;
      this.updateImageTransform();
    }
  }

  onMouseUp() {
    this.isDragging = false;
    this.updateCursor();
  }

  onTouchStart(e) {
    e.preventDefault();
    const touch = e.touches[0];
    this.isDragging = true;
    this.dragHappened = false;
    this.dragStart = { x: touch.clientX, y: touch.clientY };
    this.lastTranslate = { x: this.translateX, y: this.translateY };
  }

  onTouchMove(e) {
    if (!this.isDragging) return;
    const touch = e.touches[0];
    const dx = touch.clientX - this.dragStart.x;
    const dy = touch.clientY - this.dragStart.y;
    if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
      this.dragHappened = true;
    }
    if (this.scale === 1) {
      if (Math.abs(dx) > this.swipeThreshold) {
        if (dx > 0) this.prev();
        else this.next();
        this.isDragging = false;
      }
    } else {
      this.translateX = this.lastTranslate.x + dx;
      this.translateY = this.lastTranslate.y + dy;
      this.updateImageTransform();
    }
  }

  onTouchEnd() {
    this.isDragging = false;
  }

  onKeyDown(e) {
    if (e.key === 'ArrowLeft') this.prev();
    else if (e.key === 'ArrowRight') this.next();
    else if (e.key === 'Escape') this.destroy();
    else if (e.key === '+' || e.key === '=') this.handleImageClick();
    else if (e.key === '-') {
      if (this.scale > 1) this.scale = Math.max(1, this.scale - 0.5);
      this.updateImageTransform();
    }
  }

  prev() {
    if (this.currentIndex > 0) {
      this.currentIndex--;
      this.loadImage(this.currentIndex);
      this.updateCounter();
    }
  }

  next() {
    if (this.currentIndex < this.images.length - 1) {
      this.currentIndex++;
      this.loadImage(this.currentIndex);
      this.updateCounter();
    }
  }

  updateCounter() {
    this.counterEl.textContent = `${this.currentIndex + 1} / ${this.images.length}`;
  }

  updateCursor() {
    if (this.scale > 1) {
      this.imgElement.style.cursor = 'grab';
    } else {
      this.imgElement.style.cursor = 'zoom-in';
    }
  }

  destroy() {
    this.element.remove();
    document.body.style.overflow = '';
    window.removeEventListener('keydown', this.onKeyDown);
  }
}