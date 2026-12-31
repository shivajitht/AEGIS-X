import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import * as THREE from 'three';
import type { InfraNode } from '../types';
import { HoloPart, type HoloTheme } from './holoMaterials';

interface BuildingProps {
  node: InfraNode;
  theme: HoloTheme;
  reducedMotion: boolean;
  isCritical: boolean;
  isWarning: boolean;
}

function useGeo<T extends THREE.BufferGeometry>(factory: () => T, deps: any[] = []): T {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const geo = useMemo(factory, deps);
  useEffect(() => () => geo.dispose(), [geo]);
  return geo;
}

/** True hyperbolic cooling tower profile via LatheGeometry */
function createHyperbolicTowerGeo(height = 4.6, baseR = 1.25, waistR = 0.72, topR = 0.92): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 18; i++) {
    const t = i / 18;
    const y = t * height;
    const r =
      t < 0.66
        ? waistR + (baseR - waistR) * Math.pow(1 - t / 0.66, 1.48)
        : waistR + (topR - waistR) * Math.pow((t - 0.66) / 0.34, 1.32);
    pts.push(new THREE.Vector2(r, y));
  }
  return new THREE.LatheGeometry(pts, 24);
}

/** 1. HELIOS MAIN POWER PLANT (PWR-01): Monumental industrial generation complex */
const PowerPlantModel: React.FC<BuildingProps> = ({ theme, reducedMotion, isCritical }) => {
  const vapor1 = useRef<THREE.Mesh>(null);
  const vapor2 = useRef<THREE.Mesh>(null);
  const coilRef = useRef<THREE.Mesh>(null);

  const baseGeo = useGeo(() => new THREE.BoxGeometry(6.2, 0.18, 4.6));
  const towerGeo = useGeo(() => createHyperbolicTowerGeo(4.75, 1.22, 0.7, 0.9));
  const collarGeo = useGeo(() => new THREE.TorusGeometry(0.9, 0.06, 8, 28));
  const hallGeo = useGeo(() => new THREE.BoxGeometry(3.2, 1.85, 2.2));
  const clerestoryGeo = useGeo(() => new THREE.BoxGeometry(2.8, 0.55, 1.45));
  const boilerGeo = useGeo(() => new THREE.BoxGeometry(1.6, 2.9, 1.75));
  const stackGeo = useGeo(() => new THREE.CylinderGeometry(0.18, 0.28, 5.4, 12));
  const xfmrGeo = useGeo(() => new THREE.BoxGeometry(0.75, 0.95, 0.62));
  const bushGeo = useGeo(() => new THREE.CylinderGeometry(0.06, 0.08, 0.58, 6));
  const pylonGeo = useGeo(() => new THREE.ConeGeometry(0.55, 3.6, 4, 4));
  const armGeo = useGeo(() => new THREE.BoxGeometry(1.5, 0.08, 0.08));

  useFrame((state) => {
    if (reducedMotion) return;
    const t = state.clock.getElapsedTime();
    if (coilRef.current) coilRef.current.rotation.y = t * (isCritical ? 3.5 : 1.1);
    [vapor1.current, vapor2.current].forEach((m, i) => {
      if (!m) return;
      const cyc = (t * 0.42 + i * 0.5) % 1;
      m.position.y = 4.95 + cyc * 1.15;
      const s = 0.95 + cyc * 0.45;
      m.scale.set(s, s, 1);
      (m.material as THREE.MeshBasicMaterial).opacity = (1 - cyc) * 0.55;
    });
  });

  return (
    <group>
      <HoloPart geometry={baseGeo} theme={theme} position={[0, 0.09, 0]} />
      {/* Twin Soaring Hyperbolic Cooling Towers */}
      <HoloPart geometry={towerGeo} theme={theme} position={[-1.65, 0.18, -0.95]} edgeThreshold={28} />
      <HoloPart geometry={collarGeo} theme={theme} position={[-1.65, 4.92, -0.95]} rotation={[Math.PI / 2, 0, 0]} />
      <HoloPart geometry={towerGeo} theme={theme} position={[0.95, 0.18, -1.05]} scale={[0.92, 0.88, 0.92]} edgeThreshold={28} />
      <HoloPart geometry={collarGeo} theme={theme} position={[0.95, 4.35, -1.05]} rotation={[Math.PI / 2, 0, 0]} scale={[0.84, 0.84, 0.84]} />

      {/* Rising holographic cooling rings */}
      <mesh ref={vapor1} position={[-1.65, 5.1, -0.95]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.58, 0.8, 24]} />
        <meshBasicMaterial color={theme.edgeMaterial.color} transparent opacity={0.45} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
      <mesh ref={vapor2} position={[0.95, 4.55, -1.05]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.5, 0.7, 24]} />
        <meshBasicMaterial color={theme.edgeMaterial.color} transparent opacity={0.45} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>

      {/* Main Turbine Generator Hall + Boiler House */}
      <HoloPart geometry={hallGeo} theme={theme} position={[-0.75, 1.1, 0.95]} />
      <HoloPart geometry={clerestoryGeo} theme={theme} position={[-0.75, 2.3, 0.95]} />
      <HoloPart geometry={boilerGeo} theme={theme} position={[1.35, 1.63, 0.95]} />

      {/* Triple Industrial Flue Stacks */}
      <HoloPart geometry={stackGeo} theme={theme} position={[-2.25, 2.88, 1.15]} />
      <HoloPart geometry={stackGeo} theme={theme} position={[-1.6, 2.55, 1.15]} scale={[0.86, 0.88, 0.86]} />
      <HoloPart geometry={stackGeo} theme={theme} position={[1.85, 3.1, 1.4]} scale={[0.78, 0.78, 0.78]} />

      {/* Step-up Transformer Switchyard */}
      {[0.35, 1.25, 2.15].map((tx, i) => (
        <group key={i} position={[tx, 0.65, -0.05]}>
          <HoloPart geometry={xfmrGeo} theme={theme} />
          <HoloPart geometry={bushGeo} theme={theme} position={[-0.18, 0.68, 0]} />
          <HoloPart geometry={bushGeo} theme={theme} position={[0.18, 0.68, 0]} />
        </group>
      ))}

      {/* Transmission Lattice Pylon */}
      <HoloPart geometry={pylonGeo} theme={theme} position={[2.45, 1.98, -1.25]} />
      <HoloPart geometry={armGeo} theme={theme} position={[2.45, 2.85, -1.25]} />
      <HoloPart geometry={armGeo} theme={theme} position={[2.45, 2.15, -1.25]} scale={[1.25, 1, 1]} />
      <mesh ref={coilRef} position={[2.45, 4.05, -1.25]} material={theme.solidGlowMaterial}>
        <octahedronGeometry args={[0.32, 0]} />
      </mesh>
    </group>
  );
};

