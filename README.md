<a id="zh"></a>

# acex

<p align="center"><a href="#en">English</a></p>

一个 just for fun 的图片格式与压缩算法实验项目。

项目只研究一张刻意简化到近乎没有信息量的图：它能让 SVG、PNG、JPG、WebP 等格式的编码取舍更容易被观察和比较。项目名 `acex` 暗指图案的特性：由 **A / C / E** 三个灰阶颜色组成的 X。

## 图像定义

![acex：由三种灰阶构成的 X 图案](assets/acex.png)

位图原图尺寸为 `1024 × 1024 px`，它由下列几何规则精确构成：

- 整张画布填充 `#EEEEEE`；
- 以画布中心 `(512, 512)` 为中心，放置一个由五个等大正方形构成的十字；
- 每个正方形均为 `256 × 256 px`，即画布边长的四分之一；
- 中央正方形为 `#AAAAAA`，其余四个正方形为 `#CCCCCC`；
- 整个十字绕中心旋转 `45°`，得到最终的 X 图案。

矢量源文件是 [assets/acex.svg](assets/acex.svg)。它以原点为中心使用 `-2 -2 4 4` 的归一化 viewBox：每块为 `1 × 1`，中心为 `(0, 0)`；不声明固有宽高，可按使用场景任意缩放。导出位图时须显式指定 `1024 × 1024 px`，其视觉比例与位图原图一致。

## 位图验收标准

所有位图版本都必须满足以下条件；压缩率再高也不能突破这些边界：

| 项目 | 要求 |
| --- | --- |
| 尺寸 | 固定为 `1024 × 1024 px` |
| 颜色 | 只能出现 `#AAAAAA`、`#CCCCCC`、`#EEEEEE` 三种不透明颜色 |
| 边缘 | 不允许抗锯齿、模糊、色彩过渡或压缩产生的杂色 |
| 对称 | 图案必须严格四象限对称，中心与画布中心重合 |
| 构造 | 应与上述五个 `256 × 256 px` 方块旋转 `45°` 的结果一致 |

其中“边缘不模糊”意味着导出位图时应避免任何插值或抗锯齿；JPEG 这类有损格式只有在能满足三色与边缘标准时才可保留。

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

不保留中间产物、仅参数不同的备选文件或“更大但看起来相同”的版本。标准格式按 `SVG → PNG → JPG → WebP → AVIF → JXL → …` 逐步探索；另保留 `.acex` 这一自定义参数化赛道。SVG 是几何源，不参与位图压缩竞赛。

## 实验记录

每新增或替换一个最终文件，都应记录：

- 文件格式、编码器及其版本；
- 输入来源与尺寸；
- 所用压缩算法、颜色模式、量化/调色板策略及全部关键参数；
- 文件大小，以及是否替换了该格式已有的最小版本；
- 对上述位图验收标准的验证结果。

建议将记录追加在本文件的“实验日志”中。每一条记录均使用下列字段，可在“压缩算法与参数”和“验证”下保留多行内容，不因排版而省略关键细节：

```md
### 格式 / 实验名称

- 最终文件：
- 文件大小：
- 输入来源：
- 编码器与版本：
- 压缩算法与参数：
- 验证：
- 结论：
```

## 实验日志

### SVG / 首个最小化版本

- 最终文件：`assets/acex.svg`
- 文件大小：229 B（未压缩 SVG 文本，无末尾换行）
- 输入来源：项目定义的五方块 X；不以位图为中间输入。
- 编码器与版本：无。手写 SVG，未使用 SVG 优化器。
- 压缩算法与参数：
  - 移除缩进、换行以外的格式空白，并使用 SVG 路径相邻数值可省略分隔符的语法；
  - 颜色使用等价短写：`#EEEEEE → #eee`、`#CCCCCC → #ccc`、`#AAAAAA → #aaa`；
  - 背景和中心方块均用路径表达；四个浅灰方块由两个重叠的 `1 × 3`、`3 × 1` 矩形子路径表达；
  - 使用无固有尺寸的 `viewBox="-2 -2 4 4"`，每个方块为 `1 × 1`，围绕原点使用 `rotate(45)`；
  - 保留 `xmlns`，以确保文件作为独立 SVG 时具有正确的 XML 命名空间。
- 验证：
  - `xmllint --noout assets/acex.svg` 通过；
  - 背景、四个外侧方块和中心方块的相对比例分别为 `4 × 4`、`1 × 1`、`1 × 1`；
  - 图案以 `(0, 0)` 为中心旋转 45°，满足四象限对称；
  - 导出位图时必须显式指定 `1024 × 1024 px`，并按“位图验收标准”复验颜色与边缘。
- 结论：当前保留版本为 229 B；以 `gzip -9 -n` 传输时为 182 B。未移除 `xmlns`，因为节省约 35 B 不值得牺牲独立 SVG 兼容性。

### PNG / 未压缩基线（已替换）

- 最终文件：无；该候选未保留。
- 文件大小：1,049,844 B
- 输入来源：`/Users/xhugoliu/Pictures/xhugoliu.png` 的解码索引像素与调色板。
- 编码器与版本：Node.js 内置 `node:zlib`。
- 压缩算法与参数：8-bit 索引色 PNG；每行滤波器为 `None`（类型 0）；IDAT 使用 zlib/DEFLATE level 0，即仅存储块、不进行 LZ77 或 Huffman 压缩。
- 验证：生成脚本会断言输入为 1024²、非隔行的 8-bit 索引色 PNG，且调色板只包含并实际使用三种 ace 颜色；逐像素验证横向、纵向镜像对称。
- 结论：作为后续 PNG 压缩方案的无压缩对照基线；已被下列最小版本替换。

