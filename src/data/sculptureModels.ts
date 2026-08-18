/**
 * 3D 雕塑拼装配方生成器
 * 按 Sculpture.type 程序化生成几何体组合，不依赖外部模型文件
 */
import type { Sculpture, SculptureType } from './sculptures';

/* ── 类型定义 ── */
export type PartShape = 'box' | 'sphere' | 'cone' | 'cylinder' | 'torus';

export interface ModelPart {
  shape: PartShape;
  position: [number, number, number];
  scale: [number, number, number];
  rotation?: [number, number, number];
  color?: string;
}

export interface SculptureModel {
  parts: ModelPart[];
  baseColor: string;
  scale?: number;
}

/* ── 颜色映射 ── */
const ICON_COLORS: Record<string, string> = {
  '🐱': '#f4a460', '🐈': '#e8943a', '🐻': '#8b5a2b', '🐕': '#d2a679',
  '🦊': '#e07030', '🐰': '#ffc0cb', '🦢': '#f0f0f0', '🦜': '#3cb371',
  '🐢': '#6b8e23', '🐟': '#ff6347',
  '👩‍🌾': '#f5deb3', '🧙': '#6a5acd', '🛡️': '#708090', '😇': '#fffacd',
  '👨‍🚀': '#4682b4',
  '🌸': '#ffb7c5', '🌻': '#ffd700', '🌳': '#228b22', '🎄': '#006400',
  '⛲': '#b0c4de', '🌈': '#ff69b4', '🏗️': '#d2b48c', '🏮': '#ff4500', '🌙': '#f0e68c',
  '🍎': '#dc143c', '🍜': '#f5deb3', '⚖️': '#c0c0c0', '💻': '#2f4f4f',
  '💪': '#deb887', '🏃': '#4169e1', '📚': '#8b4513', '🎓': '#191970', '⏳': '#daa520',
};

const RARITY_GLOW: Record<string, string> = {
  common: '#e8e0d0',
  rare: '#6db8e8',
  epic: '#b89af0',
  legendary: '#f5b942',
};

/* ── 按 type 生成基础骨架 ── */
function buildAnimalParts(icon: string): ModelPart[] {
  const color = ICON_COLORS[icon] ?? '#d2b48c';
  return ([
    // 身体
    { shape: 'sphere', position: [0, 0, 0], scale: [0.5, 0.45, 0.4] },
    // 头
    { shape: 'sphere', position: [0, 0.55, 0.1], scale: [0.32, 0.3, 0.28] },
    // 左耳
    { shape: 'cone', position: [-0.18, 0.82, 0.1], scale: [0.1, 0.15, 0.1], rotation: [0, 0, 0.2] },
    // 右耳
    { shape: 'cone', position: [0.18, 0.82, 0.1], scale: [0.1, 0.15, 0.1], rotation: [0, 0, -0.2] },
    // 前腿
    { shape: 'cylinder', position: [-0.22, -0.4, 0.15], scale: [0.08, 0.2, 0.08] },
    { shape: 'cylinder', position: [0.22, -0.4, 0.15], scale: [0.08, 0.2, 0.08] },
    // 后腿
    { shape: 'cylinder', position: [-0.22, -0.35, -0.15], scale: [0.09, 0.18, 0.09] },
    { shape: 'cylinder', position: [0.22, -0.35, -0.15], scale: [0.09, 0.18, 0.09] },
    // 尾巴
    { shape: 'cylinder', position: [0, 0.1, -0.42], scale: [0.06, 0.2, 0.06], rotation: [0.4, 0, 0] },
  ] as ModelPart[]).map((p) => ({ ...p, color }));
}

function buildCharacterParts(icon: string): ModelPart[] {
  const color = ICON_COLORS[icon] ?? '#f5deb3';
  return ([
    // 身体
    { shape: 'cylinder', position: [0, -0.1, 0], scale: [0.3, 0.5, 0.3] },
    // 头
    { shape: 'sphere', position: [0, 0.5, 0], scale: [0.28, 0.28, 0.28] },
    // 左臂
    { shape: 'cylinder', position: [-0.38, 0.05, 0], scale: [0.08, 0.35, 0.08], rotation: [0, 0, 0.3] },
    // 右臂
    { shape: 'cylinder', position: [0.38, 0.05, 0], scale: [0.08, 0.35, 0.08], rotation: [0, 0, -0.3] },
    // 左腿
    { shape: 'cylinder', position: [-0.15, -0.55, 0], scale: [0.1, 0.3, 0.1] },
    // 右腿
    { shape: 'cylinder', position: [0.15, -0.55, 0], scale: [0.1, 0.3, 0.1] },
    // 帽子/头饰
    { shape: 'cone', position: [0, 0.78, 0], scale: [0.2, 0.18, 0.2] },
  ] as ModelPart[]).map((p) => ({ ...p, color }));
}