/** 2. SUBSTATIONS & UTILITY BATTERY STORAGE (PWR-02..05) */
const SubstationModel: React.FC<BuildingProps> = ({ node, theme, reducedMotion }) => {
  const isBattery = node.code === 'PWR-03';
  const coilRef = useRef<THREE.Mesh>(null);

  const baseGeo = useGeo(() => new THREE.BoxGeometry(4.4, 0.16, 3.4));
  const controlGeo = useGeo(() => new THREE.BoxGeometry(1.75, 1.4, 1.35));
  const roofUnitGeo = useGeo(() => new THREE.BoxGeometry(0.65, 0.3, 0.55));
  const xfmrGeo = useGeo(() => new THREE.BoxGeometry(0.85, 1.25, 0.78));
  const bushGeo = useGeo(() => new THREE.CylinderGeometry(0.06, 0.08, 0.55, 6));
  const gantryPostGeo = useGeo(() => new THREE.BoxGeometry(0.14, 2.95, 0.14));
  const gantryBarGeo = useGeo(() => new THREE.BoxGeometry(3.5, 0.14, 0.16));
  const rackGeo = useGeo(() => new THREE.BoxGeometry(0.55, 1.65, 1.15));

  useFrame((state) => {
    if (coilRef.current && !reducedMotion) {
      coilRef.current.rotation.y = state.clock.getElapsedTime() * 1.5;
    }
  });

  if (isBattery) {
    return (
      <group>
        <HoloPart geometry={baseGeo} theme={theme} position={[0, 0.08, 0]} scale={[1.1, 1, 1.05]} />
        <HoloPart geometry={controlGeo} theme={theme} position={[1.45, 0.86, 0]} />
        <HoloPart geometry={roofUnitGeo} theme={theme} position={[1.45, 1.71, 0]} />
        {/* Two rows of modular utility-scale lithium battery banks */}
        {[-1.65, -0.9, -0.15, 0.6].map((bx, i) => (
          <React.Fragment key={i}>
            <HoloPart geometry={rackGeo} theme={theme} position={[bx, 0.98, -0.78]} />
            <HoloPart geometry={rackGeo} theme={theme} position={[bx, 0.98, 0.78]} />
          </React.Fragment>
        ))}
        {/* Illuminated charge bus bar overhead */}
        <mesh position={[-0.52, 2.05, 0]} material={theme.solidGlowMaterial}>
          <boxGeometry args={[3.15, 0.12, 1.8]} />
        </mesh>
      </group>
    );
  }

  return (
    <group>
      <HoloPart geometry={baseGeo} theme={theme} position={[0, 0.08, 0]} />
      <HoloPart geometry={controlGeo} theme={theme} position={[-1.15, 0.86, 0.8]} />
      <HoloPart geometry={roofUnitGeo} theme={theme} position={[-1.15, 1.7, 0.8]} />
      {/* Three heavy high-voltage transformers */}
      {[0.2, 1.08, 1.72].map((tx, i) => (
        <group key={i} position={[tx, 0.78, 0.72]}>
          <HoloPart geometry={xfmrGeo} theme={theme} scale={i === 2 ? [0.7, 0.9, 0.8] : [0.85, 1, 0.85]} />
          <HoloPart geometry={bushGeo} theme={theme} position={[-0.18, 0.82, 0]} />
          <HoloPart geometry={bushGeo} theme={theme} position={[0.18, 0.82, 0]} />
        </group>
      ))}
      {/* High-voltage double-tier steel gantry portal */}
      <HoloPart geometry={gantryPostGeo} theme={theme} position={[-1.65, 1.64, -0.95]} />
      <HoloPart geometry={gantryPostGeo} theme={theme} position={[0, 1.64, -0.95]} />
      <HoloPart geometry={gantryPostGeo} theme={theme} position={[1.65, 1.64, -0.95]} />
      <HoloPart geometry={gantryBarGeo} theme={theme} position={[0, 3.05, -0.95]} />
      <HoloPart geometry={gantryBarGeo} theme={theme} position={[0, 2.35, -0.95]} />
      {/* Glowing power relay core */}
      <mesh ref={coilRef} position={[0, 3.55, -0.95]} material={theme.solidGlowMaterial}>
        <octahedronGeometry args={[0.32, 0]} />
      </mesh>
    </group>
  );
};

