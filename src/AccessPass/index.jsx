import { useRef, useState, useCallback, useEffect, useLayoutEffect, forwardRef } from "react";
import * as THREE from "three";
import { Canvas, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { Physics } from "@react-three/rapier";
import { EffectComposer, Bloom } from "@react-three/postprocessing";
import { RectAreaLightUniformsLib } from "three/examples/jsm/lights/RectAreaLightUniformsLib.js";
import BoardingPassCard from "./BoardingPassCard.jsx";
import CardReader from "./CardReader.jsx";
import { WORLD, READER_BOTTOM_Y, pxPerUnit } from "./constants.js";
import { playSound } from "./sounds.js";

RectAreaLightUniformsLib.init();

function CameraRig() {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  useEffect(() => {
    const pxu = pxPerUnit(size.width, size.height);
    const worldH = size.height / pxu;
    const camY = WORLD.CAM_Y_PX / pxu;
    camera.position.set(
      0,
      camY,
      worldH / (2 * Math.tan(THREE.MathUtils.degToRad(WORLD.FOV / 2)))
    );
    camera.updateProjectionMatrix();
    const readerBottomPx = size.height / 2 - (READER_BOTTOM_Y - camY) * pxu;
    document.documentElement.style.setProperty(
      "--reader-bottom-px",
      `${readerBottomPx}px`
    );
  }, [camera, size]);
  return null;
}

function AreaLight() {
  const ref = useRef();
  useLayoutEffect(() => {
    ref.current?.lookAt(0, -0.4, 0);
  }, []);
  return (
    <rectAreaLight
      ref={ref}
      position={[0, 4.2, 3]}
      width={7}
      height={4}
      intensity={1.7}
      color="#fffdf7"
    />
  );
}

const AccessPass = forwardRef(function AccessPass({ onGranted, onSkip }, ref) {
  const [status, setStatus] = useState("idle");
  const done = useRef(false);
  const errorTimer = useRef();

  useEffect(() => () => clearTimeout(errorTimer.current), []);

  const handleSwiped = useCallback(() => {
    if (done.current) return;
    done.current = true;
    clearTimeout(errorTimer.current);
    setStatus("granted");
    playSound("sparkle");
    setTimeout(onGranted, 1000);
  }, [onGranted]);

  const handleZone = useCallback((near) => {
    setStatus((s) =>
      s === "granted" ? s : near ? "near" : s === "error" ? s : "idle"
    );
  }, []);

  const handleError = useCallback(() => {
    setStatus((s) => (s === "granted" ? s : "error"));
    clearTimeout(errorTimer.current);
    errorTimer.current = setTimeout(
      () => setStatus((s) => (s === "error" ? "idle" : s)),
      1800
    );
  }, []);

  return (
    <div className="pass-stage" ref={ref} style={{ background: WORLD.BG }}>
      <div className="pass-canvas">
        <Canvas
          shadows="soft"
          dpr={[1, 1.5]}
          camera={{ position: [0, 0, 13], fov: WORLD.FOV }}
          gl={{ alpha: true, antialias: false, powerPreference: "high-performance" }}
        >
          <CameraRig />
          <ambientLight intensity={1.05} />
          <directionalLight
            position={[4, 6, 6]}
            intensity={1.1}
            castShadow
            shadow-mapSize={[1024, 1024]}
            shadow-bias={-0.0001}
            shadow-normalBias={0.12}
            shadow-camera-near={0.5}
            shadow-camera-far={20}
            shadow-camera-left={-4}
            shadow-camera-right={4}
            shadow-camera-top={4}
            shadow-camera-bottom={-4}
          />
          <AreaLight />
          <Physics gravity={[0, -18, 0]} timeStep={1 / 60}>
            <BoardingPassCard
              status={status}
              onSwiped={handleSwiped}
              onZone={handleZone}
              onError={handleError}
            />
            <CardReader status={status} />
          </Physics>
          <color attach="background" args={[WORLD.BG]} />
          <EffectComposer multisampling={4}>
            <Bloom
              intensity={0.15}
              luminanceThreshold={1}
              luminanceSmoothing={0.05}
              mipmapBlur
            />
          </EffectComposer>
          <Environment resolution={128}>
            <group rotation={[-Math.PI / 3, 0, 1]}>
              <Lightformer intensity={1.4} position={[0, 3, 6]} scale={[8, 3, 1]} />
              <Lightformer
                intensity={1}
                position={[-6, 0, 4]}
                rotation={[0, Math.PI / 6, 0]}
                scale={[6, 3, 1]}
              />
              <Lightformer
                intensity={1}
                position={[6, 2, 4]}
                rotation={[0, -Math.PI / 6, 0]}
                scale={[6, 3, 1]}
              />
            </group>
          </Environment>
        </Canvas>
      </div>
      <p
        className={`pass-hint${status === "granted" ? "" : " shimmer"}`}
        aria-hidden="true"
      >
        {status === "granted" ? "Access granted" : "Swipe boarding pass to enter"}
      </p>
      <button className="skip-link" onClick={onSkip}>
        Skip
      </button>
      <div className={`pass-fade${status === "granted" ? " on" : ""}`} />
    </div>
  );
});

export default AccessPass;