function buildPlantParts(icon: string): ModelPart[] {
  const leafColor = ICON_COLORS[icon] ?? '#ffb7c5';
  return [
    // 花盆/底座
    { shape: 'cylinder', position: [0, -0.5, 0], scale: [0.3, 0.2, 0.3], color: '#cd853f' },
    // 茎
    { shape: 'cylinder', position: [0, 0, 0], scale: [0.06, 0.6, 0.06], color: '#228b22' },
    // 花冠/叶冠
    { shape: 'sphere', position: [0, 0.45, 0], scale: [0.35, 0.3, 0.35], color: leafColor },
    // 叶子
    { shape: 'sphere', position: [-0.2, 0.1, 0.1], scale: [0.15, 0.08, 0.12], color: '#32cd32' },
    { shape: 'sphere', position: [0.2, 0.15, -0.1], scale: [0.15, 0.08, 0.12], color: '#32cd32' },
  ];
}

function buildTreeParts(icon: string): ModelPart[] {
  const leafColor = ICON_COLORS[icon] ?? '#228b22';
  return [
    // 树干
    { shape: 'cylinder', position: [0, -0.2, 0], scale: [0.15, 0.5, 0.15], color: '#8b4513' },
    // 树冠下层
    { shape: 'sphere', position: [0, 0.3, 0], scale: [0.5, 0.45, 0.5], color: leafColor },
    // 树冠上层
    { shape: 'sphere', position: [0, 0.6, 0], scale: [0.35, 0.3, 0.35], color: leafColor },
    // 装饰小球
    { shape: 'sphere', position: [-0.2, 0.5, 0.2], scale: [0.08, 0.08, 0.08], color: '#ff6347' },
    { shape: 'sphere', position: [0.15, 0.4, -0.2], scale: [0.08, 0.08, 0.08], color: '#ffd700' },
  ];
}

function buildDecoParts(icon: string): ModelPart[] {
  const color = ICON_COLORS[icon] ?? '#b0c4de';
  // 根据 icon 区分装饰类型
  if (icon === '⛲') {
    return [
      { shape: 'cylinder', position: [0, -0.3, 0], scale: [0.4, 0.15, 0.4], color: '#a9a9a9' },
      { shape: 'cylinder', position: [0, 0, 0], scale: [0.08, 0.5, 0.08], color: '#c0c0c0' },
      { shape: 'torus', position: [0, 0.25, 0], scale: [0.2, 0.05, 0.2], color: '#87ceeb' },
      { shape: 'sphere', position: [0, 0.35, 0], scale: [0.1, 0.1, 0.1], color: '#87ceeb' },
    ];
  }
  if (icon === '🌈') {
    return [
      { shape: 'torus', position: [0, 0.2, 0], scale: [0.5, 0.15, 0.5], rotation: [0, 0, Math.PI / 2], color: '#ff69b4' },
      { shape: 'torus', position: [0, 0.2, 0], scale: [0.4, 0.12, 0.4], rotation: [0, 0, Math.PI / 2], color: '#ffd700' },
      { shape: 'torus', position: [0, 0.2, 0], scale: [0.3, 0.09, 0.3], rotation: [0, 0, Math.PI / 2], color: '#87ceeb' },
    ];
  }
  if (icon === '🏗️') {
    return [
      { shape: 'cylinder', position: [0, 0, 0], scale: [0.06, 0.6, 0.06], color: '#8b4513' },
      { shape: 'box', position: [-0.2, 0.3, 0], scale: [0.25, 0.04, 0.12], color: '#deb887' },
      { shape: 'box', position: [0.2, 0.3, 0], scale: [0.25, 0.04, 0.12], color: '#deb887' },
      { shape: 'box', position: [0, 0.3, 0.2], scale: [0.12, 0.04, 0.25], color: '#deb887' },
    ];
  }
  if (icon === '🏮') {
    return [
      { shape: 'cylinder', position: [0, -0.4, 0], scale: [0.15, 0.1, 0.15], color: '#696969' },
      { shape: 'cylinder', position: [0, -0.1, 0], scale: [0.04, 0.5, 0.04], color: '#8b4513' },
      { shape: 'sphere', position: [0, 0.2, 0], scale: [0.22, 0.28, 0.22], color: '#ff4500' },
    ];
  }
  // 月亮椅
  return [
    { shape: 'torus', position: [0, 0, 0], scale: [0.35, 0.08, 0.35], rotation: [Math.PI / 4, 0, 0], color: '#f0e68c' },
    { shape: 'cylinder', position: [-0.25, -0.3, 0], scale: [0.04, 0.2, 0.04], color: '#8b4513' },
    { shape: 'cylinder', position: [0.25, -0.3, 0], scale: [0.04, 0.2, 0.04], color: '#8b4513' },
  ];
}