/** 3. WATER TREATMENT COMPLEX / ELEVATED RESERVOIR / PUMPING STATION */
const WaterFacilityModel: React.FC<BuildingProps> = ({ node, theme, reducedMotion }) => {
  const arm1Ref = useRef<THREE.Mesh>(null);
  const arm2Ref = useRef<THREE.Mesh>(null);
  const isReservoir = node.code === 'WTR-02';
  const isPlant = node.code === 'WTR-01';

  const baseGeo = useGeo(() => new THREE.BoxGeometry(5.2, 0.16, 4.0));
  const basinGeo = useGeo(() => new THREE.CylinderGeometry(1.15, 1.22, 0.85, 28));
  const tankGeo = useGeo(() => new THREE.CylinderGeometry(0.76, 0.8, 2.15, 22));
  const domeGeo = useGeo(() => new THREE.SphereGeometry(0.76, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2));
  const hallGeo = useGeo(() => new THREE.BoxGeometry(2.15, 1.45, 1.45));
  const catwalkGeo = useGeo(() => new THREE.BoxGeometry(2.15, 0.12, 0.45));
  const pipeGeo = useGeo(() => new THREE.CylinderGeometry(0.14, 0.14, 2.8, 12));

  // Elevated water tower geometries
  const towerLegGeo = useGeo(() => new THREE.CylinderGeometry(0.12, 0.18, 3.4, 8));
  const towerDrumGeo = useGeo(() => new THREE.CylinderGeometry(1.58, 1.38, 1.65, 28));
  const towerCrownGeo = useGeo(() => new THREE.SphereGeometry(1.58, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2));
  const braceRingGeo = useGeo(() => new THREE.TorusGeometry(1.12, 0.06, 8, 28));

  useFrame((state) => {
    if (reducedMotion) return;
    const t = state.clock.getElapsedTime();
    if (arm1Ref.current) arm1Ref.current.rotation.y = t * 0.55;
    if (arm2Ref.current) arm2Ref.current.rotation.y = -t * 0.48;
  });

  if (isReservoir) {
    return (
      <group>
        <HoloPart geometry={baseGeo} theme={theme} position={[0, 0.08, 0]} scale={[0.78, 1, 0.85]} />
        {/* 6 Structural support columns */}
        {[0, 1, 2, 3, 4, 5].map((i) => {
          const a = (i / 6) * Math.PI * 2;
          return (
            <HoloPart
              key={i}
              geometry={towerLegGeo}
              theme={theme}
              position={[Math.cos(a) * 1.12, 1.85, Math.sin(a) * 1.12]}
            />
          );
        })}
        <HoloPart geometry={braceRingGeo} theme={theme} position={[0, 1.85, 0]} rotation={[Math.PI / 2, 0, 0]} />
        {/* Central riser pipe shaft */}
        <HoloPart geometry={tankGeo} theme={theme} position={[0, 1.8, 0]} scale={[0.55, 1.55, 0.55]} />
        {/* Elevated Reservoir Tank & Domed Roof */}
        <HoloPart geometry={towerDrumGeo} theme={theme} position={[0, 4.15, 0]} edgeThreshold={26} />
        <HoloPart geometry={towerCrownGeo} theme={theme} position={[0, 4.98, 0]} scale={[1, 0.44, 1]} edgeThreshold={28} />
        {/* Glowing strategic water level band */}
        <mesh position={[0, 4.35, 0]} rotation={[-Math.PI / 2, 0, 0]} material={theme.solidGlowMaterial}>
          <torusGeometry args={[1.56, 0.08, 8, 32]} />
        </mesh>
      </group>
    );
  }

  return (
    <group>
      <HoloPart geometry={baseGeo} theme={theme} position={[0, 0.08, 0]} scale={isPlant ? [1.08, 1, 1.05] : [0.85, 1, 0.85]} />
      {/* Primary circular clarifier settling basins with rotating skimmer arms */}
      <HoloPart geometry={basinGeo} theme={theme} position={[-1.35, 0.58, -0.78]} edgeThreshold={28} />
      <mesh ref={arm1Ref} position={[-1.35, 1.08, -0.78]} material={theme.solidGlowMaterial}>
        <boxGeometry args={[2.15, 0.08, 0.11]} />
      </mesh>
      {isPlant && (
        <>
          <HoloPart geometry={basinGeo} theme={theme} position={[-1.35, 0.58, 0.95]} scale={[0.88, 1, 0.88]} edgeThreshold={28} />
          <mesh ref={arm2Ref} position={[-1.35, 1.08, 0.95]} material={theme.solidGlowMaterial}>
            <boxGeometry args={[1.88, 0.08, 0.1]} />
          </mesh>
        </>
      )}

      {/* Tall cylindrical filtration silos with domes & overhead catwalk */}
      <HoloPart geometry={tankGeo} theme={theme} position={[1.05, 1.24, -0.9]} edgeThreshold={26} />
      <HoloPart geometry={domeGeo} theme={theme} position={[1.05, 2.31, -0.9]} scale={[1, 0.45, 1]} edgeThreshold={26} />
      <HoloPart geometry={tankGeo} theme={theme} position={[1.95, 1.05, 0.2]} scale={[0.82, 0.82, 0.82]} edgeThreshold={26} />
      <HoloPart geometry={catwalkGeo} theme={theme} position={[1.5, 2.15, -0.35]} rotation={[0, -0.7, 0]} />

      {/* Pumping & Chemical Treatment Hall */}
      <HoloPart geometry={hallGeo} theme={theme} position={[0.78, 0.88, 1.1]} />
      {/* Overhead horizontal pipe manifolds */}
      <HoloPart geometry={pipeGeo} theme={theme} position={[0.0, 1.12, -0.82]} rotation={[0, 0, Math.PI / 2]} />
      <HoloPart geometry={pipeGeo} theme={theme} position={[0.15, 0.85, 0.9]} rotation={[0, 0, Math.PI / 2]} scale={[0.85, 0.72, 0.85]} />
    </group>
  );
};

