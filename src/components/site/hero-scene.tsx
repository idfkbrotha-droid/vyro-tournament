"use client";

import { Environment, Lightformer } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { onPointer, pointer } from "@/lib/pointer";

/** The Vyro "V", extruded and bevelled. */
function useMarkGeometry() {
  return useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-1.25, 1.05);
    shape.lineTo(-0.62, 1.05);
    shape.lineTo(0, -0.28);
    shape.lineTo(0.62, 1.05);
    shape.lineTo(1.25, 1.05);
    shape.lineTo(0.3, -1.05);
    shape.lineTo(-0.3, -1.05);
    shape.closePath();

    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth: 0.42,
      bevelEnabled: true,
      bevelThickness: 0.07,
      bevelSize: 0.06,
      bevelSegments: 6,
    });
    geometry.center();
    return geometry;
  }, []);
}

function Shards() {
  const group = useRef<THREE.Group>(null);
  const shards = useMemo(
    () =>
      Array.from({ length: 46 }, (_, i) => {
        // deterministic pseudo-random spread so server and client agree
        const a = Math.sin(i * 12.9898) * 43758.5453;
        const b = Math.sin(i * 78.233) * 12543.1234;
        const c = Math.sin(i * 39.425) * 9631.7711;
        const r1 = a - Math.floor(a);
        const r2 = b - Math.floor(b);
        const r3 = c - Math.floor(c);
        const radius = 2.3 + r1 * 2.4;
        const angle = r2 * Math.PI * 2;
        return {
          position: [
            Math.cos(angle) * radius,
            (r3 - 0.5) * 3.6,
            Math.sin(angle) * radius * 0.5 - 2.2,
          ] as [number, number, number],
          scale: 0.02 + r1 * 0.05,
          spin: 0.3 + r2 * 1.4,
          bright: r3 > 0.62,
        };
      }),
    [],
  );

  useFrame((state, dt) => {
    if (!group.current) return;
    group.current.rotation.y += dt * 0.06;
    group.current.children.forEach((child, i) => {
      child.rotation.x += dt * shards[i].spin;
      child.rotation.y += dt * shards[i].spin * 0.7;
      child.position.y +=
        Math.sin(state.clock.elapsedTime * 0.6 + i) * dt * 0.05;
    });
  });

  return (
    <group ref={group}>
      {shards.map((shard, i) => (
        <mesh key={i} position={shard.position} scale={shard.scale}>
          <octahedronGeometry args={[1, 0]} />
          {shard.bright ? (
            <meshBasicMaterial color="#ffd21f" toneMapped={false} />
          ) : (
            <meshStandardMaterial
              color="#1a1404"
              metalness={1}
              roughness={0.25}
            />
          )}
        </mesh>
      ))}
    </group>
  );
}