function buildSpecialParts(icon: string): ModelPart[] {
  const color = ICON_COLORS[icon] ?? '#daa520';
  if (icon === '🍎') {
    return [
      { shape: 'sphere', position: [0, 0, 0], scale: [0.4, 0.42, 0.4], color: '#dc143c' },
      { shape: 'cylinder', position: [0, 0.42, 0], scale: [0.03, 0.12, 0.03], color: '#8b4513' },
      { shape: 'sphere', position: [0.1, 0.48, 0.05], scale: [0.1, 0.06, 0.08], color: '#228b22' },
    ];
  }
  if (icon === '⚖️') {
    return [
      { shape: 'cylinder', position: [0, -0.2, 0], scale: [0.2, 0.1, 0.2], color: '#c0c0c0' },
      { shape: 'cylinder', position: [0, 0.1, 0], scale: [0.04, 0.5, 0.04], color: '#a9a9a9' },
      { shape: 'box', position: [0, 0.38, 0], scale: [0.5, 0.04, 0.04], color: '#a9a9a9' },
      { shape: 'cone', position: [-0.25, 0.2, 0], scale: [0.12, 0.15, 0.12], rotation: [Math.PI, 0, 0], color: '#c0c0c0' },
      { shape: 'cone', position: [0.25, 0.2, 0], scale: [0.12, 0.15, 0.12], rotation: [Math.PI, 0, 0], color: '#c0c0c0' },
    ];
  }
  if (icon === '💻') {
    return [
      { shape: 'box', position: [0, -0.15, 0], scale: [0.5, 0.08, 0.35], color: '#2f4f4f' },
      { shape: 'box', position: [0, 0.2, -0.15], scale: [0.45, 0.35, 0.04], color: '#4682b4' },
      { shape: 'sphere', position: [0, 0.2, -0.12], scale: [0.06, 0.06, 0.02], color: '#90ee90' },
    ];
  }
  if (icon === '💪') {
    return [
      { shape: 'sphere', position: [0, 0.1, 0], scale: [0.3, 0.35, 0.25], color: '#deb887' },
      { shape: 'sphere', position: [0, 0.55, 0], scale: [0.22, 0.22, 0.22], color: '#deb887' },
      { shape: 'cylinder', position: [-0.35, 0.3, 0], scale: [0.08, 0.25, 0.08], rotation: [0, 0, 0.5], color: '#deb887' },
      { shape: 'cylinder', position: [0.35, 0.3, 0], scale: [0.08, 0.25, 0.08], rotation: [0, 0, -0.5], color: '#deb887' },
    ];
  }
  if (icon === '🏃') {
    return [
      { shape: 'sphere', position: [0, 0.1, 0], scale: [0.25, 0.3, 0.2], color: '#4169e1' },
      { shape: 'sphere', position: [0, 0.5, 0.05], scale: [0.18, 0.18, 0.18], color: '#deb887' },
      { shape: 'cylinder', position: [-0.15, -0.2, 0.1], scale: [0.08, 0.35, 0.08], rotation: [0.3, 0, 0], color: '#4169e1' },
      { shape: 'cylinder', position: [0.15, -0.2, -0.1], scale: [0.08, 0.35, 0.08], rotation: [-0.3, 0, 0], color: '#4169e1' },
    ];
  }
  if (icon === '📚') {
    return [
      { shape: 'box', position: [0, -0.1, 0], scale: [0.4, 0.08, 0.3], color: '#8b4513' },
      { shape: 'box', position: [0, 0.02, 0], scale: [0.38, 0.08, 0.28], color: '#dc143c' },
      { shape: 'box', position: [0, 0.14, 0], scale: [0.36, 0.08, 0.26], color: '#228b22' },
      { shape: 'box', position: [0, 0.26, 0], scale: [0.34, 0.08, 0.24], color: '#4169e1' },
    ];
  }
  if (icon === '🎓') {
    return [
      { shape: 'cylinder', position: [0, 0, 0], scale: [0.25, 0.3, 0.25], color: '#191970' },
      { shape: 'box', position: [0, 0.2, 0], scale: [0.45, 0.06, 0.45], color: '#191970' },
      { shape: 'cylinder', position: [0, 0.3, 0], scale: [0.02, 0.15, 0.02], color: '#ffd700' },
      { shape: 'sphere', position: [0, 0.4, 0], scale: [0.06, 0.06, 0.06], color: '#ffd700' },
    ];
  }
  // 默认
  return [
    { shape: 'sphere', position: [0, 0, 0], scale: [0.4, 0.4, 0.4], color },
    { shape: 'cone', position: [0, 0.45, 0], scale: [0.15, 0.2, 0.15], color: '#ffd700' },
  ];
}

