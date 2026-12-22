# acex — Agent Guide

极简三色灰阶 X 图案的图片格式与压缩算法实验仓库，比较标准位图与自定义参数化格式的无损极限。

## 硬性边界

1. **位图验收标准**（不可突破）：固定 `1024 × 1024 px`；仅 `#AAAAAA`/`#CCCCCC`/`#EEEEEE` 三种不透明灰阶；零抗锯齿/模糊/杂色；严格四象限对称；经**格式自有解码器**与 **macOS ImageIO（`sips`）**双路径解码均满足 `diff = 0`。
2. **每格式单文件保留**：`assets/` 内每个格式仅保留最小合格版本，不提交中间产物或参数变体。
3. **日志与展示同步**：完整实验记录统一追加至 [docs/experiments.md](docs/experiments.md)；刷新体积记录或新增格式时，同步更新 [README.md](README.md) 中英成绩单及展示页（`index.html` / `script.js`）。
4. **隐私卫生**：禁止在任何 `.md` 文件中写入含本机用户名的绝对路径。

## 代码与资源地图

```text
assets/                  # 各格式唯一最小文件（svg/png/jpg/webp/avif/jxl/acex）
scripts/
├── acex-reference.mjs   # PNG 参考解析与逐像素 RGB 比对
├── acex-format.mjs      # ACEX v1 12B 编解码与整数渲染
├── compress-{png,webp,avif,jxl}.mjs  # 各格式无损扫描与双路径校验
├── create-{initial-png,lossless-jpeg,acex}.mjs  # PNG 基线 / SOF3 JPG / ACEX 生成
├── decode-acex.mjs      # CLI 解码 .acex 为 RGB PNG
└── test-{jpeg,acex}.mjs # JPEG / ACEX 逐像素复验
index.html / script.js / styles.css   # GitHub Pages 交互展示页
docs/experiments.md      # 10 轮完整实验日志与记录模板
```

## 验证命令

```sh
# SVG 语法与内置脚本复验（无需外部 codec）
xmllint --noout assets/acex.svg
ACEX_JPEG_INPUT=assets/acex.jpg node scripts/test-jpeg.mjs
node scripts/test-acex.mjs

# 重跑编码搜索（按需安装 zopfli / webp / libavif / jpeg-xl）
node scripts/compress-png.mjs
node scripts/create-lossless-jpeg.mjs
node scripts/compress-webp.mjs
node scripts/compress-avif.mjs
node scripts/compress-jxl.mjs
node scripts/create-acex.mjs
```
