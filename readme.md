# 1. 图片浏览网站

# 2. 加载本地图片

# 3. 安装依赖
pnpm install

# 4. 把你所有的照片复制到 public/images/ 下（支持子文件夹）

# 5. 运行自动化脚本（生成缩略图、WebP、images.json）
node scripts/build-images.js

# 6. 本地开发预览
pnpm run dev

# 7. 构建最终静态文件
pnpm run build

构建产物在 `dist/` 目录，将其部署到 Cloudflare Pages 即可。
