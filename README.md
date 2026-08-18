# 🌱 时间花园 · Time Garden

> 专注种花，收获时间铅笔 —— 一款融合番茄钟与种植养成的跨平台桌面 / Web 应用。

时间花园把「专注」变成一座可以亲手耕耘的小花园。每完成一次番茄钟，土壤里就会有一颗种子悄悄发芽；积累的专注时间会化作时间铅笔，用来雕刻属于你的植物图鉴。水彩手账 × 马卡龙配色的视觉风格，让每一次打开都像翻开一本会呼吸的植物学日记。

![tech](https://img.shields.io/badge/React-18-61dafb?logo=react&logoColor=white)
![tech](https://img.shields.io/badge/Electron-43-47848F?logo=electron&logoColor=white)
![tech](https://img.shields.io/badge/Three.js-0.170-000000?logo=threedotjs&logoColor=white)
![tech](https://img.shields.io/badge/TypeScript-5.6-3178C6?logo=typescript&logoColor=white)
![tech](https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white)

## ✨ 特性

- 🍅 **番茄钟专注**：可配置时长的专注 / 短休 / 长休循环，温和的提醒与环境音
- 🌻 **花园种植**：多种作物（仙人掌、樱花、玫瑰、向日葵、郁金香……），每个作物都有种子 → 发芽 → 生长 → 成熟的完整阶段
- ✏️ **时间铅笔雕刻**：用积累的专注时间在图鉴上雕刻植物，留下专属作品
- 🛒 **市场与商店**：时间铅笔作为货币，购买种子、装饰与稀有物品
- 🏆 **成就系统**：追踪专注天数、连续记录与种植里程碑
- 👥 **社交庭院**（可选）：查看好友的花园与专注动态
- 🎨 **水彩手账风格**：SVG 纸张纹理、马卡龙配色、framer-motion 弹簧微交互
- 🔊 **程序化音效**：按钮、奖励、雕刻等音效由 Web Audio API 合成，附带多套自然环境音（雨声、晨鸟、溪流、篝火……）
- 🖥️ **跨平台**：Web 端可部署到 Vercel；桌面端由 Electron 打包为 Windows 安装包

## 🧱 技术栈

| 分类 | 选型 |
| --- | --- |
| UI 框架 | React 18 + TypeScript |
| 3D 渲染 | Three.js · @react-three/fiber · @react-three/drei · @react-three/postprocessing |
| 状态管理 | Zustand |
| 路由 | React Router v6 |
| 动画 | Framer Motion |
| 庆祝特效 | canvas-confetti |
| 构建工具 | Vite 5 |
| 桌面壳 | Electron 43 + electron-builder |

## 🚀 快速开始

### 环境要求

- Node.js ≥ 18
- npm ≥ 9

### 安装与运行（Web 开发模式）

```bash
npm install
npm run dev
```

浏览器打开终端中提示的地址（默认 http://localhost:5173）。

### 桌面端开发

```bash
npm run electron:dev
```

会同时启动 Vite 开发服务器和 Electron 窗口。

### 构建生产版本

```bash
# Web 产物 → dist/
npm run build

# Electron Windows 安装包 → dist-electron/
npm run electron:build
```

### 预览构建结果

```bash
npm run preview
```

## 📁 目录结构

```
time-garden-react/
├── electron/            # Electron 主进程
├── public/
│   ├── assets/          # 音频、图片、纹理
│   ├── icons/           # 应用图标
│   ├── images/          # 静态图片
│   └── models/          # 3D 模型
├── src/
│   ├── components/      # UI 组件（auth / garden / timer / carving / layout ...）
│   ├── views/           # 页面（花园、番茄钟、市场、商店、成就、社交 ...）
│   ├── stores/          # Zustand 状态
│   ├── services/        # 业务服务
│   ├── hooks/           # 自定义 Hooks
│   ├── data/            # 静态数据（作物、物品、成就 ...）
│   ├── config/          # 配置
│   ├── utils/           # 工具函数（含程序化音效 sfx.ts）
│   ├── styles/          # 全局样式与设计变量
│   ├── App.tsx
│   └── main.tsx
├── docs/                # 设计文档与资产许可
├── index.html
├── vite.config.ts
├── tsconfig.json
├── vercel.json
└── package.json
```

## 🎨 设计风格

整体视觉为「水彩手账 × 马卡龙」融合风格：

- **色彩**：薄荷绿、奶油黄、薰衣草紫、腮红粉等马卡龙色，搭配暖奶油纸色背景与暖棕墨文字
- **纹理**：SVG `feTurbulence` 生成分形噪声模拟纸张纤维，叠加淡横线营造手账感
- **字体**：Georgia + Noto Serif SC 衬线体
- **动效**：按钮悬浮 `scale: 1.03`、点击 `scale: 0.95`，卡片悬浮 `y: -3`，全部使用 spring 弹簧物理

详细说明见 [`docs/art-guide.md`](docs/art-guide.md)。

## 📜 资产与许可

- 代码：见 [LICENSE](LICENSE)（如未附带 LICENSE 文件，默认保留作者著作权）
- 第三方资产许可见 [`docs/LICENSE.md`](docs/LICENSE.md)
- 所有交互音效由 Web Audio API 程序化合成
- 依赖均为 MIT / ISC / Apache-2.0 等宽松许可

## 🧑‍💻 作者

李文豪

---

⭐ 如果这个项目让你感到一丝治愈，欢迎点个 Star。