/* ── 10 大时间雕像 · 角色专属精细模型 ── */
function buildTimeSculptureParts(name: string): ModelPart[] {
  switch (name) {
    /* 1. 时空旅人 — 旅行帽 + 时光法杖 + 黑洞斗篷 */
    case '时空旅人':
      return [
        // 斗篷（深靛蓝）
        { shape: 'cone', position: [0, -0.05, 0], scale: [0.38, 0.7, 0.38], color: '#3a4870' },
        // 身体
        { shape: 'cylinder', position: [0, 0.05, 0], scale: [0.22, 0.45, 0.22], color: '#4a5878' },
        // 头
        { shape: 'sphere', position: [0, 0.5, 0.02], scale: [0.2, 0.2, 0.2], color: '#ffe0b2' },
        // 旅行帽（宽檐）
        { shape: 'cylinder', position: [0, 0.68, 0], scale: [0.28, 0.06, 0.28], color: '#795548' },
        { shape: 'cone', position: [0, 0.78, 0], scale: [0.16, 0.14, 0.16], color: '#6d4c41' },
        // 帽带星星徽章
        { shape: 'sphere', position: [0.15, 0.68, 0.12], scale: [0.04, 0.04, 0.04], color: '#ffd700' },
        // 法杖杆
        { shape: 'cylinder', position: [0.32, 0.15, 0], scale: [0.03, 0.55, 0.03], color: '#5d4037' },
        // 法杖顶端沙漏
        { shape: 'sphere', position: [0.32, 0.5, 0], scale: [0.07, 0.09, 0.07], color: '#ffd700' },
        { shape: 'sphere', position: [0.32, 0.42, 0], scale: [0.05, 0.06, 0.05], color: '#ffecb3' },
        // 斗篷内侧星空
        { shape: 'sphere', position: [-0.12, 0.15, -0.2], scale: [0.06, 0.06, 0.06], color: '#7c4dff' },
        { shape: 'sphere', position: [0.08, -0.1, -0.22], scale: [0.04, 0.04, 0.04], color: '#b388ff' },
        // 脚下星尘
        { shape: 'sphere', position: [-0.1, -0.45, 0.08], scale: [0.04, 0.04, 0.04], color: '#ffd700' },
        { shape: 'sphere', position: [0.12, -0.48, -0.05], scale: [0.03, 0.03, 0.03], color: '#ffecb3' },
        // 眼睛微光
        { shape: 'sphere', position: [-0.06, 0.52, 0.18], scale: [0.025, 0.025, 0.025], color: '#82b1ff' },
        { shape: 'sphere', position: [0.06, 0.52, 0.18], scale: [0.025, 0.025, 0.025], color: '#82b1ff' },
      ];

    /* 2. 时光守望者 — 高顶礼帽 + 座钟 + 齿轮长衫 */
    case '时光守望者':
      return [
        // 长衫（墨绿）
        { shape: 'cylinder', position: [0, -0.1, 0], scale: [0.28, 0.55, 0.28], color: '#1b5e20' },
        // 头
        { shape: 'sphere', position: [0, 0.45, 0.02], scale: [0.2, 0.2, 0.2], color: '#ffe0b2' },
        // 高顶礼帽
        { shape: 'cylinder', position: [0, 0.62, 0], scale: [0.22, 0.05, 0.22], color: '#212121' },
        { shape: 'cylinder', position: [0, 0.76, 0], scale: [0.15, 0.18, 0.15], color: '#263238' },
        // 巨大怀表
        { shape: 'cylinder', position: [0, 0.1, 0.28], scale: [0.18, 0.04, 0.18], color: '#c8a415' },
        { shape: 'sphere', position: [0, 0.1, 0.28], scale: [0.16, 0.16, 0.04], color: '#fff8e1' },
        // 怀表指针
        { shape: 'box', position: [0, 0.14, 0.3], scale: [0.015, 0.1, 0.01], color: '#212121' },
        { shape: 'box', position: [0.04, 0.1, 0.3], scale: [0.07, 0.015, 0.01], color: '#212121' },
        // 齿轮徽章
        { shape: 'torus', position: [-0.15, 0.2, 0.2], scale: [0.05, 0.015, 0.05], color: '#c8a415' },
        { shape: 'torus', position: [0.12, 0.0, 0.22], scale: [0.04, 0.012, 0.04], color: '#a68a10' },
        // 手臂扶钟
        { shape: 'cylinder', position: [-0.25, 0.15, 0.15], scale: [0.06, 0.25, 0.06], rotation: [0.4, 0, 0.3], color: '#1b5e20' },
        { shape: 'cylinder', position: [0.25, 0.15, 0.15], scale: [0.06, 0.25, 0.06], rotation: [0.4, 0, -0.3], color: '#1b5e20' },
        // 钟面星光
        { shape: 'sphere', position: [0.05, 0.15, 0.32], scale: [0.02, 0.02, 0.02], color: '#ffd700' },
      ];

    /* 3. 沙漏女神 — 流沙长发 + 巨型沙漏 + 沙粒裙摆 */
    case '沙漏女神':
      return [
        // 裙摆（沙粒倾泻）
        { shape: 'cone', position: [0, -0.2, 0], scale: [0.35, 0.5, 0.35], color: '#f5deb3' },
        // 身体
        { shape: 'cylinder', position: [0, 0.1, 0], scale: [0.2, 0.4, 0.2], color: '#faebd7' },
        // 头
        { shape: 'sphere', position: [0, 0.48, 0], scale: [0.19, 0.2, 0.19], color: '#ffe0b2' },
        // 流沙长发
        { shape: 'cylinder', position: [-0.12, 0.3, -0.08], scale: [0.06, 0.35, 0.06], color: '#daa520' },
        { shape: 'cylinder', position: [0.12, 0.3, -0.08], scale: [0.06, 0.35, 0.06], color: '#daa520' },
        { shape: 'cylinder', position: [0, 0.25, -0.12], scale: [0.05, 0.4, 0.05], color: '#cd950c' },
        // 巨型沙漏
        { shape: 'cylinder', position: [0, 0.25, 0.25], scale: [0.12, 0.04, 0.12], color: '#c8a415' },
        { shape: 'sphere', position: [0, 0.35, 0.25], scale: [0.1, 0.12, 0.1], color: '#fff8e1' },
        { shape: 'sphere', position: [0, 0.15, 0.25], scale: [0.1, 0.12, 0.1], color: '#ffd700' },
        { shape: 'cylinder', position: [0, 0.25, 0.25], scale: [0.03, 0.08, 0.03], color: '#ffecb3' },
        // 手臂托举
        { shape: 'cylinder', position: [-0.22, 0.25, 0.15], scale: [0.05, 0.2, 0.05], rotation: [0.5, 0, 0.4], color: '#ffe0b2' },
        { shape: 'cylinder', position: [0.22, 0.25, 0.15], scale: [0.05, 0.2, 0.05], rotation: [0.5, 0, -0.4], color: '#ffe0b2' },
        // 裙边星辰
        { shape: 'sphere', position: [-0.18, -0.35, 0.1], scale: [0.03, 0.03, 0.03], color: '#ffd700' },
        { shape: 'sphere', position: [0.15, -0.3, -0.08], scale: [0.025, 0.025, 0.025], color: '#ffecb3' },
        { shape: 'sphere', position: [0.05, -0.4, 0.15], scale: [0.02, 0.02, 0.02], color: '#ffd700' },
      ];

    /* 4. 星辰观测者 — 尖顶巫师帽 + 望远镜 + 星图披风 */
    case '星辰观测者':
      return [
        // 披风（深空蓝）
        { shape: 'cone', position: [0, -0.05, -0.05], scale: [0.35, 0.6, 0.3], color: '#0d47a1' },
        // 身体
        { shape: 'cylinder', position: [0, 0, 0], scale: [0.22, 0.45, 0.22], color: '#1565c0' },
        // 头
        { shape: 'sphere', position: [0, 0.45, 0.02], scale: [0.19, 0.19, 0.19], color: '#ffe0b2' },
        // 尖顶巫师帽
        { shape: 'cylinder', position: [0, 0.6, 0], scale: [0.24, 0.05, 0.24], color: '#3a4870' },
        { shape: 'cone', position: [0, 0.8, 0], scale: [0.16, 0.28, 0.16], color: '#3a4870' },
        // 帽身星月纹
        { shape: 'sphere', position: [0.1, 0.72, 0.1], scale: [0.03, 0.03, 0.03], color: '#ffd700' },
        { shape: 'sphere', position: [-0.06, 0.85, 0.08], scale: [0.02, 0.02, 0.02], color: '#c0c0c0' },
        // 帽檐星光流苏
        { shape: 'sphere', position: [-0.2, 0.58, 0.08], scale: [0.025, 0.025, 0.025], color: '#ffd700' },
        // 黄铜望远镜
        { shape: 'cylinder', position: [0.3, 0.35, 0.15], scale: [0.04, 0.22, 0.04], rotation: [0.6, 0, -0.3], color: '#c8a415' },
        { shape: 'cylinder', position: [0.35, 0.45, 0.2], scale: [0.06, 0.06, 0.06], rotation: [0.6, 0, -0.3], color: '#a68a10' },
        // 手臂
        { shape: 'cylinder', position: [0.25, 0.2, 0.1], scale: [0.05, 0.2, 0.05], rotation: [0.3, 0, -0.4], color: '#1565c0' },
        { shape: 'cylinder', position: [-0.25, 0.1, 0], scale: [0.05, 0.22, 0.05], rotation: [0, 0, 0.2], color: '#1565c0' },
      ];

    /* 5. 四季花灵 — 四季花冠 + 发光花束 + 叶片裙摆 */
    case '四季花灵':
      return [
        // 裙摆（叶片露珠）
        { shape: 'cone', position: [0, -0.2, 0], scale: [0.32, 0.45, 0.32], color: '#66bb6a' },
        // 身体
        { shape: 'cylinder', position: [0, 0.08, 0], scale: [0.18, 0.38, 0.18], color: '#a5d6a7' },
        // 头
        { shape: 'sphere', position: [0, 0.45, 0], scale: [0.19, 0.19, 0.19], color: '#ffe0b2' },
        // 四季花冠
        { shape: 'torus', position: [0, 0.6, 0], scale: [0.16, 0.04, 0.16], color: '#f48fb1' },
        { shape: 'sphere', position: [-0.12, 0.64, 0.06], scale: [0.05, 0.05, 0.05], color: '#f48fb1' }, // 春花
        { shape: 'sphere', position: [0.12, 0.64, 0.06], scale: [0.04, 0.04, 0.04], color: '#66bb6a' }, // 夏叶
        { shape: 'sphere', position: [0, 0.66, -0.1], scale: [0.04, 0.04, 0.04], color: '#ffb74d' }, // 秋穗
        { shape: 'sphere', position: [0, 0.66, 0.12], scale: [0.035, 0.035, 0.035], color: '#e0e0e0' }, // 冬雪
        // 发光花束
        { shape: 'cylinder', position: [-0.22, 0.2, 0.12], scale: [0.03, 0.18, 0.03], color: '#4caf50' },
        { shape: 'sphere', position: [-0.22, 0.38, 0.12], scale: [0.08, 0.08, 0.08], color: '#f48fb1' },
        { shape: 'sphere', position: [-0.18, 0.35, 0.1], scale: [0.05, 0.05, 0.05], color: '#fff176' },
        // 半透明翅膀
        { shape: 'sphere', position: [-0.18, 0.3, -0.15], scale: [0.12, 0.18, 0.04], color: '#e1f5fe' },
        { shape: 'sphere', position: [0.18, 0.3, -0.15], scale: [0.12, 0.18, 0.04], color: '#e1f5fe' },
        // 露珠
        { shape: 'sphere', position: [-0.15, -0.15, 0.2], scale: [0.025, 0.025, 0.025], color: '#b3e5fc' },
        { shape: 'sphere', position: [0.1, -0.25, 0.18], scale: [0.02, 0.02, 0.02], color: '#b3e5fc' },
      ];

    /* 6. 黎明灯塔守护者 — 渔夫帽 + 提灯 + 油布风衣 */
    case '黎明灯塔守护者':
      return [
        // 风衣（海蓝）
        { shape: 'cylinder', position: [0, -0.05, 0], scale: [0.26, 0.5, 0.26], color: '#1565c0' },
        // 风衣下摆飘起
        { shape: 'cone', position: [0, -0.35, 0], scale: [0.3, 0.2, 0.3], color: '#1976d2' },
        // 头
        { shape: 'sphere', position: [0, 0.42, 0.02], scale: [0.19, 0.19, 0.19], color: '#ffe0b2' },
        // 渔夫帽
        { shape: 'cylinder', position: [0, 0.58, 0], scale: [0.26, 0.04, 0.26], color: '#f9a825' },
        { shape: 'cylinder', position: [0, 0.66, 0], scale: [0.16, 0.1, 0.16], color: '#f9a825' },
        // 提灯把手
        { shape: 'torus', position: [0.28, 0.3, 0.1], scale: [0.06, 0.02, 0.06], rotation: [0, 0, Math.PI / 2], color: '#5d4037' },
        // 提灯灯体
        { shape: 'cylinder', position: [0.28, 0.15, 0.1], scale: [0.08, 0.12, 0.08], color: '#5d4037' },
        // 提灯暖光
        { shape: 'sphere', position: [0.28, 0.15, 0.1], scale: [0.06, 0.08, 0.06], color: '#ffcc02' },
        // 手臂
        { shape: 'cylinder', position: [0.25, 0.22, 0.08], scale: [0.05, 0.2, 0.05], rotation: [0.2, 0, -0.3], color: '#1565c0' },
        { shape: 'cylinder', position: [-0.25, 0.1, 0], scale: [0.05, 0.22, 0.05], rotation: [0, 0, 0.2], color: '#1565c0' },
        // 脚下礁石
        { shape: 'sphere', position: [-0.1, -0.5, 0.05], scale: [0.12, 0.06, 0.1], color: '#78909c' },
        { shape: 'sphere', position: [0.08, -0.52, -0.05], scale: [0.08, 0.05, 0.08], color: '#607d8b' },
        // 礁石微光
        { shape: 'sphere', position: [0, -0.48, 0.1], scale: [0.02, 0.02, 0.02], color: '#ffcc02' },
      ];

    /* 7. 永恒园丁 — 草帽 + 水壶 + 围裙种子袋 */
    case '永恒园丁':
      return [
        // 身体（泥土棕）
        { shape: 'cylinder', position: [0, -0.05, 0], scale: [0.24, 0.45, 0.24], color: '#6d4c41' },
        // 围裙
        { shape: 'box', position: [0, -0.05, 0.15], scale: [0.3, 0.35, 0.04], color: '#a5d6a7' },
        // 头
        { shape: 'sphere', position: [0, 0.42, 0.02], scale: [0.2, 0.2, 0.2], color: '#ffe0b2' },
        // 宽边草帽
        { shape: 'cylinder', position: [0, 0.58, 0], scale: [0.32, 0.04, 0.32], color: '#d4a44c' },
        { shape: 'cone', position: [0, 0.68, 0], scale: [0.16, 0.12, 0.16], color: '#c49a3c' },
        // 水壶
        { shape: 'cylinder', position: [0.28, 0.15, 0.1], scale: [0.1, 0.12, 0.1], color: '#78909c' },
        { shape: 'cylinder', position: [0.32, 0.22, 0.14], scale: [0.03, 0.08, 0.03], rotation: [0.5, 0, -0.3], color: '#607d8b' },
        // 水流星光
        { shape: 'sphere', position: [0.35, 0.05, 0.18], scale: [0.025, 0.025, 0.025], color: '#82b1ff' },
        { shape: 'sphere', position: [0.33, -0.02, 0.2], scale: [0.02, 0.02, 0.02], color: '#b3e5fc' },
        // 种子袋
        { shape: 'box', position: [-0.15, 0.05, 0.18], scale: [0.08, 0.1, 0.04], color: '#8d6e63' },
        // 手臂
        { shape: 'cylinder', position: [0.25, 0.15, 0.08], scale: [0.05, 0.2, 0.05], rotation: [0.3, 0, -0.3], color: '#6d4c41' },
        { shape: 'cylinder', position: [-0.25, 0.1, 0], scale: [0.05, 0.22, 0.05], rotation: [0, 0, 0.2], color: '#6d4c41' },
        // 脚下小花
        { shape: 'cylinder', position: [0.1, -0.45, 0.15], scale: [0.015, 0.08, 0.015], color: '#4caf50' },
        { shape: 'sphere', position: [0.1, -0.35, 0.15], scale: [0.04, 0.04, 0.04], color: '#f48fb1' },
      ];

    /* 8. 月光灵狐 — 发光长尾 + 月牙额间 + 月白渐变 */
    case '月光灵狐':
      return [
        // 身体（月白）
        { shape: 'sphere', position: [0, 0, 0], scale: [0.42, 0.35, 0.32], color: '#e8eaf6' },
        // 头
        { shape: 'sphere', position: [0, 0.42, 0.15], scale: [0.25, 0.23, 0.22], color: '#e8eaf6' },
        // 尖嘴
        { shape: 'cone', position: [0, 0.38, 0.35], scale: [0.08, 0.14, 0.08], rotation: [Math.PI / 2, 0, 0], color: '#c5cae9' },
        // 左耳
        { shape: 'cone', position: [-0.14, 0.64, 0.12], scale: [0.07, 0.14, 0.07], color: '#e8eaf6' },
        // 右耳
        { shape: 'cone', position: [0.14, 0.64, 0.12], scale: [0.07, 0.14, 0.07], color: '#e8eaf6' },
        // 额间月牙
        { shape: 'torus', position: [0, 0.52, 0.3], scale: [0.04, 0.015, 0.04], rotation: [0, 0, Math.PI / 4], color: '#ffd700' },
        // 九尾 — 银河光带（多条发光尾巴）
        { shape: 'cylinder', position: [0, 0.15, -0.35], scale: [0.08, 0.35, 0.08], rotation: [-0.6, 0, 0], color: '#d1c4e9' },
        { shape: 'cylinder', position: [-0.12, 0.2, -0.38], scale: [0.06, 0.3, 0.06], rotation: [-0.5, 0.2, 0.15], color: '#b39ddb' },
        { shape: 'cylinder', position: [0.12, 0.2, -0.38], scale: [0.06, 0.3, 0.06], rotation: [-0.5, -0.2, -0.15], color: '#b39ddb' },
        { shape: 'cylinder', position: [-0.06, 0.25, -0.4], scale: [0.05, 0.28, 0.05], rotation: [-0.4, 0.1, 0.3], color: '#9575cd' },
        { shape: 'cylinder', position: [0.06, 0.25, -0.4], scale: [0.05, 0.28, 0.05], rotation: [-0.4, -0.1, -0.3], color: '#9575cd' },
        // 尾尖星尘
        { shape: 'sphere', position: [0, 0.38, -0.55], scale: [0.03, 0.03, 0.03], color: '#ffd700' },
        { shape: 'sphere', position: [-0.15, 0.35, -0.5], scale: [0.025, 0.025, 0.025], color: '#ffecb3' },
        { shape: 'sphere', position: [0.12, 0.4, -0.52], scale: [0.02, 0.02, 0.02], color: '#ffd700' },
        // 前腿
        { shape: 'cylinder', position: [-0.18, -0.32, 0.1], scale: [0.07, 0.16, 0.07], color: '#c5cae9' },
        { shape: 'cylinder', position: [0.18, -0.32, 0.1], scale: [0.07, 0.16, 0.07], color: '#c5cae9' },
        // 眼睛
        { shape: 'sphere', position: [-0.08, 0.45, 0.32], scale: [0.03, 0.03, 0.02], color: '#7c4dff' },
        { shape: 'sphere', position: [0.08, 0.45, 0.32], scale: [0.03, 0.03, 0.02], color: '#7c4dff' },
      ];

    /* 9. 时光之龙 — 爪握沙漏 + 翡翠龙鳞 + 脊背刻度 */
    case '时光之龙':
      return [
        // 龙身（翡翠绿，蜿蜒）
        { shape: 'sphere', position: [0, 0, 0], scale: [0.4, 0.35, 0.35], color: '#2e7d32' },
        { shape: 'sphere', position: [0, 0.3, 0.15], scale: [0.3, 0.28, 0.28], color: '#388e3c' },
        // 龙头
        { shape: 'sphere', position: [0, 0.55, 0.25], scale: [0.22, 0.2, 0.22], color: '#43a047' },
        // 龙角
        { shape: 'cone', position: [-0.1, 0.72, 0.2], scale: [0.04, 0.14, 0.04], rotation: [0.2, 0, 0.2], color: '#c8a415' },
        { shape: 'cone', position: [0.1, 0.72, 0.2], scale: [0.04, 0.14, 0.04], rotation: [0.2, 0, -0.2], color: '#c8a415' },
        // 龙嘴
        { shape: 'cone', position: [0, 0.5, 0.45], scale: [0.1, 0.08, 0.1], rotation: [Math.PI / 2, 0, 0], color: '#2e7d32' },
        // 脊背发光刻度（年轮）
        { shape: 'box', position: [0, 0.35, -0.05], scale: [0.04, 0.06, 0.04], color: '#ffd700' },
        { shape: 'box', position: [0, 0.18, -0.1], scale: [0.04, 0.06, 0.04], color: '#ffecb3' },
        { shape: 'box', position: [0, 0.0, -0.12], scale: [0.04, 0.06, 0.04], color: '#ffd700' },
        { shape: 'box', position: [0, -0.18, -0.1], scale: [0.04, 0.06, 0.04], color: '#ffecb3' },
        // 龙爪握沙漏
        { shape: 'sphere', position: [0.25, -0.1, 0.2], scale: [0.06, 0.06, 0.06], color: '#2e7d32' },
        { shape: 'sphere', position: [0.25, 0.05, 0.25], scale: [0.05, 0.06, 0.05], color: '#fff8e1' },
        { shape: 'sphere', position: [0.25, -0.05, 0.25], scale: [0.05, 0.06, 0.05], color: '#ffd700' },
        // 翅膀
        { shape: 'sphere', position: [-0.25, 0.25, -0.15], scale: [0.18, 0.25, 0.04], color: '#66bb6a' },
        { shape: 'sphere', position: [0.25, 0.25, -0.15], scale: [0.18, 0.25, 0.04], color: '#66bb6a' },
        // 龙须流光
        { shape: 'cylinder', position: [-0.12, 0.42, 0.38], scale: [0.015, 0.12, 0.015], rotation: [0.3, 0, 0.4], color: '#ffd700' },
        { shape: 'cylinder', position: [0.12, 0.42, 0.38], scale: [0.015, 0.12, 0.015], rotation: [0.3, 0, -0.4], color: '#ffd700' },
        // 龙眼
        { shape: 'sphere', position: [-0.08, 0.58, 0.4], scale: [0.03, 0.03, 0.02], color: '#ffd700' },
        { shape: 'sphere', position: [0.08, 0.58, 0.4], scale: [0.03, 0.03, 0.02], color: '#ffd700' },
      ];

    /* 10. 回忆雕刻师 — 贝雷帽 + 刻刀凿子 + 石屑 */
    case '回忆雕刻师':
      return [
        // 身体（石灰白）
        { shape: 'cylinder', position: [0, -0.05, 0], scale: [0.24, 0.45, 0.24], color: '#eceff1' },
        // 围裙（沾满石粉）
        { shape: 'box', position: [0, -0.1, 0.14], scale: [0.28, 0.3, 0.04], color: '#cfd8dc' },
        // 头（俯身姿态）
        { shape: 'sphere', position: [0, 0.4, 0.06], scale: [0.19, 0.19, 0.19], color: '#ffe0b2' },
        // 贝雷帽
        { shape: 'sphere', position: [0, 0.56, 0.04], scale: [0.2, 0.08, 0.2], color: '#5d4037' },
        // 右手刻刀
        { shape: 'cylinder', position: [0.28, 0.18, 0.15], scale: [0.025, 0.16, 0.025], rotation: [0.4, 0, -0.5], color: '#9e9e9e' },
        { shape: 'cone', position: [0.3, 0.05, 0.18], scale: [0.02, 0.06, 0.02], rotation: [0.4, 0, -0.5], color: '#757575' },
        // 左手凿子
        { shape: 'cylinder', position: [-0.26, 0.15, 0.12], scale: [0.03, 0.14, 0.03], rotation: [0.3, 0, 0.4], color: '#8d6e63' },
        { shape: 'cone', position: [-0.28, 0.02, 0.14], scale: [0.025, 0.05, 0.025], rotation: [0.3, 0, 0.4], color: '#9e9e9e' },
        // 手臂
        { shape: 'cylinder', position: [0.25, 0.18, 0.1], scale: [0.05, 0.18, 0.05], rotation: [0.3, 0, -0.3], color: '#eceff1' },
        { shape: 'cylinder', position: [-0.25, 0.15, 0.08], scale: [0.05, 0.18, 0.05], rotation: [0.3, 0, 0.3], color: '#eceff1' },
        // 脚边石屑
        { shape: 'sphere', position: [-0.15, -0.45, 0.15], scale: [0.04, 0.03, 0.04], color: '#bdbdbd' },
        { shape: 'sphere', position: [0.1, -0.48, 0.1], scale: [0.03, 0.025, 0.03], color: '#e0e0e0' },
        { shape: 'sphere', position: [0.18, -0.46, 0.18], scale: [0.025, 0.02, 0.025], color: '#bdbdbd' },
        // 半成品小像
        { shape: 'sphere', position: [-0.2, -0.38, 0.2], scale: [0.06, 0.08, 0.06], color: '#e0e0e0' },
      ];

    default:
      return [];
  }
}

