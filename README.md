<a id="zh"></a>

# acex

<p align="center"><a href="#en">English</a></p>

一个 just for fun 的图片格式与压缩算法实验项目。

项目只研究一张刻意简化到近乎没有信息量的图：它能让 SVG、PNG、JPG、WebP、AVIF、JXL 与自定义格式的编码取舍更容易被观察和比较。项目名 `acex` 暗指图案的特性：由 **A / C / E** 三个灰阶颜色组成的 X。

## 图像定义

![acex：由三种灰阶构成的 X 图案](assets/acex.png)

位图原图尺寸为 `1024 × 1024 px`，由下列几何规则精确构成：

- 整张画布填充 `#EEEEEE`；
- 以画布中心 `(512, 512)` 为中心，放置由五个等大正方形构成的十字；
- 每个正方形均为 `256 × 256 px`（画布边长的四分之一）；
- 中央正方形为 `#AAAAAA`，其余四个正方形为 `#CCCCCC`；
- 整个十字绕中心旋转 `45°`，得到最终的 X 图案。

矢量源文件是 [assets/acex.svg](assets/acex.svg)，采用无固有宽高的归一化 viewBox `-2 -2 4 4`（每块 `1 × 1`，中心在 `(0, 0)`）。导出位图时须显式指定 `1024 × 1024 px`，并复验全部位图标准。

## 位图验收标准

所有位图版本都必须满足以下条件；压缩率再高也不能突破这些边界：

| 项目 | 要求 |
| --- | --- |
| 尺寸 | 固定为 `1024 × 1024 px` |
| 颜色 | 只能出现 `#AAAAAA`、`#CCCCCC`、`#EEEEEE` 三种不透明颜色 |
| 边缘 | 不允许抗锯齿、模糊、色彩过渡或压缩产生的杂色 |
| 对称 | 严格四象限对称，中心与画布中心重合 |
| 构造 | 与五个 `256 × 256 px` 方块旋转 `45°` 的结果逐像素一致（`diff = 0`） |

其中“边缘不模糊”意味着导出位图时应避免任何插值或抗锯齿；JPEG 等有损格式只有在满足三色与边缘标准时才可保留。

## 格式成绩单

| 格式 | 最终文件 | 大小 | 编码方案与说明 |
| --- | --- | ---: | --- |
| ACEX | [acex.acex](assets/acex.acex) | 12 B | 自定义参数化无损 v1（仅 12 字节头，不存像素，需项目解码器） |
| JXL | [acex.jxl](assets/acex.jxl) | 203 B | JPEG XL 8-bit 灰阶原始码流无损（`--effort=11`，当前最小标准位图） |
| SVG | [acex.svg](assets/acex.svg) | 229 B | 手写矢量几何源（`gzip -9 -n` 为 182 B；不参与位图竞赛） |
| WebP | [acex.webp](assets/acex.webp) | 766 B | VP8L 无损（`-z 9 -metadata none`） |
| AVIF | [acex.avif](assets/acex.avif) | 2,553 B | AV1 无损（RGB 4:4:4，CICP `1/13/0`，`speed=0`） |
| PNG | [acex.png](assets/acex.png) | 3,861 B | 4-bit 索引色 + `None` 滤波 + Zopfli `--i500`（IDAT 3,783 B） |
| JPG | [acex.jpg](assets/acex.jpg) | 133,655 B | JPEG-1 Lossless sequential（SOF3，predictor 1；有损 DCT q1–100 均不合格） |

## 文件保留原则

每个格式最终只保留 **一份** 文件，即在符合验收标准的候选中体积最小的版本：

```text
assets/
├── acex.svg
├── acex.png
├── acex.jpg
├── acex.webp
├── acex.avif
├── acex.jxl
├── acex.acex
└── …（仅在该格式存在合格候选时加入）
```

不保留中间产物、仅参数不同的备选文件或“更大但看起来相同”的版本。标准赛道按 `SVG → PNG → JPG → WebP → AVIF → JXL → …` 推进，另设 `.acex` 自定义参数化赛道；SVG 是几何源，不参与位图压缩竞赛。

## 实验日志

完整的 10 轮实验记录（编码器与版本、参数全扫描表、关键发现、双路径复验细节及新增记录模板）归档于 [docs/experiments.md](docs/experiments.md)。每新增或替换最终文件时，都应在其中追加完整记录。

## 后续方向

标准位图的当前记录是 JXL 的 **203 B**，自定义赛道的当前记录是 ACEX v1 的 **12 B**。若继续推进，合理切口是把 ACEX 扩展为支持更多画布尺寸、配色与方块布局的 v2，同时维持 v1 的 12 B 基准与逐像素验收。

## 浏览页面

