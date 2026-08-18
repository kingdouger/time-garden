/**
 * MarbleScene — 3D 雕刻场景
 * 白色玉石巨石 + 逐刀雕刻动画 + 阶段性成型 + 石屑粒子 + 刀光
 */
import { useRef, useState, useEffect, useMemo } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { RoundedBox, ContactShadows } from '@react-three/drei';
import { EffectComposer, Bloom, SMAA } from '@react-three/postprocessing';
import * as THREE from 'three';
import type { SculptureModel } from '@/data/sculptureModels';
import { CarvingSculptureGroup } from './Sculpture3D';

/* ── 常量 ── */
const TOTAL_STEPS = 10;
const MARBLE_COLOR = '#ede8dc';

/** 根据当前刀数返回雕塑成型阶段 */
export function getCarvingStage(step: number): 'outline' | 'form' | 'refine' | 'final' {
  if (step >= 10) return 'final';
  if (step >= 8) return 'refine';
  if (step >= 7) return 'form';
  if (step >= 5) return 'outline';
  return 'outline';
}

/** 根据当前刀数返回大理石透明度（逐渐隐去） */
function getMarbleOpacity(step: number): number {
  if (step >= 10) return 0;
  if (step >= 8) return 0.08;
  if (step >= 7) return 0.2;
  if (step >= 5) return 0.5;
  return 1;
}

/* ================================================================
   表面切痕累积层（PlaneGeometry 叠加在大理石表面）
   ================================================================ */
