# 时间花园 · 资产许可登记

本文件记录项目中使用的第三方资产及其许可信息。

---

## 音频资产 (public/assets/audio/)

| 文件名 | 来源 | 许可 | 备注 |
|--------|------|------|------|
| rain.mp3 | 程序生成/CC0 | CC0 | 雨声环境音 |
| morning-birds.mp3 | 程序生成/CC0 | CC0 | 晨鸟环境音 |
| stream.mp3 | 程序生成/CC0 | CC0 | 溪流环境音 |
| wind.mp3 | 程序生成/CC0 | CC0 | 风声环境音 |
| night-forest.mp3 | 程序生成/CC0 | CC0 | 夜间森林环境音 |
| campfire.mp3 | 程序生成/CC0 | CC0 | 篝火环境音 |
| jungle-rain.mp3 | 程序生成/CC0 | CC0 | 丛林雨声环境音 |
| waterfall.mp3 | 程序生成/CC0 | CC0 | 瀑布环境音 |

> 交互音效（按钮点击、奖励、雕刻等）使用 Web Audio API 程序化合成，无外部音频文件。
> 实现位于 `src/utils/sfx.ts`。

## 图片资产 (public/assets/)

| 文件名 | 来源 | 许可 | 备注 |
|--------|------|------|------|
| bg-layer-far.png | 项目原创 | 内部使用 | 远景背景层 |
| bg-layer-mid.png | 项目原创 | 内部使用 | 中景背景层 |
| soil-texture.png | 项目原创 | 内部使用 | 土壤纹理 |
| wooden-fence.png | 项目原创 | 内部使用 | 木栅栏纹理 |
| gardener-character.png | 项目原创 | 内部使用 | 园丁角色精灵图 |
| crop-*.png (7 files) | 项目原创 | 内部使用 | 作物精灵图 |
| crops/ | 项目原创 | 内部使用 | 作物生长阶段精灵 |

## npm 依赖许可

| 包名 | 许可 | 用途 |
|------|------|------|
| react, react-dom | MIT | UI 框架 |
| three, @react-three/fiber, @react-three/drei | MIT | 3D 渲染 |
| @react-three/postprocessing | MIT | 3D 后处理特效 |
| zustand | MIT | 状态管理 |
| framer-motion | MIT | 弹性动画 |
| canvas-confetti | ISC | 纸屑庆祝特效 |
| react-router-dom | MIT | 路由管理 |
| vite | MIT | 构建工具 |
| typescript | Apache-2.0 | 类型检查 |

## 字体

- **Georgia** — 系统内置字体，无需额外许可
- **Noto Serif SC** (可选) — Google Fonts, SIL Open Font License

## 纸张纹理

- 使用 SVG `feTurbulence` 滤镜程序生成，无外部图像文件
- 定义位于 `src/styles/main.css` 的 `--paper-texture` CSS 变量

---

> 本项目为个人/学习用途。如有版权问题，请联系项目维护者。