function Rig() {
  const rig = useRef<THREE.Group>(null);
  const mark = useRef<THREE.Mesh>(null);
  const ringA = useRef<THREE.Mesh>(null);
  const ringB = useRef<THREE.Mesh>(null);
  const light = useRef<THREE.PointLight>(null);
  const geometry = useMarkGeometry();
  const viewport = useThree((s) => s.viewport);
  const invalidate = useThree((s) => s.invalidate);

  useEffect(() => onPointer(() => invalidate()), [invalidate]);

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    const k = 1 - Math.exp(-dt * 4);
    const scroll = Math.min(window.scrollY / window.innerHeight, 2);
    const active = pointer.active ? 1 : 0;

    if (rig.current) {
      // lean toward the pointer, turn and rise as the page scrolls
      const targetY =
        pointer.nx * 0.55 * active + scroll * 2.4 + Math.sin(t * 0.4) * 0.12;
      const targetX =
        pointer.ny * 0.32 * active + Math.cos(t * 0.5) * 0.06 - scroll * 0.25;
      rig.current.rotation.y += (targetY - rig.current.rotation.y) * k;
      rig.current.rotation.x += (targetX - rig.current.rotation.x) * k;
      rig.current.position.y = Math.sin(t * 0.8) * 0.08 + scroll * 0.9;
      const scale = Math.min(viewport.width / 6.2, 0.8) * (1 + scroll * 0.35);
      rig.current.scale.setScalar(scale);
    }
    if (ringA.current) ringA.current.rotation.z += dt * 0.25;
    if (ringB.current) ringB.current.rotation.z -= dt * 0.18;

    // the pointer is a physical light in the scene
    if (light.current) {
      const lx = pointer.nx * (viewport.width / 2) * active;
      const ly = -pointer.ny * (viewport.height / 2) * active;
      light.current.position.x += (lx - light.current.position.x) * k * 1.6;
      light.current.position.y += (ly - light.current.position.y) * k * 1.6;
      light.current.intensity +=
        ((active ? 9 : 4) - light.current.intensity) * k;
    }
  });

  return (
    <>
      <pointLight
        ref={light}
        position={[0, 0, 2.2]}
        color="#ffd21f"
        intensity={8}
        distance={9}
      />
      <group ref={rig}>
        <mesh ref={mark} geometry={geometry}>
          <meshStandardMaterial
            color="#3a2c06"
            metalness={1}
            roughness={0.24}
            envMapIntensity={1.6}
          />
        </mesh>
        <mesh ref={ringA} rotation={[Math.PI / 2.4, 0.2, 0]}>
          <torusGeometry args={[2.05, 0.012, 12, 160]} />
          <meshBasicMaterial color="#ffd21f" toneMapped={false} />
        </mesh>
        <mesh ref={ringB} rotation={[Math.PI / 1.7, -0.5, 0]}>
          <torusGeometry args={[2.45, 0.006, 12, 160]} />
          <meshBasicMaterial
            color="#ffa800"
            toneMapped={false}
            transparent
            opacity={0.6}
          />
        </mesh>
      </group>
      <Shards />
    </>
  );
}

export default function HeroScene() {
  const wrap = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);

  // stop rendering once the hero has scrolled out of view
  useEffect(() => {
    if (!wrap.current) return;
    const observer = new IntersectionObserver(([entry]) =>
      setVisible(entry.isIntersecting),
    );
    observer.observe(wrap.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={wrap} className="size-full">
      <Canvas
        frameloop={visible ? "always" : "never"}
        dpr={[1, 1.5]}
        camera={{ position: [0, 0, 6.5], fov: 35 }}
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: "high-performance",
        }}
        style={{ pointerEvents: "none" }}
      >
        <ambientLight intensity={0.15} />
        <directionalLight
          position={[-4, 5, 3]}
          intensity={1.4}
          color="#fff1b8"
        />
        <Rig />
        {/* studio lighting built from light cards — no HDR download */}
        <Environment resolution={256} frames={1}>
          <Lightformer
            form="rect"
            intensity={7}
            color="#ffd21f"
            position={[0, 4, 3]}
            scale={[9, 2, 1]}
          />
          <Lightformer
            form="rect"
            intensity={3.5}
            color="#ffa800"
            position={[-5, 0, 1]}
            rotation-y={Math.PI / 2}
            scale={[6, 1.2, 1]}
          />
          <Lightformer
            form="rect"
            intensity={2.5}
            color="#fff6c9"
            position={[5, -1, 2]}
            rotation-y={-Math.PI / 2}
            scale={[5, 0.8, 1]}
          />
          <Lightformer
            form="rect"
            intensity={2.2}
            color="#ffd21f"
            position={[0, 2.5, 8]}
            rotation-y={Math.PI}
            scale={[14, 3, 1]}
          />
          <Lightformer
            form="rect"
            intensity={1.4}
            color="#ffa800"
            position={[-4, -3, 7]}
            rotation-y={Math.PI}
            scale={[5, 5, 1]}
          />
          <Lightformer
            form="ring"
            intensity={4}
            color="#ffd21f"
            position={[0, -3, 4]}
            scale={2.5}
          />
        </Environment>
      </Canvas>
    </div>
  );
}