在线访问 [xhugoliu.github.io/acex](https://xhugoliu.github.io/acex/)，或直接在浏览器打开本地 [index.html](index.html)，可查看图像构造与各格式编码特点说明。

## 许可证

[MIT](./LICENSE)

---

<a id="en"></a>

# acex

<p align="center"><a href="#zh">简体中文</a></p>

A just-for-fun experiment in image formats and compression algorithms.

This project studies a single near-zero-entropy image so encoding trade-offs across SVG, PNG, JPG, WebP, AVIF, JXL, and custom formats stand out clearly. The name `acex` alludes to the image itself: an **X** formed from three grayscale values — **A / C / E**.

## Image Definition

![acex: an X pattern formed from three shades of gray](assets/acex.png)

The raster reference is `1024 × 1024 px`, constructed by exact geometric rules:

- Fill the entire canvas with `#EEEEEE`;
- Place a cross of five equal squares centered at `(512, 512)`;
- Each square is `256 × 256 px` (one quarter of the canvas side);
- The center square is `#AAAAAA` and the outer four squares are `#CCCCCC`;
- Rotate the entire cross by `45°` around the center to form the final X.

The vector source is [assets/acex.svg](assets/acex.svg), using an intrinsic-size-free viewBox `-2 -2 4 4` (`1 × 1` tiles centered at `(0, 0)`). Raster exports must specify `1024 × 1024 px` explicitly and pass every raster acceptance check.

## Raster Acceptance Criteria

Every raster candidate must satisfy all of the following rules—no compression ratio justifies breaking them:

| Criterion | Requirement |
| --- | --- |
| Dimensions | Strictly `1024 × 1024 px` |
| Colors | Only opaque `#AAAAAA`, `#CCCCCC`, and `#EEEEEE` |
| Edges | No anti-aliasing, blur, color gradients, or compression artifacts |
| Symmetry | Strictly four-quadrant symmetric, centered on the canvas |
| Geometry | Pixel-exact match (`diff = 0`) to the five `256 × 256 px` squares rotated by `45°` |

"No edge blur" prohibits interpolation or anti-aliasing on raster export; lossy formats such as JPEG are only accepted if they satisfy the exact three-color and crisp-edge rules.

## Format Leaderboard

| Format | Final File | Size | Encoding & Notes |
| --- | --- | ---: | --- |
| ACEX | [acex.acex](assets/acex.acex) | 12 B | Custom parameterized lossless v1 (12-byte header, zero stored pixels; requires project decoder) |
| JXL | [acex.jxl](assets/acex.jxl) | 203 B | Lossless JPEG XL 8-bit grayscale codestream (`--effort=11`; smallest standard raster) |
| SVG | [acex.svg](assets/acex.svg) | 229 B | Hand-written vector source (`182 B` via `gzip -9 -n`; outside raster race) |
| WebP | [acex.webp](assets/acex.webp) | 766 B | Lossless VP8L (`-z 9 -metadata none`) |
| AVIF | [acex.avif](assets/acex.avif) | 2,553 B | Lossless AV1 (RGB 4:4:4, CICP `1/13/0`, `speed=0`) |
| PNG | [acex.png](assets/acex.png) | 3,861 B | 4-bit indexed + `None` filter + Zopfli `--i500` (3,783 B IDAT) |
| JPG | [acex.jpg](assets/acex.jpg) | 133,655 B | JPEG-1 Lossless sequential (SOF3, predictor 1; lossy DCT q1–100 all failed) |

## File Retention Policy

Each format keeps **at most one** finalized file—the smallest candidate passing every acceptance check:

```text
assets/
├── acex.svg
├── acex.png
├── acex.jpg
├── acex.webp
├── acex.avif
├── acex.jxl
├── acex.acex
└── … (added only once a qualifying candidate exists)
```

No intermediate artifacts, parameter variants, or "larger but visually identical" copies are kept. Standard formats progress through `SVG → PNG → JPG → WebP → AVIF → JXL → …`, alongside a custom `.acex` parameterized track. SVG serves as the geometric source and does not compete in the raster compression race.

## Experiment Log

The complete 10-round experiment archive (encoder versions, parameter sweeps, key findings, dual-path verification notes, and the logging template) lives in [docs/experiments.md](docs/experiments.md) (in Chinese). Append a full entry there whenever adding or superseding a final file.

## Next Directions

Current records stand at **203 B** for standard raster (JXL) and **12 B** for the custom track (ACEX v1). A natural next step is extending ACEX into a v2 supporting arbitrary canvas sizes, colors, and square layouts while keeping v1's 12 B benchmark and pixel-exact verification.

## Interactive Page

Visit [xhugoliu.github.io/acex](https://xhugoliu.github.io/acex/) online or open [index.html](index.html) directly in a browser to explore the image geometry and format comparisons.

## License

[MIT](./LICENSE)
