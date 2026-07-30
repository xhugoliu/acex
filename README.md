# acex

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
└── …（仅在该格式存在合格候选时加入）
```

不保留中间产物、仅参数不同的备选文件或“更大但看起来相同”的版本。格式优先级按 `SVG → PNG → JPG → WebP → AVIF → JXL → …` 逐步探索；SVG 是几何源，不参与位图压缩竞赛。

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

## 后续方向：`.acex` 自定义格式（设计草案，未实现）

标准 PNG 已被逐项证伪到 DEFLATE 地板：**3,861 B**。已验证的杠杆包括位深 2/4/8 与 4-bit 灰度、6 种调色板顺序、5 种滤波器加逐行自适应、Zopfli `--i500` 的迭代扫描（i50–i1500）以及 Adam7 隔行（反而 6,771 B）。PNG 强制的 zlib 包装（2 字节头 + 4 字节 Adler-32）也无法再降。JXL 已将标准位图记录降至 **203 B**，因此下面原先估计约 810 B 的 `.acex` 方案只保留为结构化编码草案，不再是体积领先方向。

### 想法

acex 图案具有完整的 **D4（8 重）对称**：横向、纵向镜像，两条对角线镜像，以及 90° 旋转。因此整张 1024² 图由 **1/8 的像素**（一个 fundamental domain）完全决定。一个自定义 `.acex` 格式只需存储这 1/8 像素，再由解码器按 D4 规则还原全图。

### 测得的下界（Zopfli `--i500` / 4-bit 打包）

| 存储方案 | 大小 | 说明 |
| --- | --- | --- |
| 当前 PNG | 3,861 B | 标准 DEFLATE 地板 |
| 存上半镜像（512 行，解码器做纵向镜像） | 1,957 B | 仅利用上下对称 |
| 存 D4 八分之一扇区（约 131,328 像素） | ~790 B | 1/8 像素 + 8 倍重建 |

预计整文件（扇区数据 + 极小头部）约 **~810 B**，约为当前 PNG 的 **1/4.7**。

### 设计草案

- **几何 / fundamental domain**：取 `{512 ≤ y ≤ x ≤ 1023}`（右下象限内、主对角线及其下方的三角），约 131,328 像素，按行主序存储。
- **D4 重建**：由三次反射从扇区生成全图——
  1. 主对角线转置 `(x, y) → (y, x)`：三角补全为整个右下象限；
  2. 垂直中线翻转 `x → 1023 − x`：补全左下象限（至此下半图完整）；
  3. 水平中线翻转 `y → 1023 − y`：补全上半图。

  对角线/中心点在多个对称下重合，写入相同值即可，不产生冲突。
- **文件布局（候选）**：`magic "ACEX"` + 版本 + `W`(2B) + `H`(2B) + 3 色 RGB 调色板（9B）+ DEFLATE/Zopfli 压缩的 4-bit 打包扇区数据。扇区像素数可由 `W/H` 推出，无需单独存储。
- **解码**：`inflate` → 4-bit 解包 → 上述三步 D4 展开 → 1024² 三色位图（可直接渲染，或再编码成 PNG 供标准工具查看）。
- **颜色**：仍为 `#AAA / #CCC / #EEE`，解码后逐像素与原图一致，满足现有“位图验收标准”。

### 取舍与短期不实现的原因

- 不是任何标准格式，标准图像工具无法直接打开/预览，需要自带解码器（可做成 JS 在 `index.html` 内渲染，或 CLI 输出 PNG）。
- 失去 PNG 的通用性：它是本项目“图片格式实验”里一条**独立的实验赛道**，而非 PNG 的替代；`assets/` 仍按“每种标准格式保留最小一份”的原则保留 PNG。
- JXL 已达到 203 B，`.acex` 的 ~810 B **研究价值大于实用价值**；若实现，必须以低于 203 B 为新目标才有体积意义。
- 若日后实现，扇区内部还可换用比 DEFLATE 更贴合几何的编码（沿对角线的游程或算术编码），理论下界比 790 B 更低。

### 验收（实现时）

解码重建的位图必须满足“位图验收标准”全部条款：1024²、仅 `#AAA / #CCC / #EEE`、严格四象限对称、与五方块旋转 45° 的构造逐像素一致、无模糊或杂色。验证方式与 PNG 一致：独立解码器逐像素比对参考图。

## 浏览页面

直接在浏览器打开 [index.html](index.html)，可查看图像构造和各格式的编码特点说明。
