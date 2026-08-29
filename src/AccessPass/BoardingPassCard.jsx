import { useRef, useState, useMemo, useEffect, useCallback } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { RigidBody, CuboidCollider } from "@react-three/rapier";
import { createCardMaterials, makeCardUniforms } from "./cardMaterial.js";
import {
  CARD,
  READER,
  WORLD,
  SLOT_TOP,
  SLOT_X_RANGE,
  pxPerUnit,
  slotDepth,
} from "./constants.js";
import { playSound } from "./sounds.js";

const clamp = THREE.MathUtils.clamp;
const smoothstep = THREE.MathUtils.smoothstep;

function loadCardTextures() {
  const load = (url, mirror) => {
    const tex = new THREE.TextureLoader().load(url);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 16;
    if (mirror) {
      tex.wrapS = THREE.MirroredRepeatWrapping;
      tex.repeat.x = -1;
    }
    return tex;
  };
  return {
    front: load("/folio/boarding-pass.png"),
    back: load("/folio/boarding-pass-back.png", true),
  };
}

export default function BoardingPassCard({ status, onSwiped, onZone, onError }) {
  const rb = useRef();
  const [mode, setMode] = useState("hover");
  const [hoverable, setHoverable] = useState(false);
  const grabOffset = useRef(new THREE.Vector3());
  const rotZ = useRef(0);
  const tiltX = useRef(0);
  const depthZ = useRef(0);
  const prevX = useRef(0);
  const prevY = useRef(WORLD.HOVER_Y);
  const inSlot = useRef(false);
  const lastCollide = useRef(0);
  const errorClock = useRef(0);
  const swiped = useRef(false);
  const stuckTime = useRef(0);
  const fallTime = useRef(0);
  const opacity = useRef(1);
  const mats = useRef([]);
  const span = useRef(null);
  const respawnTimer = useRef();
  const rayPoint = useMemo(() => new THREE.Vector3(), []);
  const rayDir = useMemo(() => new THREE.Vector3(), []);
  const quat = useMemo(() => new THREE.Quaternion(), []);
  const euler = useMemo(() => new THREE.Euler(), []);
  const spring = useRef({ curve: 0, curveV: 0, slant: 0, slantV: 0, x: 0, vx: 0, y: WORLD.HOVER_Y, vy: 0 });

  const textures = useMemo(() => loadCardTextures(), []);
  const uniforms = useMemo(() => makeCardUniforms(), []);
  const geometry = useMemo(
    () => new THREE.PlaneGeometry(CARD.W, CARD.H, 90, 18),
    []
  );
  const materials = useMemo(
    () => createCardMaterials(textures.front, textures.back, uniforms),
    [textures, uniforms]
  );

  const size = useThree((s) => s.size);
  const pxu = pxPerUnit(size.width, size.height);
  const halfWorldW = size.width / pxu / 2;
  const halfWorldH = size.height / pxu / 2;

  useEffect(() => {
    mats.current = [materials.front, materials.back];
  }, [materials]);

  useEffect(() => {
    if (!hoverable) return;
    document.body.style.cursor = mode === "drag" ? "grabbing" : "grab";
    return () => {
      document.body.style.cursor = "auto";
    };
  }, [hoverable, mode]);

  useEffect(() => () => clearTimeout(respawnTimer.current), []);

  const setOpacity = (v) => {
    opacity.current = v;
    mats.current.forEach((m) => m && (m.opacity = v));
  };

  const respawn = () => {
    stuckTime.current = 0;
    fallTime.current = 0;
    setOpacity(0);
    setMode("hidden");
    respawnTimer.current = setTimeout(() => {
      const b = rb.current;
      if (b) {
        b.setTranslation({ x: 0, y: WORLD.HOVER_Y, z: 0 }, true);
        b.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
        b.setLinvel({ x: 0, y: 0, z: 0 }, true);
        b.setAngvel({ x: 0, y: 0, z: 0 }, true);
      }
      setMode("hover");
    }, WORLD.RESPAWN_MS);
  };

  useFrame((state, dt) => {
    const body = rb.current;
    if (!body) return;
    const t = state.clock.elapsedTime;
    const d = Math.min(dt, 0.05) || 0.016;
    const pos = body.translation();
    const s = spring.current;
    const vy = (pos.y - s.y) / d;
    const ay = (vy - s.vy) / d;
    s.y = pos.y;
    s.vy = vy;
    const vx = (pos.x - s.x) / d;
    const ax = (vx - s.vx) / d;
    s.x = pos.x;
    s.vx = vx;
    const curveTarget = 0.16 + clamp(ay * 0.024, -0.6, 0.6);
    const slantTarget = clamp(-ax * 0.024, -0.5, 0.5);
    s.curveV += ((curveTarget - s.curve) * 120 - s.curveV * 13) * d;
    s.curve += s.curveV * d;
    s.slantV += ((slantTarget - s.slant) * 120 - s.slantV * 13) * d;
    s.slant += s.slantV * d;
    const bendFade = smoothstep(pos.y, 0.25, 0.6);
    uniforms.uCurve.value = s.curve * bendFade;
    uniforms.uSlant.value = s.slant * bendFade;

    if (opacity.current < 1 && mode === "hover") {
      setOpacity(Math.min(1, opacity.current + d / WORLD.FADE_IN_S));
    }

    if (mode === "hover") {
      body.setNextKinematicTranslation({
        x: Math.sin(t * 0.5) * 0.05,
        y: WORLD.HOVER_Y + Math.sin(t * 1.2) * 0.1,
        z: 0,
      });
      euler.set(Math.sin(t * 0.7) * 0.09, Math.sin(t * 0.4) * 0.06, Math.sin(t * 0.9) * 0.08);
      body.setNextKinematicRotation(quat.setFromEuler(euler));
    } else if (mode === "drag") {
      rayPoint.set(state.pointer.x, state.pointer.y, 0.5).unproject(state.camera);
      rayDir.copy(rayPoint).sub(state.camera.position).normalize();
      rayPoint.add(rayDir.multiplyScalar(state.camera.position.length()));
      const cos = Math.cos(rotZ.current);
      const sin = Math.sin(rotZ.current);
      let x = rayPoint.x - (grabOffset.current.x * cos - grabOffset.current.y * sin);
      let y = rayPoint.y - (grabOffset.current.x * sin + grabOffset.current.y * cos);
      let slot = false;
      if (Math.abs(x) < SLOT_X_RANGE && y < SLOT_TOP) {
        if (prevY.current >= SLOT_TOP - 0.12) {
          y = SLOT_TOP;
          slot = true;
        } else {
          x = (x >= 0 ? 1 : -1) * Math.max(Math.abs(x), SLOT_X_RANGE);
        }
      }
      prevY.current = y;
      const dx = x - prevX.current;
      prevX.current = x;
      let targetRotZ;
      let targetDepth = 0;
      if (slot) {
        const overhang = Math.abs(x) - READER.SLOT_W / 2;
        if (overhang > 0) {
          targetRotZ = -Math.sign(x) * Math.min(overhang * 0.9, 0.85);
          targetDepth = overhang * 0.36;
        } else {
          targetRotZ = 0;
        }
      } else {
        targetRotZ =
          clamp(grabOffset.current.x * 0.28, -0.35, 0.35) +
          clamp(-dx * 4, -0.3, 0.3);
      }
      if (slot && !inSlot.current) playSound("press");
      inSlot.current = slot;
      rotZ.current += (targetRotZ - rotZ.current) * Math.min(1, d * (slot ? 8 : 4.5));
      tiltX.current += ((slot ? READER.ANGLE : 0) - tiltX.current) * Math.min(1, d * 10);
      depthZ.current += ((slot ? slotDepth(y) : 0) - depthZ.current) * Math.min(1, d * 12);
      body.setNextKinematicTranslation({ x, y: y - targetDepth, z: depthZ.current });
      body.setNextKinematicRotation(quat.setFromEuler(euler.set(tiltX.current, 0, rotZ.current)));

      if (status !== "granted") {
        const zone = Math.abs(y - SLOT_TOP) < WORLD.SLOT_TOL;
        onZone(zone);
        if (zone) {
          if (!span.current) span.current = { min: x, max: x };
          span.current.min = Math.min(span.current.min, x);
          span.current.max = Math.max(span.current.max, x);
          if (
            span.current.max - span.current.min > WORLD.TRAVERSE_SPAN &&
            !swiped.current
          ) {
            swiped.current = true;
            onSwiped();
          }
        } else {
          if (
            span.current &&
            !swiped.current &&
            performance.now() - errorClock.current > 600
          ) {
            errorClock.current = performance.now();
            playSound("error");
            onError();
          }
          span.current = null;
        }
      }
    } else if (mode === "fall") {
      fallTime.current += dt;
      const bottom = -halfWorldH - CARD.W;
      const vel = body.linvel();
      const speed = Math.abs(vel.x) + Math.abs(vel.y) + Math.abs(vel.z);
      stuckTime.current = speed < 0.25 ? stuckTime.current + dt : 0;
      if (pos.y < bottom || stuckTime.current > 1.2 || fallTime.current > 4) {
        respawn();
      }
    }
  });

  const handlePointerDown = useCallback((e) => {
    e.stopPropagation();
    try {
      e.target.setPointerCapture(e.pointerId);
    } catch {}
    clearTimeout(respawnTimer.current);
    const pos = rb.current.translation();
    grabOffset.current
      .copy(e.point)
      .sub(rayPoint.set(pos.x, pos.y, pos.z));
    prevX.current = pos.x;
    prevY.current = pos.y;
    span.current =
      Math.abs(pos.y - SLOT_TOP) < WORLD.SLOT_TOL
        ? { min: pos.x, max: pos.x }
        : null;
    stuckTime.current = 0;
    fallTime.current = 0;
    setMode("drag");
  }, []);

  const handlePointerUp = useCallback(
    (e) => {
      e.stopPropagation();
      try {
        e.target.releasePointerCapture(e.pointerId);
      } catch {}
      const body = rb.current;
      let x;
      let y;
      if (e.pointer) {
        const cos = Math.cos(rotZ.current);
        const sin = Math.sin(rotZ.current);
        x =
          e.pointer.x * halfWorldW -
          (grabOffset.current.x * cos - grabOffset.current.y * sin);
        y =
          e.pointer.y * halfWorldH -
          (grabOffset.current.x * sin + grabOffset.current.y * cos);
        if (Math.abs(x) < SLOT_X_RANGE && y < SLOT_TOP) {
          if (prevY.current >= SLOT_TOP - 0.12) {
            y = SLOT_TOP;
          } else {
            x = (x >= 0 ? 1 : -1) * Math.max(Math.abs(x), SLOT_X_RANGE);
          }
        }
        const inZone = Math.abs(y - SLOT_TOP) < WORLD.SLOT_TOL;
        body.setTranslation({ x, y, z: inZone ? slotDepth(y) : depthZ.current }, true);
      } else {
        const pos = body.translation();
        x = pos.x;
        y = pos.y;
      }
      const inZone = Math.abs(y - SLOT_TOP) < WORLD.SLOT_TOL;
      if (
        !swiped.current &&
        span.current &&
        inZone &&
        Math.max(span.current.max, x) - Math.min(span.current.min, x) >
          WORLD.TRAVERSE_SPAN
      ) {
        swiped.current = true;
        onSwiped();
      }
      span.current = null;
      onZone(false);
      setMode("fall");
      if (inZone) {
        body.setLinvel({ x: 0, y: 0, z: 0 }, true);
        body.setAngvel({ x: 0, y: 0, z: 0 }, true);
        body.setRotation(quat.setFromEuler(euler.set(READER.ANGLE, 0, 0)), true);
        playSound("press");
      } else {
        body.setAngvel({ x: 0.9, y: 0.5, z: (Math.random() - 0.5) * 1.4 }, true);
        body.setLinvel({ x: -rotZ.current * 1.6, y: 0.3, z: 0 }, true);
      }
      inSlot.current = false;
    },
    [onSwiped, onZone, halfWorldW, halfWorldH]
  );

  const handleCollisionEnter = useCallback(() => {
    const now = performance.now();
    if (now - lastCollide.current < 90 || mode === "hidden") return;
    const vel = rb.current?.linvel();
    const speed = vel ? Math.hypot(vel.x, vel.y, vel.z) : 0;
    if (speed < 0.5) return;
    lastCollide.current = now;
    playSound("press");
  }, [mode]);

  return (
    <RigidBody
      ref={rb}
      position={[0, WORLD.HOVER_Y, 0]}
      type={mode === "fall" || mode === "hidden" ? "dynamic" : "kinematicPosition"}
      colliders={false}
      ccd
      gravityScale={0.8}
      angularDamping={1.2}
      linearDamping={1.1}
      onCollisionEnter={handleCollisionEnter}
    >
      <CuboidCollider
        args={[CARD.W / 2, CARD.H / 2, CARD.T / 2]}
        restitution={0.22}
        friction={0.35}
      />
      <group
        onPointerOver={() => setHoverable(true)}
        onPointerOut={() => setHoverable(false)}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
      >
        <mesh
          geometry={geometry}
          material={materials.front}
          position={[0, 0, CARD.T / 2]}
          renderOrder={-2}
          castShadow
        />
        <mesh
          geometry={geometry}
          material={materials.back}
          position={[0, 0, -CARD.T / 2]}
          renderOrder={-2}
        />
      </group>
    </RigidBody>
  );
}