/** 4. HOSPITALS (HLT-01..04): Landmark multi-storey terraced medical campuses */
const HospitalModel: React.FC<BuildingProps> = ({ node, theme, reducedMotion }) => {
  const crossRef = useRef<THREE.Group>(null);
  const isFlagship = node.code === 'HLT-01';
  const isGeneral = node.code === 'HLT-02';
  const hMul = isFlagship ? 1.38 : isGeneral ? 1.05 : node.code === 'HLT-03' ? 0.82 : 0.65;

  const baseGeo = useGeo(() => new THREE.BoxGeometry(5.2, 0.18, 4.2));
  const podiumGeo = useGeo(() => new THREE.BoxGeometry(4.35, 1.25, 3.25));
  const towerGeo = useGeo(() => new THREE.BoxGeometry(2.15, 4.05 * hMul, 1.8));
  const crownGeo = useGeo(() => new THREE.BoxGeometry(1.55, 0.55, 1.25));
  const wingGeo = useGeo(() => new THREE.BoxGeometry(1.75, 2.75 * hMul, 1.65));
  const atriumGeo = useGeo(() => new THREE.BoxGeometry(1.05, 0.65, 0.78));
  const canopyGeo = useGeo(() => new THREE.BoxGeometry(1.9, 0.14, 1.05));
  const padGeo = useGeo(() => new THREE.CylinderGeometry(0.76, 0.76, 0.1, 28));
  const finGeo = useGeo(() => new THREE.BoxGeometry(0.1, 3.8 * hMul, 0.22));

  useFrame((state) => {
    if (crossRef.current && !reducedMotion) {
      crossRef.current.rotation.y = state.clock.getElapsedTime() * 0.85;
    }
  });

  const towerTop = 1.43 + 4.05 * hMul;
  const wingTop = 1.43 + 2.75 * hMul;

  return (
    <group>
      <HoloPart geometry={baseGeo} theme={theme} position={[0, 0.09, 0]} />
      {/* Wide ER & Diagnostics Podium */}
      <HoloPart geometry={podiumGeo} theme={theme} position={[0, 0.8, 0]} />
      {/* Ambulance Drive-Through Canopy */}
      <HoloPart geometry={canopyGeo} theme={theme} position={[0.15, 0.96, 1.88]} />
      {/* Main Multi-Storey Patient Tower */}
      <HoloPart geometry={towerGeo} theme={theme} position={[-0.85, 1.43 + (4.05 * hMul) / 2, -0.22]} />
      {/* Vertical architectural curtain-wall fins */}
      {[-1.55, -0.85, -0.15].map((fx, i) => (
        <HoloPart key={i} geometry={finGeo} theme={theme} position={[fx, 1.43 + (3.8 * hMul) / 2, 0.72]} />
      ))}
      {/* Mechanical Rooftop Penthouse Crown */}
      <HoloPart geometry={crownGeo} theme={theme} position={[-0.85, towerTop + 0.27, -0.22]} />
      {/* Secondary Surgical & Outpatient Wing */}
      <HoloPart geometry={wingGeo} theme={theme} position={[1.28, 1.43 + (2.75 * hMul) / 2, -0.1]} />
      {/* Elevated Glass Skybridges */}
      <HoloPart geometry={atriumGeo} theme={theme} position={[0.32, 1.43 + 1.3 * hMul, -0.16]} />
      {isFlagship && (
        <HoloPart geometry={atriumGeo} theme={theme} position={[0.32, 1.43 + 2.15 * hMul, -0.16]} />
      )}
      {/* Rooftop Illuminated Helipad with 'H' marking */}
      <HoloPart geometry={padGeo} theme={theme} position={[1.28, wingTop + 0.05, -0.1]} edgeThreshold={28} />
      <mesh position={[1.28, wingTop + 0.12, -0.1]} rotation={[-Math.PI / 2, 0, 0]} material={theme.solidGlowMaterial}>
        <ringGeometry args={[0.56, 0.67, 28]} />
      </mesh>
      <group position={[1.28, wingTop + 0.13, -0.1]}>
        <mesh position={[-0.18, 0, 0]} material={theme.solidGlowMaterial}><boxGeometry args={[0.08, 0.02, 0.42]} /></mesh>
        <mesh position={[0.18, 0, 0]} material={theme.solidGlowMaterial}><boxGeometry args={[0.08, 0.02, 0.42]} /></mesh>
        <mesh material={theme.solidGlowMaterial}><boxGeometry args={[0.36, 0.02, 0.08]} /></mesh>
      </group>
      {/* Rotating 3D Holographic Medical Cross Beacon */}
      <group ref={crossRef} position={[-0.85, towerTop + 1.15, -0.22]}>
        <mesh material={theme.solidGlowMaterial}><boxGeometry args={[0.92, 0.24, 0.2]} /></mesh>
        <mesh material={theme.solidGlowMaterial}><boxGeometry args={[0.24, 0.92, 0.2]} /></mesh>
      </group>
    </group>
  );
};

