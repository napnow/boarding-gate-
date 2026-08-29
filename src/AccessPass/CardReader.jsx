import { useMemo, useEffect } from "react";
import { RoundedBox } from "@react-three/drei";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { createNoiseTexture, initLcdSet } from "./textures.js";
import { READER, STATUS_COLORS } from "./constants.js";

export default function CardReader({ status }) {
  const noiseMap = useMemo(() => createNoiseTexture("#FFFFFF", 900), []);
  const lcd = useMemo(() => initLcdSet(), []);

  useEffect(() => {
    lcd.drawState(status);
  }, [lcd, status]);

  const { SLOT_W, ANGLE, H, Y, XC, Z0, DEPTH, RAIL_T, BASE, DW, LCD } = READER;
  const railDepth = DEPTH - Z0;
  const railZ = (Z0 + DEPTH) / 2;
  const housingDepth = DEPTH - RAIL_T;
  const housingZ = (RAIL_T + DEPTH) / 2;
  const trayW = 2 * RAIL_T + BASE + 2 * DW;
  const trayZ = -BASE / 2;

  const color =
    status === "granted"
      ? STATUS_COLORS.granted
      : status === "near"
        ? STATUS_COLORS.near
        : status === "error"
          ? STATUS_COLORS.error
          : STATUS_COLORS.idle;

  const lcdKey =
    status === "granted"
      ? "granted"
      : status === "near"
        ? "near"
        : status === "error"
          ? "error"
          : "idle";

  return (
    <RigidBody
      type="fixed"
      position={[0, Y, 0]}
      rotation={[ANGLE, 0, 0]}
      colliders={false}
    >
      <CuboidCollider
        args={[SLOT_W / 2, H / 2, railDepth / 2]}
        position={[0, XC, railZ]}
        restitution={0.15}
        friction={0.4}
      />
      <CuboidCollider
        args={[SLOT_W / 2, H / 2, railDepth / 2]}
        position={[0, XC, -railZ]}
        restitution={0.15}
        friction={0.4}
      />
      <CuboidCollider
        args={[SLOT_W / 2, 0.3, 0.35]}
        position={[0, -0.15, 0]}
        restitution={0.05}
        friction={0.9}
      />
      <RoundedBox
        args={[SLOT_W, H, housingDepth]}
        radius={0.08}
        smoothness={6}
        position={[0, XC, housingZ]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial map={noiseMap} roughness={0.85} metalness={0.03} />
      </RoundedBox>
      <RoundedBox
        args={[SLOT_W, H, housingDepth]}
        radius={0.08}
        smoothness={6}
        position={[0, XC, -housingZ - BASE]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial map={noiseMap} roughness={0.85} metalness={0.03} />
      </RoundedBox>
      <mesh position={[0, -0.15, trayZ]}>
        <boxGeometry args={[SLOT_W - 0.06, 0.6, trayW]} />
        <meshStandardMaterial color="#1c1b19" roughness={0.7} />
      </mesh>
      <RoundedBox
        args={LCD.BOX}
        radius={0.03}
        smoothness={4}
        position={[0, LCD.Y, LCD.BOX_Z]}
      >
        <meshStandardMaterial color="#232322" roughness={0.5} metalness={0.1} />
      </RoundedBox>
      <mesh position={[0, LCD.Y, LCD.PLANE_Z]}>
        <planeGeometry args={LCD.PLANE} />
        <meshBasicMaterial map={lcd.tex} toneMapped={false} />
      </mesh>
      <group position={[LCD.LED_X, LCD.Y, DEPTH]}>
        <mesh position={[0, 0, 0.002]}>
          <circleGeometry args={[0.066, 32]} />
          <meshStandardMaterial color="#141412" roughness={0.5} metalness={0.2} />
        </mesh>
        <mesh position={[0, 0, 0.018]}>
          <torusGeometry args={[0.052, 0.012, 12, 32]} />
          <meshStandardMaterial color="#4a4a46" roughness={0.35} metalness={0.65} />
        </mesh>
        <mesh position={[0, 0, 0.018]} scale={[1, 1, 0.32]}>
          <sphereGeometry args={[0.038, 24, 24]} />
          <meshPhysicalMaterial
            color={color}
            emissive={color}
            emissiveIntensity={status === "idle" ? 0.2 : 2.6}
            roughness={0.12}
            metalness={0}
            clearcoat={1}
            clearcoatRoughness={0.04}
            toneMapped={false}
          />
        </mesh>
        {status !== "idle" && (
          <>
            <mesh position={[0, 0, 0.038]}>
              <circleGeometry args={[0.11, 28]} />
              <meshBasicMaterial
                color={color}
                transparent
                opacity={0.16}
                depthWrite={false}
                toneMapped={false}
              />
            </mesh>
            <pointLight
              color={color}
              intensity={0.5}
              distance={0.7}
              decay={2}
              position={[0, 0, 0.08]}
            />
          </>
        )}
      </group>
    </RigidBody>
  );
}
