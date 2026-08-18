/**
 * Sculpture3D — 通用单雕塑 3D 渲染组件
 * 用于背包卡片、结算弹窗等场景
 * 支持 autoRotate、dpr 控制、frameloop 优化
 * v2: 支持外部 GLB 模型加载（useGLTF），失败时回退到程序化模型
 */
import React, { useRef, useMemo, useState, useEffect, Suspense } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { EffectComposer, Bloom, SMAA } from '@react-three/postprocessing';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { Sculpture } from '@/data/sculptures';
import { getSculptureModel, RARITY_GLOW, type SculptureModel, type ModelPart } from '@/data/sculptureModels';

/* ── 单个几何体部件 ── */
function PartMesh({ part, progress }: { part: ModelPart; progress: number }) {
  const meshRef = useRef<THREE.Mesh>(null);
  const geometry = useMemo(() => {
    switch (part.shape) {
      case 'box': return <boxGeometry />;
      case 'sphere': return <sphereGeometry args={[1, 24, 24]} />;
      case 'cone': return <coneGeometry args={[1, 1, 16]} />;
      case 'cylinder': return <cylinderGeometry args={[1, 1, 1, 16]} />;
      case 'torus': return <torusGeometry args={[1, 0.3, 12, 24]} />;
      default: return <sphereGeometry args={[1, 16, 16]} />;
    }
  }, [part.shape]);

  const color = part.color ?? '#d2b48c';

  return (
    <mesh
      ref={meshRef}
      position={part.position}
      scale={[
        part.scale[0] * progress,
        part.scale[1] * progress,
        part.scale[2] * progress,
      ]}
      rotation={part.rotation ? new THREE.Euler(...part.rotation) : undefined}
      castShadow
      receiveShadow
    >
      {geometry}
      <meshPhysicalMaterial
        color={color}
        roughness={0.45}
        metalness={0.02}
        clearcoat={0.15}
        clearcoatRoughness={0.4}
      />
    </mesh>
  );
}

/* ── 雕塑模型组（带自动旋转） ── */
function SculptureGroup({ model, autoRotate = true }: { model: SculptureModel; autoRotate?: boolean }) {
  const groupRef = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    if (autoRotate && groupRef.current) {
      groupRef.current.rotation.y += delta * 0.5;
    }
  });

  const scale = model.scale ?? 1;

  return (
    <group ref={groupRef} scale={scale}>
      {model.parts.map((part, i) => (
        <PartMesh key={i} part={part} progress={1} />
      ))}
    </group>
  );
}

/* ── 雕刻过程中的雕塑（阶段性显示） ── */
function CarvingSculptureGroup({
  model,
  stage,
}: {
  model: SculptureModel;
  stage: 'outline' | 'form' | 'refine' | 'final';
}) {
  const groupRef = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += delta * 0.3;
    }
  });

  const stageConfig = {
    outline: { opacity: 0.35, roughness: 0.8, visibleParts: 0.4 },
    form: { opacity: 0.9, roughness: 0.5, visibleParts: 0.7 },
    refine: { opacity: 1, roughness: 0.3, visibleParts: 1 },
    final: { opacity: 1, roughness: 0.2, visibleParts: 1 },
  };

  const cfg = stageConfig[stage];
  const scale = model.scale ?? 1;
  const totalParts = model.parts.length;
  const visibleCount = Math.ceil(totalParts * cfg.visibleParts);

  return (
    <group ref={groupRef} scale={scale}>
      {model.parts.slice(0, visibleCount).map((part, i) => (
        <mesh
          key={i}
          position={part.position}
          scale={part.scale}
          rotation={part.rotation ? new THREE.Euler(...part.rotation) : undefined}
          castShadow
        >
          {part.shape === 'box' && <boxGeometry />}
          {part.shape === 'sphere' && <sphereGeometry args={[1, 16, 16]} />}
          {part.shape === 'cone' && <coneGeometry args={[1, 1, 12]} />}
          {part.shape === 'cylinder' && <cylinderGeometry args={[1, 1, 1, 12]} />}
          {part.shape === 'torus' && <torusGeometry args={[1, 0.3, 8, 16]} />}
          <meshPhysicalMaterial
            color={part.color ?? '#d2b48c'}
            roughness={cfg.roughness}
            metalness={stage === 'final' ? 0.1 : 0}
            clearcoat={stage === 'final' ? 0.4 : 0}
            transparent={stage === 'outline'}
            opacity={cfg.opacity}
          />
        </mesh>
      ))}
    </group>
  );
}