/** 5. TRANSPORTATION HUBS: Grand Metro Terminal, Cable-Stayed Skyway Bridge, Freight Port */
const TransportModel: React.FC<BuildingProps> = ({ node, theme, reducedMotion }) => {
  const train1 = useRef<THREE.Mesh>(null);
  const train2 = useRef<THREE.Mesh>(null);

  const baseGeo = useGeo(() => new THREE.BoxGeometry(5.8, 0.16, 3.6));
  const vaultGeo = useGeo(() => new THREE.CylinderGeometry(1.55, 1.55, 4.4, 20, 1, false, 0, Math.PI));
  const archGeo = useGeo(() => new THREE.TorusGeometry(1.64, 0.1, 8, 28, Math.PI));
  const clockTowerGeo = useGeo(() => new THREE.BoxGeometry(0.85, 4.4, 0.85));
  const spireGeo = useGeo(() => new THREE.ConeGeometry(0.32, 1.2, 4));
  const trackGeo = useGeo(() => new THREE.BoxGeometry(7.2, 0.08, 0.36));

  // Cable-stayed bridge geometries
  const deckGeo = useGeo(() => new THREE.BoxGeometry(6.8, 0.26, 1.55));
  const pylonGeo = useGeo(() => new THREE.BoxGeometry(0.3, 5.1, 0.32));
  const pierGeo = useGeo(() => new THREE.BoxGeometry(0.42, 1.45, 1.45));

  // Port / freight crane geometries
  const craneLegGeo = useGeo(() => new THREE.BoxGeometry(0.18, 3.6, 0.18));
  const craneBoomGeo = useGeo(() => new THREE.BoxGeometry(4.6, 0.24, 0.28));
  const containerGeo = useGeo(() => new THREE.BoxGeometry(1.15, 0.62, 0.68));
  const siloGeo = useGeo(() => new THREE.CylinderGeometry(0.55, 0.55, 2.35, 18));
  const warehouseGeo = useGeo(() => new THREE.BoxGeometry(2.6, 1.35, 1.5));

  useFrame((state) => {
    if (reducedMotion) return;
    const t = state.clock.getElapsedTime();
    if (train1.current) train1.current.position.x = ((t * 2.2) % 6.8) - 3.4;
    if (train2.current) train2.current.position.x = 3.4 - ((t * 1.9 + 2.0) % 6.8);
  });

  // Cable-Stayed Skyway Bridge (TRN-02)
  if (node.code === 'TRN-02') {
    return (
      <group rotation={[0, -0.32, 0]}>
        {/* Elevated Bridge Road Deck */}
        <HoloPart geometry={deckGeo} theme={theme} position={[0, 1.42, 0]} />
        {/* Support Piers descending to ground/river */}
        {[-1.85, 1.85].map((px, i) => (
          <group key={i} position={[px, 0, 0]}>
            <HoloPart geometry={pierGeo} theme={theme} position={[0, 0.72, 0]} />
            <HoloPart geometry={pylonGeo} theme={theme} position={[0, 2.55, -0.78]} />
            <HoloPart geometry={pylonGeo} theme={theme} position={[0, 2.55, 0.78]} />
            <mesh position={[0, 4.15, 0]} material={theme.solidGlowMaterial}>
              <boxGeometry args={[0.24, 0.14, 1.65]} />
            </mesh>
          </group>
        ))}
        {/* Fanned Suspension Cable Stays */}
        {[-1.85, 1.85].map((px, i) =>
          [-1.3, -0.82, -0.4, 0.4, 0.82, 1.3].map((dx, j) => (
            <React.Fragment key={`${i}-${j}`}>
              <Line
                points={[[px, 4.88, 0.78], [px + dx, 1.56, 0.78]]}
                color={theme.edgeMaterial.color.getStyle()}
                lineWidth={1.15}
                transparent
                opacity={0.78}
              />
              <Line
                points={[[px, 4.88, -0.78], [px + dx, 1.56, -0.78]]}
                color={theme.edgeMaterial.color.getStyle()}
                lineWidth={1.15}
                transparent
                opacity={0.78}
              />
            </React.Fragment>
          ))
        )}
        {/* Moving traffic light streaks */}
        <mesh ref={train1} position={[0, 1.62, 0.34]} material={theme.solidGlowMaterial}>
          <boxGeometry args={[0.85, 0.1, 0.22]} />
        </mesh>
        <mesh ref={train2} position={[0, 1.62, -0.34]} material={theme.solidGlowMaterial}>
          <boxGeometry args={[0.85, 0.1, 0.22]} />
        </mesh>
      </group>
    );
  }

  // Freight Depot / Harbor Automated Port (TRN-04, TRN-05)
  if (node.code === 'TRN-04' || node.code === 'TRN-05') {
    return (
      <group>
        <HoloPart geometry={baseGeo} theme={theme} position={[0, 0.08, 0]} />
        <HoloPart geometry={warehouseGeo} theme={theme} position={[-1.15, 0.84, -0.9]} />
        {/* Stacked intermodal shipping containers */}
        {[-1.55, -0.25, 1.05].map((cx, i) => (
          <HoloPart key={i} geometry={containerGeo} theme={theme} position={[cx, 0.47, 0.9]} />
        ))}
        <HoloPart geometry={containerGeo} theme={theme} position={[-0.9, 1.1, 0.9]} />
        <HoloPart geometry={containerGeo} theme={theme} position={[0.4, 1.1, 0.9]} />
        {/* Giant Automated Gantry Crane */}
        <HoloPart geometry={craneLegGeo} theme={theme} position={[-1.85, 1.96, -0.35]} />
        <HoloPart geometry={craneLegGeo} theme={theme} position={[0.85, 1.96, -0.35]} />
        <HoloPart geometry={craneBoomGeo} theme={theme} position={[0.15, 3.82, -0.35]} />
        {/* Fuel / Chemical Storage Silos */}
        <HoloPart geometry={siloGeo} theme={theme} position={[2.05, 1.34, -0.65]} edgeThreshold={26} />
        <HoloPart geometry={siloGeo} theme={theme} position={[2.05, 1.1, 0.65]} scale={[0.82, 0.82, 0.82]} edgeThreshold={26} />
      </group>
    );
  }

  // Monumental Vaulted Grand Metro Railway Station (TRN-01, TRN-03)
  return (
    <group>
      <HoloPart geometry={baseGeo} theme={theme} position={[0, 0.08, 0]} />
      {/* Dual railway corridors running through station */}
      <HoloPart geometry={trackGeo} theme={theme} position={[0, 0.2, -0.45]} />
      <HoloPart geometry={trackGeo} theme={theme} position={[0, 0.2, 0.45]} />
      {/* Vaulted Glass Station Roof */}
      <HoloPart geometry={vaultGeo} theme={theme} position={[0, 0.16, 0]} rotation={[0, 0, Math.PI / 2]} edgeThreshold={24} />
      {/* Five Heavy Structural Arch Ribs */}
      {[-1.95, -0.98, 0, 0.98, 1.95].map((ax, i) => (
        <HoloPart key={i} geometry={archGeo} theme={theme} position={[ax, 0.16, 0]} rotation={[0, Math.PI / 2, 0]} />
      ))}
      {/* Transit Control & Clock Tower */}
      <HoloPart geometry={clockTowerGeo} theme={theme} position={[2.25, 2.36, -1.25]} />
      <HoloPart geometry={spireGeo} theme={theme} position={[2.25, 5.15, -1.25]} />
      {/* High-speed holographic metro trains gliding through */}
      <mesh ref={train1} position={[0, 0.42, 0.45]} material={theme.solidGlowMaterial}>
        <boxGeometry args={[1.6, 0.28, 0.34]} />
      </mesh>
      <mesh ref={train2} position={[0, 0.42, -0.45]} material={theme.solidGlowMaterial}>
        <boxGeometry args={[1.45, 0.28, 0.34]} />
      </mesh>
    </group>
  );
};