### PNG / zlib 无损压缩（已替换）

- 最终文件：`assets/acex.png`
- 文件大小：5,062 B（相较无压缩基线减少 99.52%）
- 输入来源：`/Users/xhugoliu/Pictures/xhugoliu.png` 的解码索引像素与调色板。
- 编码器与版本：Node.js 内置 `node:zlib`；运行 `node scripts/compress-png.mjs`。
- 压缩算法与参数：
  - 搜索 PNG 允许的 2-bit、4-bit、8-bit 索引深度，以及 4-bit 灰度；三色均能被 4-bit 灰度精确表示为样本 `10`、`12`、`14`；
  - 枚举索引 PNG 三色的 6 种调色板顺序，并联合搜索滤波器 `None`、`Sub`、`Up`、`Average`、`Paeth`、逐行自适应，zlib level 6/9 与默认、`FILTERED`、`RLE` 策略；共计 684 个候选；
  - 最小候选使用 4-bit 索引色（每字节两个像素）、每行 `None` 滤波器（类型 0）、zlib/DEFLATE level 9、默认策略、`windowBits=15`、`memLevel=9`；
  - IDAT 为 4,984 B，完整 PNG 为 5,062 B。
- 候选结果（每种编码族的最小 IDAT）：

  | 编码 | 调色板顺序 | 最优参数 | IDAT 大小 |
  | --- | --- | --- | ---: |
  | 索引 2-bit | `#EEE / #AAA / #CCC` | None / level 9 / FILTERED | 5,646 B |
  | 索引 4-bit | `#EEE / #CCC / #AAA` | None / level 9 / default | 4,984 B |
  | 索引 8-bit | `#EEE / #AAA / #CCC` | None / level 9 / default | 5,165 B |
  | 灰度 4-bit | 无 | None / level 9 / default | 6,720 B |
- 验证：压缩脚本在编码前逐像素验证三色调色板实际使用、横向与纵向镜像对称；输出由同一份解码索引像素写入，因此像素、尺寸与调色板不变。`file` 与 `sips` 均确认结果为 1024²、4-bit 索引色、非隔行 PNG。
- 结论：`None` 仍优于自适应滤波；虽然三色在语义上只需 2-bit，2-bit 打包后的字节模式不利于 DEFLATE，反而更大。4-bit 灰度可移除 `PLTE`，但其样本值模式同样压缩不佳。4-bit 调色板是当前编码器与图案下的最小候选，因此保留该版本。该版本 IDAT 为 4,984 B，已被下列 Zopfli 版本替换。

### PNG / Zopfli 无损压缩

- 最终文件：`assets/acex.png`
- 文件大小：3,861 B（相较 zlib 版本 5,062 B 减少 23.7%，相较无压缩基线减少 99.63%；IDAT 3,783 B）
- 输入来源：`/Users/xhugoliu/Pictures/xhugoliu.png` 的解码索引像素与调色板。
- 编码器与版本：Zopfli（`google/zopfli`，源码 `cc -O3` 编译），`node:zlib` 1.3.1 用于粗筛；运行 `node scripts/compress-png.mjs`。Zopfli 构建方式：`git clone --depth 1 https://github.com/google/zopfli && make zopfli`，置于 `$PATH` 或 `~/.local/bin/`（也可用 `ZOPFLI` 环境变量指定路径）；脚本找不到时自动回退到 `node:zlib` level 9。
- 压缩算法与参数：
  - 先用 `node:zlib` level 9 对 2/4/8-bit 索引（各 6 种调色板顺序）与 4-bit 灰度候选快速排序，取前 6；
  - 对这 6 个候选用 Zopfli `--zlib --i15` 精筛，再对最优者 `--i500` 定稿（`--i1000` 反而为 3,787 B，500 是该输入的峰值迭代）；
  - 最优为 4-bit 索引、调色板顺序 `#EEE / #CCC / #AAA`、逐行 `None` 滤波；IDAT = 3,783 B。
- 候选结果（每种编码族的最小 IDAT）：

  | 编码 | 调色板顺序 | 最优参数 | IDAT 大小 |
  | --- | --- | --- | ---: |
  | 索引 4-bit | `#EEE / #CCC / #AAA` | None / zopfli `--i500` | 3,783 B |
  | 索引 8-bit | `#EEE / #CCC / #AAA` | None / zopfli `--i500` | 4,130 B |
  | 索引 2-bit | `#EEE / #AAA / #CCC` | None / zopfli `--i15` | 4,266 B |
  | 灰度 4-bit | 无 | None / zopfli `--i100` | 5,265 B |
- 关键发现：
  - **zlib 与参考图之间约 22% 的差距来自 DEFLATE 编码器本身**：把参考图那份完全相同的 8-bit / `None` 滤波字节喂给 `node:zlib`（`level × memLevel × windowBits × strategy` 全扫），地板为 5,114 B；同一份字节 Zopfli 压到 4,130 B，与参考图的 4,156 B 基本吻合——说明参考图正是用类似 Zopfli 的最优 DEFLATE 编码器压成。zlib 1.3.1 的贪心匹配 + 次优 Huffman 在这种长游程、高度结构化的数据上系统性吃亏，无论怎么调参都追不上。
  - `None` 滤波在所有深度下都完胜其余四种滤波器与逐行自适应（次优单滤波器已从 ~5,600 B 起）；索引字节值集中（4-bit 下为 `0x00`–`0x22`）使未滤波流对 DEFLATE 最友好，因此逐行重新滤波反而有害。
  - 4-bit 优于 8-bit（字节量减半且仍利于 DEFLATE）；2-bit 字节模式不利；灰度 4-bit 字节值（`0xAA`–`0xEE`）分散，去掉 `PLTE` 省下的 21 B 远不抵 IDAT 的增长。