/** 切痕数量 = 已完成的刀数 */
function MarbleScars({ step }: { step: number }) {
  // 10刀共10条切痕，从第5刀开始显现（第5刀=第1条痕）
  const scarCount = Math.min(step - 4, 6); // 最多6条可见
  if (scarCount <= 0) return null;

  const scars = Array.from({ length: scarCount }, (_, i) => {
    const angle = (i / 6) * Math.PI * 2 + Math.random() * 0.4;
    const r = 0.1 + Math.random() * 0.25;
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;
    const rot = Math.random() * Math.PI;
    const w = 0.08 + Math.random() * 0.18;
    return { x, z, rot, w, i };
  });

  return (
    <group position={[0, 0.91, 0]}>
      {scars.map(({ x, z, rot, w, i }) => (
        <mesh
          key={i}
          position={[x, 0, z]}
          rotation={[-Math.PI / 2, rot, 0]}
        >
          <planeGeometry args={[w, 0.018]} />
          <meshStandardMaterial
            color="#c8b89a"
            transparent
            opacity={0.6 + i * 0.04}
            roughness={1}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}

/* ================================================================
   内部 3D 组件（在 Canvas 上下文内运行）
   ================================================================ */

/** 石屑粒子 — 每次刻刀产生的碎石飞溅 */
function StoneChips({ active }: { active: boolean }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dataRef = useRef(
    Array.from({ length: 20 }, () => ({
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      life: 0,
    })),
  );
  const [visible, setVisible] = useState(false);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  // 触发爆发
  useEffect(() => {
    if (!active || !meshRef.current) return;
    setVisible(true);
    dataRef.current.forEach((p) => {
      // 垂直下切 → 石屑从石头顶面（y≈0.9）迸出
      p.pos.set(
        (Math.random() - 0.5) * 0.5,
        0.85 + Math.random() * 0.25,
        (Math.random() - 0.5) * 0.5,
      );
      p.vel.set(
        (Math.random() - 0.5) * 3.5,
        Math.random() * 3 + 1.2,
        (Math.random() - 0.5) * 3.5,
      );
      p.life = 1;
    });
  }, [active]);

  useFrame((_, delta) => {
    if (!visible || !meshRef.current) return;
    let anyAlive = false;
    dataRef.current.forEach((p, i) => {
      if (p.life <= 0) {
        dummy.scale.set(0, 0, 0);
      } else {
        anyAlive = true;
        p.life -= delta * 1.8;
        p.vel.y -= 6 * delta; // 重力
        p.pos.addScaledVector(p.vel, delta);
        dummy.position.copy(p.pos);
        const s = p.life * 0.04;
        dummy.scale.set(s, s, s);
      }
      dummy.updateMatrix();
      meshRef.current!.setMatrixAt(i, dummy.matrix);
    });
    meshRef.current.instanceMatrix.needsUpdate = true;
    if (!anyAlive) setVisible(false);
  });

  if (!visible) return null;
  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, 20]}>
      <sphereGeometry args={[1, 6, 6]} />
      <meshStandardMaterial color="#d4c5b5" roughness={0.8} />
    </instancedMesh>
  );
}

/** 刻刀 — 真正的垂直下切动画（从上方直刺入石头表面，然后上抽） */
function BladeSweep({ active }: { active: boolean }) {
  const groupRef = useRef<THREE.Group>(null);
  const meshRef = useRef<THREE.Mesh>(null);
  const progressRef = useRef(0);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!active) return;
    setVisible(true);
    progressRef.current = 0;
  }, [active]);

  useFrame((_, delta) => {
    if (!visible || !groupRef.current || !meshRef.current) return;
    progressRef.current += delta * 2.8;
    const t = Math.min(progressRef.current, 1);

    // 刀尖的 y 坐标: 从 y=2.5（空中）→ y=0.76（刚触碰到大理石表面）→ 0.60（切入1-2cm）→ 停顿 → 上抽
    let bladeY: number;
    if (t < 0.45) {
      // 阶段1：快速下切 (2.5 → 0.60)
      const t1 = t / 0.45;
      bladeY = 2.5 - t1 * 1.9;
    } else if (t < 0.65) {
      // 阶段2：切入表面停顿（0.60 处微震）
      const jitter = Math.sin(t * 80) * 0.012;
      bladeY = 0.60 + jitter;
    } else {
      // 阶段3：向上回抽 (0.60 → 2.2)
      const t3 = (t - 0.65) / 0.35;
      bladeY = 0.60 + t3 * 1.6;
    }

    // 刀身倾斜：插入时略向前倾（符合人手持刀下切的角度），回抽时回正
    const tilt = t < 0.65
      ? -0.18 + t * 0.10   // -0.18 → -0.115  向前倾
      : -0.115 + (t - 0.65) / 0.35 * 0.115; // 回正到 0

    groupRef.current.position.y = bladeY;
    groupRef.current.position.x = t < 0.65 ? 0.06 * Math.sin(t * Math.PI) : 0;
    groupRef.current.rotation.z = tilt;

    // 刀光在切入阶段可见，回抽时迅速淡出
    const mat = meshRef.current.material as THREE.MeshStandardMaterial;
    if (t < 0.55) {
      mat.opacity = 0.8;
    } else {
      mat.opacity = Math.max(0, 0.8 * (1 - (t - 0.55) / 0.45));
    }

    if (progressRef.current >= 1) {
      setVisible(false);
      if (groupRef.current) groupRef.current.position.y = 2.5;
    }
  });

  if (!visible) return null;
  return (
    <group ref={groupRef} position={[0, 2.5, 0]}>
      {/* 刀柄 — 接在刀身上方（刀身范围 0~0.70，刀柄中心 0.95） */}
      <mesh position={[0, 0.95, 0]}>
        <boxGeometry args={[0.06, 0.5, 0.06]} />
        <meshStandardMaterial color="#8B7355" roughness={0.6} metalness={0.2} />
      </mesh>
      {/* 刀身 — 底部即刀尖（相对 group y=0） */}
      <mesh ref={meshRef} rotation={[0, 0, -0.12]}>
        <boxGeometry args={[0.04, 0.70, 0.12]} />
        <meshStandardMaterial
          color="#d8d8d8"
          transparent
          opacity={0.8}
          metalness={0.85}
          roughness={0.15}
        />
      </mesh>
    </group>
  );
}

