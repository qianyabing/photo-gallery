// 懒加载 Intersection Observer
// export function lazyLoadImages(selector = '.grid-item img') {
//   const observer = new IntersectionObserver((entries) => {
//     entries.forEach(entry => {
//       if (entry.isIntersecting) {
//         const img = entry.target;
//         const src = img.dataset.src;
//         if (src) {
//           img.src = src;
//           img.removeAttribute('data-src');
//         }
//         observer.unobserve(img);
//       }
//     });
//   }, { rootMargin: '200px' });
//   document.querySelectorAll(selector).forEach(img => observer.observe(img));
// }

// 骨架屏占位
export function showSkeleton(show) {
  const skeleton = document.getElementById('skeleton');
  if (skeleton) skeleton.style.display = show ? 'flex' : 'none';
}

// 深色模式切换
export function initThemeToggle() {
  const btn = document.getElementById('theme-toggle');
  const isDark = localStorage.getItem('theme') === 'dark' ||
    (window.matchMedia('(prefers-color-scheme: dark)').matches && !localStorage.getItem('theme'));
  if (isDark) document.body.classList.add('dark');
  else document.body.classList.remove('dark');
  btn.addEventListener('click', () => {
    document.body.classList.toggle('dark');
    localStorage.setItem('theme', document.body.classList.contains('dark') ? 'dark' : 'light');
  });
}

// 首屏滚动引导
export function initHeroScroll() {
  const indicator = document.getElementById('scroll-indicator');
  const galleryContainer = document.getElementById('gallery-container');
  const scrollToGallery = () => {
    galleryContainer.scrollIntoView({ behavior: 'smooth' });
  };
  indicator.addEventListener('click', scrollToGallery);
  window.addEventListener('wheel', (e) => {
    if (window.scrollY === 0 && e.deltaY > 0) {
      scrollToGallery();
    }
  }, { once: true });
}