- 验证：独立解码器逐项复验——1024²、非隔行、4-bit 索引色；`PLTE` 恰为 `#AAA/#CCC/#EEE` 且实际使用 3 个索引；逐像素与参考图同色（diff = 0，故无模糊或杂色）；四象限镜像对称；chunk 序列仅 `IHDR/PLTE/IDAT/IEND`（无辅助块）。`file`、`sips` 均确认格式与尺寸。
- 结论：在标准 PNG（DEFLATE）框架内，Zopfli 是当前编码器与图案下的最小候选，3,861 B。要进一步压缩需离开标准 DEFLATE——例如利用图案的 8 重对称做自定义滤波以喂给 LZ77 更长的匹配，或转向非 PNG 的自定义格式。

### JPG / quality 1–100 全扫描（未保留）

- 最终文件：此有损分支无合格候选；后续 SOF3 无损分支的结论见下一条。
- 文件大小：无合格候选。最接近的候选为 58,235 B（quality 100），但不符合验收标准，不能作为最终文件保留。
- 输入来源：当前最终文件 `assets/acex.png`；不再依赖项目外的个人参考图片。
- 编码器与版本：macOS ImageIO 的 `sips-316`（macOS 26.5.2 / 25F84）。
- 压缩算法与参数：运行 `node scripts/test-jpeg.mjs`；对 quality `1` 至 `100` 的每个整数执行 `sips -s format jpeg -s formatOptions <quality>`。脚本将每个 JPEG 解码为 24-bit BMP，并对照解析后的索引色 PNG 逐像素比较；临时文件仅写入系统临时目录并在结束时清除。可用 `ACEX_JPEG_QUALITIES=90,95,100` 缩小为指定质量的快速复验。
- 验证：脚本先确认参考 PNG 为 1024²、非隔行索引色，调色板恰为三种 ace 灰阶、实际使用三色且横纵镜像对称；随后确认 JPEG 是 1024²、8-bit、三分量图像。quality `1`–`100` 无一通过逐像素比对。最接近的 quality `100` 仍有 4,812 / 1,048,576 个像素不同，最大单通道误差为 1，解码后出现 9 种灰阶而非规定的 3 种。
- 结论：本轮 DCT 有损 JPG 实验被严格验收标准否决。quality 100 即使只产生 ±1 的灰阶偏差，仍违反“三色、无杂色”的边界，且文件还比 PNG 大约 15 倍；因此不保留这个分支的候选。这不是对所有 JPEG 编码器的数学性断言；后续无损分支正是该保留条件下的可行解。

### JPG / Lossless sequential（SOF3）

- 最终文件：`assets/acex.jpg`
- 文件大小：133,655 B（约为 `assets/acex.png` 的 34.6 倍）。
- 输入来源：当前最终文件 `assets/acex.png` 的灰阶索引像素；不依赖项目外的参考图。
- 编码器与版本：项目内 Node.js 脚本；运行 `node scripts/create-lossless-jpeg.mjs`。
- 压缩算法与参数：JPEG-1 Lossless sequential（SOF3），8-bit 单灰阶分量、point transform = 0；扫描 predictor 1–7，使用仅包含实际差值类别的 canonical Huffman 表，类别 0 取得 1-bit 码。候选大小依次为 predictor 1: 133,655 B、2: 133,655 B、3: 133,662 B、4: 136,172 B、5: 136,179 B、6: 136,179 B、7: 134,743 B；并列最小值固定选择 predictor 1。
- 验证：生成脚本会重新解析 SOF3 熵流、按 predictor 还原像素，并与输入 PNG 的灰阶样本逐字节比较。随后运行 `ACEX_JPEG_INPUT=assets/acex.jpg node scripts/test-jpeg.mjs`，通过 macOS ImageIO（`sips`）解码为 24-bit BMP 后逐像素复验：1024²、diff = 0、仅 3 种颜色。`sips --verify` 通过并报告为 1024²、单分量 JPEG；脚本解析 SOF3 frame 后确认其精度为 8-bit。
- 结论：这是第一个满足全部位图验收标准的 JPG，因此按文件保留原则取代“无 JPG”的临时状态。它并不比 PNG 小，研究意义在于证明 JPEG-1 的无损预测模式可精确承载 acex；SOF3 不属于常见的 DCT baseline JPEG，使用方须确认解码器支持该模式。

### WebP / VP8L 无损压缩

- 最终文件：`assets/acex.webp`
- 文件大小：766 B（比 `assets/acex.png` 小 80.2%，约为其 1/5）。
- 输入来源：当前最终文件 `assets/acex.png` 的索引像素；并同时测试由同一像素生成的单通道 PGM 输入。
- 编码器与版本：libwebp `cwebp` / `dwebp` 1.6.0；运行 `node scripts/compress-webp.mjs`。macOS 上可用 `brew install webp` 安装。
- 压缩算法与参数：无损 VP8L，移除元数据（`-metadata none`）。对两种等价输入各扫描 45 组参数：lossless preset `-z 0` 至 `-z 9`，以及 `-lossless -m 0` 至 `-m 6` 与 `-q 0/25/50/75/100` 的组合，共 90 个候选。最小值为索引 PNG 输入下的 `-z 9`（等价于本次扫描中的 `-lossless -m 6 -q 100`），PGM 输入得到同样的 766 B，按搜索顺序保留前者。
- 验证：脚本先确认输入 PNG 为 1024²、4-bit 索引色且调色板恰为三种 ace 灰阶；每个候选均由 `dwebp` 解码为 24-bit BMP，并逐像素与参考 RGB 比较。最终文件再由 macOS ImageIO（`sips`）解码并做同一比较，两个路径均为 diff = 0、仅 3 色。`webpinfo assets/acex.webp` 确认为无 alpha、无动画、单一 `VP8L` chunk（754 B payload）。
- 结论：WebP 在 VP8L 赛道中保留最小合格版本，且无需牺牲颜色或边缘。后续 JXL 实验已将标准位图记录推进到 203 B。