/** 巨石微震 */
function MarbleShake({ active, children }: { active: boolean; children: React.ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  const timeRef = useRef(0);

  useFrame((_, delta) => {
    if (!ref.current) return;
    if (active) {
      timeRef.current += delta * 45;
      ref.current.position.x = Math.sin(timeRef.current) * 0.018;
      ref.current.position.y = Math.cos(timeRef.current * 1.3) * 0.012;
      ref.current.rotation.z = Math.sin(timeRef.current * 0.7) * 0.012;
    } else {
      // 平滑归位
      ref.current.position.x *= 0.88;
      ref.current.position.y *= 0.88;
      ref.current.rotation.z *= 0.88;
      timeRef.current = 0;
    }
  });

  return <group ref={ref}>{children}</group>;
}

/* ================================================================
   主组件
   ================================================================ */
interface MarbleSceneProps {
  currentStep: number;       // 0-10，当前已完成刀数
  triggerStep: boolean;      // 每次变 true 触发一刀动画
  isCarving: boolean;        // 是否处于雕刻流程中
  sculptureModel: SculptureModel | null;
  className?: string;
}

export default function MarbleScene({
  currentStep,
  triggerStep,
  isCarving,
  sculptureModel,
  className,
}: MarbleSceneProps) {
  const marbleOpacity = getMarbleOpacity(currentStep);
  const stage = getCarvingStage(currentStep);
  const showSculpture = currentStep >= 5 && sculptureModel;

  return (
    <div className={`carving-scene-container ${className ?? ''}`}>
      <Canvas
        camera={{ position: [0, 1.8, 3.8], fov: 42 }}
        dpr={[1, 2]}
        gl={{ antialias: true, alpha: true }}
        style={{ background: 'transparent' }}
      >
        {/* 灯光 — GRIS watercolor: warm, soft, diffused */}
        <ambientLight intensity={0.45} color="#f5ede2" />
        <directionalLight
          position={[4, 6, 3]}
          intensity={0.95}
          color="#fff5e8"
          castShadow
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
        />
        <pointLight position={[-3, 3, 2]} intensity={0.3} color="#e0d0b8" />
        <pointLight position={[2, 1, -2]} intensity={0.15} color="#d8d0e0" />

        {/* 可震动的内容组 */}
        <MarbleShake active={triggerStep}>
          {/* 大理石巨石 */}
          {marbleOpacity > 0.01 && (
            <RoundedBox args={[1.4, 1.8, 1.2]} radius={0.12} smoothness={4} castShadow receiveShadow>
              <meshPhysicalMaterial
                color={MARBLE_COLOR}
                roughness={0.5}
                metalness={0.01}
                clearcoat={0.2}
                clearcoatRoughness={0.4}
                transparent={marbleOpacity < 1}
                opacity={marbleOpacity}
              />
            </RoundedBox>
          )}

          {/* 表面刀痕累积层（随刀数增加） */}
          <MarbleScars step={currentStep} />

          {/* 阶段性浮现的雕塑 */}
          {showSculpture && (
            <CarvingSculptureGroup model={sculptureModel} stage={stage} />
          )}
        </MarbleShake>

        {/* 刀光 + 石屑（不受震动影响） */}
        <BladeSweep active={triggerStep} />
        <StoneChips active={triggerStep} />

        {/* 地面柔和阴影 */}
        <ContactShadows
          position={[0, -1.05, 0]}
          opacity={0.35}
          scale={5}
          blur={2.5}
          far={3}
        />

        {/* 地面圆盘 */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.04, 0]} receiveShadow>
          <circleGeometry args={[2, 48]} />
          <meshStandardMaterial color="#e8e0d4" roughness={0.9} />
        </mesh>

        {/* 后处理效果 — GRIS: minimal bloom, watercolor softness */}
        <EffectComposer>
          <Bloom
            luminanceThreshold={0.92}
            luminanceSmoothing={0.65}
            intensity={0.15}
            mipmapBlur
          />
          <SMAA />
        </EffectComposer>
      </Canvas>

      {/* 进度指示（HTML 覆盖层） */}
      {isCarving && (
        <div className="carving-progress-overlay">
          <div className="carving-progress-bar">
            <div
              className="carving-progress-fill"
              style={{ width: `${(currentStep / TOTAL_STEPS) * 100}%` }}
            />
          </div>
          <span className="carving-progress-text">
            第 {Math.min(currentStep + 1, TOTAL_STEPS)} / {TOTAL_STEPS} 刀
            {currentStep >= 7 && currentStep < 10 && ' · 细化中…'}
            {currentStep >= 5 && currentStep < 7 && ' · 成形中…'}
            {currentStep < 5 && ' · 雕琢轮廓…'}
            {currentStep >= TOTAL_STEPS && ' · 完成！'}
          </span>
        </div>
      )}
    </div>
  );
}