/* ── 加载中占位（旋转粗模） ── */
function LoadingPlaceholder() {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (ref.current) ref.current.rotation.y += delta * 1.2;
  });
  return (
    <group ref={ref}>
      <mesh>
        <dodecahedronGeometry args={[0.4, 0]} />
        <meshStandardMaterial color="#d2b48c" roughness={0.6} wireframe />
      </mesh>
    </group>
  );
}

/* ── 外部 GLB 模型加载器（带错误回退） ── */
function GLBModel({
  url,
  autoRotate,
  fallback,
}: {
  url: string;
  autoRotate: boolean;
  fallback: React.ReactNode;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const [gltf, setGltf] = useState<THREE.Group | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const loader = new GLTFLoader();
    loader.load(
      url,
      (result: { scene: THREE.Group }) => {
        // 居中 + 统一缩放
        const box = new THREE.Box3().setFromObject(result.scene);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z);
        const scale = maxDim > 0 ? 1.4 / maxDim : 1;
        result.scene.position.sub(center);
        result.scene.scale.multiplyScalar(scale);
        setGltf(result.scene);
      },
      undefined,
      () => setFailed(true),
    );
  }, [url]);

  useFrame((_, delta) => {
    if (autoRotate && groupRef.current) {
      groupRef.current.rotation.y += delta * 0.5;
    }
  });

  if (failed) return <>{fallback}</>;
  if (!gltf) return <LoadingPlaceholder />;

  return (
    <group ref={groupRef}>
      <primitive object={gltf} />
    </group>
  );
}

/* ── 主组件 ── */
interface Sculpture3DProps {
  sculpture: Sculpture;
  size?: number;
  autoRotate?: boolean;
  interactive?: boolean;
  dpr?: [number, number];
  frameloop?: 'always' | 'demand';
  className?: string;
}

const Sculpture3D: React.FC<Sculpture3DProps> = ({
  sculpture,
  size = 160,
  autoRotate = true,
  interactive = false,
  dpr = [1, 1.5],
  frameloop = 'always',
  className,
}) => {
  const model = useMemo(() => getSculptureModel(sculpture), [sculpture]);
  const glowColor = RARITY_GLOW[sculpture.rarity] ?? '#e8e0d0';

  return (
    <div
      className={className}
      style={{
        width: size,
        height: size,
        borderRadius: 'var(--border-radius-md)',
        overflow: 'hidden',
        background: `radial-gradient(circle at 50% 40%, ${glowColor}22 0%, transparent 70%)`,
      }}
    >
      <Canvas
        camera={{ position: [0, 0.5, 2.2], fov: 40 }}
        dpr={dpr}
        frameloop={frameloop}
        gl={{ antialias: true, alpha: true }}
        style={{ background: 'transparent' }}
      >
        {/* 灯光 — GRIS watercolor: warm, soft, muted */}
        <ambientLight intensity={0.55} color="#f8f0e4" />
        <directionalLight position={[3, 5, 3]} intensity={0.85} color="#fff5e8" castShadow />
        <pointLight position={[-2, 2, 2]} intensity={0.3} color="#e8d8c0" />

        {/* 稀有度光效 — muted GRIS tones */}
        {sculpture.rarity === 'legendary' && (
          <pointLight position={[0, 1, 0]} intensity={0.4} color="#c8a848" distance={3} />
        )}
        {sculpture.rarity === 'epic' && (
          <pointLight position={[0, 1, 0]} intensity={0.3} color="#a898b8" distance={3} />
        )}

        {/* 雕塑：有 modelFile 时优先加载 GLB，否则用程序化模型 */}
        {sculpture.modelFile ? (
          <GLBModel
            url={sculpture.modelFile}
            autoRotate={autoRotate}
            fallback={<SculptureGroup model={model} autoRotate={autoRotate} />}
          />
        ) : (
          <SculptureGroup model={model} autoRotate={autoRotate} />
        )}

        {/* 地面阴影 */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.7, 0]} receiveShadow>
          <circleGeometry args={[0.8, 32]} />
          <shadowMaterial opacity={0.15} />
        </mesh>

        {/* 交互控制 */}
        {interactive && <OrbitControls enableZoom={false} enablePan={false} />}

        {/* 后处理效果 — GRIS: minimal bloom, watercolor softness */}
        <EffectComposer>
          <Bloom
            luminanceThreshold={0.95}
            luminanceSmoothing={0.6}
            intensity={0.12}
            mipmapBlur
          />
          <SMAA />
        </EffectComposer>
      </Canvas>
    </div>
  );
};

export default Sculpture3D;
export { SculptureGroup, CarvingSculptureGroup, PartMesh, GLBModel, LoadingPlaceholder };