### AVIF / AV1 无损压缩

- 最终文件：`assets/acex.avif`
- 文件大小：2,553 B（比 `assets/acex.png` 小 33.9%，但约为 `assets/acex.webp` 的 3.3 倍）。
- 输入来源：当前最终文件 `assets/acex.png` 的索引像素；并同时测试了由同一像素生成的 8-bit 灰阶 PNG。
- 编码器与版本：libavif `avifenc` / `avifdec` 1.4.2，使用 aom 3.14.1 编码、dav1d 1.5.4 解码；运行 `node scripts/compress-avif.mjs`。macOS 上可用 `brew install libavif` 安装。
- 压缩算法与参数：AV1 无损 AVIF（`--lossless --depth 8 --range full --jobs 1`），扫描 RGB 4:4:4 与灰阶 4:0:0 两种像素表示、encoder default / CICP `1/13/0` / `1/13/1` / unspecified 四种色彩信令，以及 speed `0` 至 `10`，共 88 个候选。最小合格候选为 RGB 4:4:4、CICP `1/13/0`（BT.709 primaries、sRGB transfer、identity matrix）、speed `0`；同一信令下 speed 1–10 均更大（3,129 B 至 44,318 B）。
- 验证：每个候选先经 `avifdec` 解为 PNG，再转换为 24-bit BMP 后逐像素比较；候选筛选同时要求 macOS ImageIO（`sips`）直接解码为 BMP 时也得到 diff = 0、仅 3 色。该双重条件会排除虽然 `avifdec` 无损、但在 ImageIO 的 YUV→RGB 舍入下偏离 1 个通道值的色彩信令组合。最终文件经两条路径均为 1024²、diff = 0、三色；`avifdec --info` 确认为 8-bit、full-range、YUV444、无 alpha、无元数据、CICP `1/13/0`。
- 结论：AVIF 是合格的无损标准格式并优于 PNG，但不及 766 B 的 WebP VP8L；因此保留为 AVIF 赛道的最小版本。后续 JXL 实验进一步将标准位图记录推进到 203 B。

### JXL / JPEG XL 无损压缩

- 最终文件：`assets/acex.jxl`
- 文件大小：203 B（比 `assets/acex.png` 小 94.7%，比 `assets/acex.webp` 小 73.5%，也比 229 B 的 SVG 几何源少 26 B）。
- 输入来源：当前最终文件 `assets/acex.png` 的索引像素；脚本在内存中复原 RGB 后另写入等价的 8-bit 单通道灰阶 PGM，两个输入均参与搜索。
- 编码器与版本：libjxl `cjxl` / `djxl` 0.12.0；运行 `node scripts/compress-jxl.mjs`。macOS 上可用 `brew install jpeg-xl` 安装。
- 压缩算法与参数：JPEG XL 数学无损（`--distance=0 --num_threads=1`）。枚举索引 PNG 与灰阶 PGM、原始 codestream 与 ISO 容器、`--modular=0/1`、effort `1` 至 `11`，共 88 个候选。最小合格候选为灰阶 PGM、原始 codestream、`--effort=11 --modular=0 --container=0 --allow_expert_options`，203 B；对这一输入显式传入 `--modular=1` 产生相同的 203 B 码流，脚本按搜索顺序保留前者。
- 验证：每个候选均经 `djxl` 解为 PNG、再转 24-bit BMP 逐像素比对；候选还必须由 macOS ImageIO（`sips`）直接解码为 BMP 且同样通过。最终文件两条路径均为 `1024 × 1024`、diff = 0、仅 3 色。`sips --verify` 通过；`jxlinfo` 确认为无 alpha、无动画、8-bit Grayscale 的 JPEG XL codestream。
- 结论：JXL 以 203 B 成为当前最小的标准位图版本，并首次低于 SVG 文件体积；它仍可被标准 JXL 解码器还原为完全相同的三色像素。

### ACEX / 参数化无损 v1（自定义格式）

- 最终文件：`assets/acex.acex`
- 文件大小：12 B（比 203 B 的 JXL 少 94.1%，比 3,861 B 的 PNG 少 99.7%）。
- 输入来源：当前最终文件 `assets/acex.png`；只在输入精确匹配 v1 的“五个等大方块、45°、三档灰阶”构造时才输出文件。
- 编码器与版本：项目内 Node.js 编码器 / 解码器；运行 `node scripts/create-acex.mjs`、`node scripts/test-acex.mjs`。解码为普通 PNG：`node scripts/decode-acex.mjs assets/acex.acex /tmp/acex.png`。
- 文件布局：

  | 字节 | 内容 |
  | --- | --- |
  | `0–3` | magic：ASCII `ACEX` |
  | `4` | 版本：`1` |
  | `5–6` | 画布边长：16-bit big-endian `1024` |
  | `7–8` | 方块边长：16-bit big-endian `256`（v1 强制画布为其四倍） |
  | `9–11` | 深、中、浅三档不透明灰阶：`AA / CC / EE` |