/* ── 主入口 ── */
export function getSculptureModel(sculpture: Sculpture): SculptureModel {
  let parts: ModelPart[];

  // 优先匹配 10 大时间雕像角色（按 name 精确匹配）
  const timeParts = buildTimeSculptureParts(sculpture.name);
  if (timeParts.length > 0) {
    parts = timeParts;
  } else {
    switch (sculpture.type) {
      case 'animal':
        parts = buildAnimalParts(sculpture.icon);
        break;
      case 'character':
        parts = buildCharacterParts(sculpture.icon);
        break;
      case 'plant':
        parts = buildPlantParts(sculpture.icon);
        break;
      case 'tree':
        parts = buildTreeParts(sculpture.icon);
        break;
      case 'deco':
        parts = buildDecoParts(sculpture.icon);
        break;
      case 'special':
        parts = buildSpecialParts(sculpture.icon);
        break;
      default:
        parts = [{ shape: 'sphere', position: [0, 0, 0], scale: [0.4, 0.4, 0.4] }];
    }
  }

  const baseColor = ICON_COLORS[sculpture.icon] ?? '#d2b48c';
  const gridScale = Math.max(sculpture.gridW, sculpture.gridH);

  return {
    parts,
    baseColor,
    scale: gridScale >= 2 ? 0.85 : 1,
  };
}

export { RARITY_GLOW };