/** 6. EMERGENCY RESPONSE HQ & FIRE/EMS STATIONS (EMG-01..04) */
const EmergencyModel: React.FC<BuildingProps> = ({ node, theme, reducedMotion, isCritical }) => {
  const radarRef = useRef<THREE.Group>(null);
  const isHQ = node.code === 'EMG-01';

  const baseGeo = useGeo(() => new THREE.BoxGeometry(4.6, 0.16, 3.8));
  const bunkerGeo = useGeo(() => new THREE.CylinderGeometry(1.75, 2.05, 1.9, 8));
  const deckGeo = useGeo(() => new THREE.CylinderGeometry(1.42, 1.6, 1.25, 8));
  const ringDeckGeo = useGeo(() => new THREE.CylinderGeometry(1.85, 1.85, 0.28, 8));
  const mastGeo = useGeo(() => new THREE.CylinderGeometry(0.08, 0.14, 2.35, 8));

  const garageGeo = useGeo(() => new THREE.BoxGeometry(3.25, 1.55, 2.35));
  const upperGeo = useGeo(() => new THREE.BoxGeometry(2.1, 1.0, 1.95));
  const watchTowerGeo = useGeo(() => new THREE.BoxGeometry(0.95, 3.45, 0.95));
  const bayGeo = useGeo(() => new THREE.BoxGeometry(0.62, 0.88, 0.08));

  useFrame((state) => {
    if (radarRef.current && !reducedMotion) {
      radarRef.current.rotation.y = state.clock.getElapsedTime() * (isCritical ? 4.2 : 1.75);
    }
  });

  if (isHQ) {
    return (
      <group>
        <HoloPart geometry={baseGeo} theme={theme} position={[0, 0.08, 0]} />
        <HoloPart geometry={bunkerGeo} theme={theme} position={[0, 1.11, 0]} />
        <HoloPart geometry={ringDeckGeo} theme={theme} position={[0, 2.18, 0]} />
        <HoloPart geometry={deckGeo} theme={theme} position={[0, 2.95, 0]} />
        <HoloPart geometry={mastGeo} theme={theme} position={[0, 4.72, 0]} />
        {/* Giant Spinning Radar Array + Volumetric Sweep Cone */}
        <group ref={radarRef} position={[0, 5.45, 0]}>
          <mesh rotation={[0.35, 0, 0]} material={theme.solidGlowMaterial}>
            <boxGeometry args={[1.65, 0.36, 0.12]} />
          </mesh>
          <mesh position={[0.95, -0.2, 0]} rotation={[0, 0, Math.PI / 2]}>
            <coneGeometry args={[0.45, 1.85, 16, 1, true]} />
            <meshBasicMaterial
              color={theme.edgeMaterial.color}
              transparent
              opacity={0.2}
              side={THREE.DoubleSide}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
        </group>
      </group>
    );
  }

  return (
    <group>
      <HoloPart geometry={baseGeo} theme={theme} position={[0, 0.08, 0]} />
      <HoloPart geometry={garageGeo} theme={theme} position={[-0.38, 0.94, 0.25]} />
      <HoloPart geometry={upperGeo} theme={theme} position={[-0.85, 2.21, 0.18]} />
      {/* Four Glowing Apparatus Bay Doors */}
      {[-1.5, -0.76, -0.02, 0.72].map((bx, i) => (
        <mesh key={i} position={[bx, 0.62, 1.44]} geometry={bayGeo} material={theme.solidGlowMaterial} />
      ))}
      {/* Tall Hose-Drying / Dispatch Watchtower */}
      <HoloPart geometry={watchTowerGeo} theme={theme} position={[1.45, 1.88, -0.42]} />
      <group ref={radarRef} position={[1.45, 4.02, -0.42]}>
        <mesh material={theme.solidGlowMaterial}>
          <octahedronGeometry args={[0.3, 0]} />
        </mesh>
      </group>
    </group>
  );
};

export const SectorBuilding: React.FC<BuildingProps> = (props) => {
  switch (props.node.sector) {
    case 'power':
      return props.node.code === 'PWR-01' ? <PowerPlantModel {...props} /> : <SubstationModel {...props} />;
    case 'water':
      return <WaterFacilityModel {...props} />;
    case 'healthcare':
      return <HospitalModel {...props} />;
    case 'transport':
      return <TransportModel {...props} />;
    case 'emergency':
      return <EmergencyModel {...props} />;
    default:
      return <SubstationModel {...props} />;
  }
};