- 压缩算法与参数：不存储像素。解码器在变换坐标 `u = x + y`、`v = x − y` 中构造中心方块和四个外侧方块；半径为 `round(tile × √2 / 2)`，本图为 `181`，其余像素填充浅灰背景。该整数规则逐像素复现现有 PNG 的无抗锯齿边界。
- 验证：编码前解析 4-bit 索引 PNG，要求实际使用三种灰阶；编码阶段从 12 B 重新渲染 RGB 并对参考图逐像素比较。`node scripts/test-acex.mjs` 还会运行 CLI 解码器生成 PNG，再交由 macOS ImageIO 解码为 BMP 复验；两条路径均为 `1024 × 1024`、diff = 0、仅 3 色。
- 结论：ACEX v1 是针对本项目图案的可参数化、严格无损专用格式，首次将文件降至 12 B。它不是通用或标准图像格式，必须由项目附带的解码器读取，因而不替代 JXL、PNG 等标准格式。

## 后续方向

标准位图的当前记录是 JXL 的 **203 B**；自定义赛道的当前记录是 ACEX v1 的 **12 B**。若继续推进，合理切口是把 ACEX 扩展为可表达更多画布尺寸、颜色和方块布局的 v2，同时维持 v1 的 12 B 基准与逐像素验收。

## 浏览页面

在线访问 [xhugoliu.github.io/acex](https://xhugoliu.github.io/acex/)，或直接在浏览器打开本地 [index.html](index.html)，可查看图像构造和各格式的编码特点说明。

## 许可证

[MIT](./LICENSE)

---

<a id="en"></a>

# acex

<p align="center"><a href="#zh">简体中文</a></p>

A just-for-fun experiment in image formats and compression algorithms.

This project studies a single image stripped down to almost zero entropy so that encoding trade-offs across SVG, PNG, JPG, WebP, AVIF, JXL, and custom formats stand out clearly. The name `acex` alludes to the image itself: an **X** formed from three grayscale values — **A / C / E**.

## Image Definition

![acex: an X pattern formed from three shades of gray](assets/acex.png)

The raster reference is `1024 × 1024 px`, constructed by exact geometric rules:

- Fill the entire canvas with `#EEEEEE`;
- Place a cross of five equal squares centered at `(512, 512)`;
- Each square is `256 × 256 px` (one quarter of the canvas side);
- The center square is `#AAAAAA` and the outer four squares are `#CCCCCC`;
- Rotate the entire cross by `45°` around the center to form the final X.

The vector source is [assets/acex.svg](assets/acex.svg). It uses a normalized origin-centered viewBox `-2 -2 4 4` (each tile is `1 × 1`, centered at `(0, 0)`) with no intrinsic width/height so it scales freely. When rasterizing, explicitly specify `1024 × 1024 px` to match the raster reference.

## Raster Acceptance Criteria

Every raster candidate must satisfy all of the following rules—no compression ratio justifies breaking them:

| Criterion | Requirement |
| --- | --- |
| Dimensions | Strictly `1024 × 1024 px` |
| Colors | Only opaque `#AAAAAA`, `#CCCCCC`, and `#EEEEEE` |
| Edges | No anti-aliasing, blur, color gradients, or compression artifacts |
| Symmetry | Strictly four-quadrant symmetric, centered on the canvas |
| Geometry | Matches the exact five `256 × 256 px` squares rotated by `45°` |

"No edge blur" prohibits interpolation or anti-aliasing on raster export; lossy formats like JPEG are only accepted if they meet the exact 3-color and crisp-edge rules.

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

No intermediate artifacts, parameter variants, or "larger but visually identical" copies are kept. Standard formats progress through `SVG → PNG → JPG → WebP → AVIF → JXL → …`, alongside a custom parameterized `.acex` track. SVG serves as the geometric source and does not compete in the raster compression race.

## Logging Format

Every newly added or replaced file records:

- Format, encoder, and exact version;
- Input source and dimensions;
- Compression algorithm, color mode, quantization/palette choices, and all key parameters;
- Byte size and whether it supersedes a previous smallest file for that format;
- Verification results against the raster acceptance criteria above.

Entries are appended to the Experiment Log below using this template without omitting technical details:

```md
### Format / Experiment Name

- Final file:
- File size:
- Input source:
- Encoder & version:
- Algorithm & parameters:
- Verification:
- Conclusion:
```

## Experiment Log

### SVG / Initial Minimized Version

- Final file: `assets/acex.svg`
- File size: 229 B (uncompressed SVG text, no trailing newline)
- Input source: The five-square X definition directly; no raster intermediate.
- Encoder & version: None. Hand-written SVG without an SVG optimizer.
- Algorithm & parameters:
  - Stripped formatting whitespace and used SVG path adjacent-number separator elision;
  - Short hex color equivalents: `#EEEEEE → #eee`, `#CCCCCC → #ccc`, `#AAAAAA → #aaa`;
  - Background and center square encoded as paths; the four `#ccc` squares encoded as two overlapping `1 × 3` and `3 × 1` rectangle subpaths;
  - Intrinsic-size-free `viewBox="-2 -2 4 4"`, `1 × 1` tiles, rotated via `rotate(45)` around the origin;
  - Retained `xmlns` for standalone SVG XML validity.
- Verification:
  - Passed `xmllint --noout assets/acex.svg`;
  - Relative proportions for background, outer squares, and center square are `4 × 4`, `1 × 1`, and `1 × 1`;
  - Rotated `45°` around `(0, 0)` with exact four-quadrant symmetry;
  - Raster exports must specify `1024 × 1024 px` explicitly and pass the raster acceptance checks.
- Conclusion: Kept at 229 B (`182 B` under `gzip -9 -n`). Kept `xmlns` because saving ~35 B is not worth breaking standalone SVG viewers.

### PNG / Uncompressed Baseline (Superseded)

- Final file: None; not retained.
- File size: 1,049,844 B
- Input source: Decoded indexed pixels and palette from `/Users/xhugoliu/Pictures/xhugoliu.png`.
- Encoder & version: Node.js built-in `node:zlib`.
- Algorithm & parameters: 8-bit indexed PNG, `None` filter (type 0) per row, zlib/DEFLATE level 0 (stored blocks only, no LZ77 or Huffman compression).
- Verification: Generator asserts 1024², non-interlaced 8-bit indexed PNG using strictly the three ace colors, with pixel-by-pixel horizontal and vertical mirror symmetry.
- Conclusion: Serves as the uncompressed baseline; superseded by the minimized PNG versions below.

### PNG / zlib Lossless Compression (Superseded)

- Final file: `assets/acex.png`
- File size: 5,062 B (99.52% smaller than the uncompressed baseline)
- Input source: Decoded indexed pixels and palette from `/Users/xhugoliu/Pictures/xhugoliu.png`.
- Encoder & version: Node.js built-in `node:zlib`; run via `node scripts/compress-png.mjs`.
- Algorithm & parameters:
  - Searched 2-bit, 4-bit, and 8-bit indexed PNG depths plus 4-bit grayscale (exact 4-bit samples `10`, `12`, `14`);
  - Enumerated all 6 palette permutations for the 3 colors across `None`, `Sub`, `Up`, `Average`, `Paeth`, and per-row adaptive filters, zlib levels 6/9, and default/`FILTERED`/`RLE` strategies (684 candidates total);
  - Best candidate: 4-bit indexed (2 pixels/byte), `None` filter (type 0), zlib/DEFLATE level 9, default strategy, `windowBits=15`, `memLevel=9`;
  - IDAT: 4,984 B; complete PNG: 5,062 B.
- Candidate summary (smallest IDAT per encoding family):

  | Encoding | Palette Order | Best Parameters | IDAT Size |
  | --- | --- | --- | ---: |
  | Indexed 2-bit | `#EEE / #AAA / #CCC` | None / level 9 / FILTERED | 5,646 B |
  | Indexed 4-bit | `#EEE / #CCC / #AAA` | None / level 9 / default | 4,984 B |
  | Indexed 8-bit | `#EEE / #AAA / #CCC` | None / level 9 / default | 5,165 B |
  | Grayscale 4-bit | None | None / level 9 / default | 6,720 B |
- Verification: Verified 3-color palette usage and mirror symmetry pixel by pixel before encoding; wrote from the exact decoded indexed buffer. Confirmed as 1024², 4-bit indexed, non-interlaced PNG by `file` and `sips`.
- Conclusion: `None` beats adaptive filtering; 2-bit bit-packing produces byte patterns less friendly to DEFLATE; 4-bit grayscale drops `PLTE` but compresses worse. 4-bit indexed (4,984 B IDAT) was superseded by the Zopfli run below.

### PNG / Zopfli Lossless Compression

- Final file: `assets/acex.png`
- File size: 3,861 B (23.7% smaller than zlib's 5,062 B; 99.63% smaller than the uncompressed baseline; IDAT: 3,783 B)
- Input source: Decoded indexed pixels and palette from `/Users/xhugoliu/Pictures/xhugoliu.png`.
- Encoder & version: Zopfli (`google/zopfli`, compiled from source with `cc -O3`), with `node:zlib` 1.3.1 for coarse ranking; run via `node scripts/compress-png.mjs`. Build Zopfli with `git clone --depth 1 https://github.com/google/zopfli && make zopfli` and place on `$PATH` or `~/.local/bin/` (or set `ZOPFLI`); falls back to `node:zlib` level 9 if absent.
- Algorithm & parameters:
  - Coarse-ranked 2/4/8-bit indexed (6 palette orders each) and 4-bit grayscale with `node:zlib` level 9, taking the top 6;
  - Refined the top 6 with Zopfli `--zlib --i15`, then finalized the winner at `--i500` (`--i1000` regressed to 3,787 B, making 500 the sweet spot for this input);
  - Winner: 4-bit indexed, palette `#EEE / #CCC / #AAA`, per-row `None` filter; IDAT = 3,783 B.
- Candidate summary (smallest IDAT per encoding family):

  | Encoding | Palette Order | Best Parameters | IDAT Size |
  | --- | --- | --- | ---: |
  | Indexed 4-bit | `#EEE / #CCC / #AAA` | None / zopfli `--i500` | 3,783 B |
  | Indexed 8-bit | `#EEE / #CCC / #AAA` | None / zopfli `--i500` | 4,130 B |
  | Indexed 2-bit | `#EEE / #AAA / #CCC` | None / zopfli `--i15` | 4,266 B |
  | Grayscale 4-bit | None | None / zopfli `--i100` | 5,265 B |
- Key findings:
  - **The ~22% gap between zlib and the reference image comes from the DEFLATE encoder itself**: feeding the exact same 8-bit / `None`-filtered bytes into an exhaustive `node:zlib` sweep (`level × memLevel × windowBits × strategy`) bottoms out at 5,114 B, whereas Zopfli compresses those same bytes to 4,130 B (closely matching the reference's 4,156 B). zlib 1.3.1's greedy matching and suboptimal Huffman coding systematically lag on long-run, highly structured streams regardless of parameter tuning.
  - `None` filtering beats every other PNG filter and per-row adaptive filtering across all bit depths (the runner-up single filter starts at ~5,600 B); compact indexed byte values (`0x00`–`0x22` in 4-bit mode) are already DEFLATE-friendly.
  - 4-bit beats 8-bit (halving raw bytes while staying DEFLATE-friendly); 2-bit packing hurts compressibility; 4-bit grayscale bytes (`0xAA`–`0xEE`) scatter across values, and saving the 21 B `PLTE` chunk never offsets the larger IDAT.
- Verification: Independently decoded and verified: 1024², non-interlaced, 4-bit indexed; `PLTE` contains strictly `#AAA/#CCC/#EEE` with all 3 used; pixel-exact match against the reference (`diff = 0`); four-quadrant mirror symmetry; chunks restricted to `IHDR/PLTE/IDAT/IEND` (no ancillary chunks). Confirmed by `file` and `sips`.
- Conclusion: Within standard PNG (DEFLATE), Zopfli yields the smallest result at 3,861 B. Compressing further requires moving beyond standard DEFLATE (e.g., exploiting 8-fold symmetry or using non-PNG formats).

### JPG / Quality 1–100 Full Sweep (Not Retained)

- Final file: None for the lossy branch; see the SOF3 lossless branch below.
- File size: No qualifying candidate. Closest candidate was 58,235 B (quality 100), rejected for failing acceptance criteria.
- Input source: Current `assets/acex.png` (no longer dependent on any external reference file).
- Encoder & version: macOS ImageIO `sips-316` (macOS 26.5.2 / 25F84).
- Algorithm & parameters: Run `node scripts/test-jpeg.mjs`, invoking `sips -s format jpeg -s formatOptions <quality>` for every integer quality `1`–`100`. Decodes each JPEG to 24-bit BMP in a temp directory and compares pixel-by-pixel against the parsed PNG (`ACEX_JPEG_QUALITIES=90,95,100` for quick targeted retests).
- Verification: Confirmed reference PNG properties first, then verified every JPEG was 1024², 8-bit, 3-component. Zero candidates across `1`–`100` passed exact pixel comparison; even quality `100` had 4,812 / 1,048,576 differing pixels (max channel error = 1, yielding 9 distinct grays instead of 3).
- Conclusion: Lossy DCT JPEG fails the strict 3-color, artifact-free boundary even at quality 100 while being ~15× larger than PNG. Not retained; the lossless JPEG branch below provides the qualifying JPEG solution.

### JPG / Lossless Sequential (SOF3)

- Final file: `assets/acex.jpg`
- File size: 133,655 B (~34.6× larger than `assets/acex.png`).
- Input source: Grayscale indexed pixels from `assets/acex.png`.
- Encoder & version: In-repo Node.js script; run `node scripts/create-lossless-jpeg.mjs`.
- Algorithm & parameters: JPEG-1 Lossless sequential (SOF3), 8-bit single grayscale component, point transform = 0; swept predictors 1–7 with a canonical Huffman table limited to observed difference categories (category 0 gets a 1-bit code). Sizes: predictor 1: 133,655 B, 2: 133,655 B, 3: 133,662 B, 4: 136,172 B, 5: 136,179 B, 6: 136,179 B, 7: 134,743 B; tie broken deterministically to predictor 1.
- Verification: Generator re-parses the SOF3 entropy stream, reconstructs pixels via the predictor, and verifies byte-for-byte against PNG grayscale samples. Further checked via `ACEX_JPEG_INPUT=assets/acex.jpg node scripts/test-jpeg.mjs` decoding with macOS ImageIO (`sips`) to 24-bit BMP: 1024², `diff = 0`, 3 colors only. `sips --verify` passes (1024², 1-component JPEG); SOF3 frame parser confirms 8-bit precision.
- Conclusion: First JPG passing all raster acceptance criteria, retained per the policy. Larger than PNG, demonstrating JPEG-1 lossless predictive coding can store `acex` exactly; note that SOF3 is not baseline DCT JPEG and requires a decoder supporting lossless JPEG.

### WebP / VP8L Lossless Compression

- Final file: `assets/acex.webp`
- File size: 766 B (80.2% smaller than `assets/acex.png`, roughly 1/5 the size).
- Input source: Indexed pixels from `assets/acex.png`, alongside an equivalent single-channel PGM input.
- Encoder & version: libwebp `cwebp` / `dwebp` 1.6.0; run `node scripts/compress-webp.mjs` (install via `brew install webp` on macOS).
- Algorithm & parameters: Lossless VP8L with metadata stripped (`-metadata none`). Swept 45 parameter sets per input: lossless presets `-z 0`–`-z 9` plus `-lossless -m 0`–`-m 6` × `-q 0/25/50/75/100` (90 candidates total). Winner: indexed PNG input with `-z 9` (equivalent to `-lossless -m 6 -q 100` here); PGM tied at 766 B, keeping the first in search order.
- Verification: Confirmed reference PNG properties, decoded every candidate with `dwebp` to 24-bit BMP for exact RGB comparison, and independently decoded the winner with macOS ImageIO (`sips`): `diff = 0`, 3 colors on both paths. `webpinfo assets/acex.webp` confirms no alpha, no animation, single `VP8L` chunk (754 B payload).
- Conclusion: Retains the smallest qualifying WebP VP8L file without compromising edges or colors. Subsequent JXL experiments lowered the standard raster record to 203 B.

### AVIF / AV1 Lossless Compression

- Final file: `assets/acex.avif`
- File size: 2,553 B (33.9% smaller than `assets/acex.png`, ~3.3× larger than `assets/acex.webp`).
- Input source: Indexed pixels from `assets/acex.png`, alongside an equivalent 8-bit grayscale PNG.
- Encoder & version: libavif `avifenc` / `avifdec` 1.4.2 (aom 3.14.1 encoder, dav1d 1.5.4 decoder); run `node scripts/compress-avif.mjs` (install via `brew install libavif` on macOS).
- Algorithm & parameters: Lossless AV1 AVIF (`--lossless --depth 8 --range full --jobs 1`), sweeping RGB 4:4:4 vs. grayscale 4:0:0, four color-signaling modes (encoder default / CICP `1/13/0` / `1/13/1` / unspecified), and speed `0`–`10` (88 candidates total). Best qualifying candidate: RGB 4:4:4, CICP `1/13/0` (BT.709 primaries, sRGB transfer, identity matrix), speed `0` (speeds 1–10 ranged from 3,129 B to 44,318 B under the same signaling).
- Verification: Decoded every candidate through both `avifdec` → PNG → 24-bit BMP and directly via macOS ImageIO (`sips`) → BMP, requiring `diff = 0` and 3 colors on both paths (filtering out CICP choices that drift by ±1 channel value under ImageIO YUV→RGB rounding). `avifdec --info` confirms 8-bit, full-range, YUV444, no alpha, no metadata, CICP `1/13/0`.
- Conclusion: Valid lossless standard format beating PNG, though larger than 766 B WebP VP8L; retained as the smallest AVIF candidate. Subsequent JXL experiments lowered the standard raster record to 203 B.

### JXL / JPEG XL Lossless Compression

- Final file: `assets/acex.jxl`
- File size: 203 B (94.7% smaller than `assets/acex.png`, 73.5% smaller than `assets/acex.webp`, and 26 B smaller than the 229 B SVG source).
- Input source: Indexed pixels from `assets/acex.png`, plus an equivalent in-memory 8-bit single-channel grayscale PGM.
- Encoder & version: libjxl `cjxl` / `djxl` 0.12.0; run `node scripts/compress-jxl.mjs` (install via `brew install jpeg-xl` on macOS).
- Algorithm & parameters: Mathematically lossless JPEG XL (`--distance=0 --num_threads=1`). Swept indexed PNG vs. grayscale PGM, bare codestream vs. ISO container, `--modular=0/1`, and effort `1`–`11` (88 candidates total). Winner: grayscale PGM, bare codestream, `--effort=11 --modular=0 --container=0 --allow_expert_options` at 203 B (`--modular=1` produced an identical 203 B codestream; first in search order retained).
- Verification: Verified every candidate through both `djxl` → PNG → 24-bit BMP and direct macOS ImageIO (`sips`) → BMP: `1024 × 1024`, `diff = 0`, 3 colors only. `sips --verify` passes; `jxlinfo` confirms an 8-bit Grayscale JPEG XL codestream with no alpha and no animation.
- Conclusion: At 203 B, JXL sets the smallest standard raster record—even beating the SVG source—while decoding losslessly with standard JXL decoders to the exact three-color pixels.

### ACEX / Parameterized Lossless v1 (Custom Format)

- Final file: `assets/acex.acex`
- File size: 12 B (94.1% smaller than 203 B JXL; 99.7% smaller than 3,861 B PNG).
- Input source: Current `assets/acex.png`; emitted only when the input matches v1's exact "five equal squares, 45°, three gray shades" construction.
- Encoder & version: In-repo Node.js encoder/decoder; run `node scripts/create-acex.mjs` and `node scripts/test-acex.mjs`. Decode to standard PNG with `node scripts/decode-acex.mjs assets/acex.acex /tmp/acex.png`.
- Binary layout:

  | Bytes | Field |
  | --- | --- |
  | `0–3` | Magic: ASCII `ACEX` |
  | `4` | Version: `1` |
  | `5–6` | Canvas side: 16-bit big-endian `1024` |
  | `7–8` | Tile side: 16-bit big-endian `256` (v1 requires canvas = 4× tile) |
  | `9–11` | Dark, mid, light opaque grays: `AA / CC / EE` |

- Algorithm & parameters: Stores zero pixel data. The decoder reconstructs the center and outer squares in rotated coordinates `u = x + y`, `v = x − y` with radius `round(tile × √2 / 2)` (`181` here), filling the remaining pixels with the light gray background. This integer rule reproduces the crisp, un-antialiased PNG boundaries pixel for pixel.
- Verification: Parses the 4-bit indexed PNG prior to encoding, checks 3-color usage, re-renders RGB from the 12 B file, and compares pixel by pixel against the reference. `node scripts/test-acex.mjs` also runs the CLI decoder to PNG and re-verifies via macOS ImageIO → BMP (`1024 × 1024`, `diff = 0`, 3 colors on both paths).
- Conclusion: ACEX v1 is a parameterized, strictly lossless domain-specific format bringing the representation down to 12 B. Because it is a custom format requiring the project decoder, it complements rather than replaces standard formats like JXL and PNG.

## Next Directions

Current records stand at **203 B** for standard raster (JXL) and **12 B** for the custom track (ACEX v1). A natural next step is extending ACEX into a v2 supporting arbitrary canvas sizes, colors, and square layouts while keeping v1's 12 B benchmark and pixel-exact verification.

## Interactive Page

Visit [xhugoliu.github.io/acex](https://xhugoliu.github.io/acex/) online or open [index.html](index.html) directly in a browser to explore the image geometry and format comparisons.

## License

[MIT](./LICENSE)
