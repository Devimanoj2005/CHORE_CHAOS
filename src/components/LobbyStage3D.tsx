import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

interface LobbyStage3DProps {
  avatarId: string;
  outfitId: string;
  hatId: string;
  accessoryId: string;
  petSkin: string;
  celebrateNonce: number;
  onHeroTap?: () => void;
}

const AVATAR_PALETTES: Record<string, { primary: number; secondary: number; accent: number; skin: number }> = {
  adventurer: { primary: 0x8b35ff, secondary: 0x42b9ff, accent: 0xff8a24, skin: 0xffd7ba },
  knight: { primary: 0x2563eb, secondary: 0x94a3b8, accent: 0xffc928, skin: 0xffdfc4 },
  mage: { primary: 0xec4899, secondary: 0x7c3aed, accent: 0xffe066, skin: 0xfce0d2 },
  ranger: { primary: 0x10b981, secondary: 0x92400e, accent: 0xffc928, skin: 0xf5cbb0 },
  rogue: { primary: 0xff6b24, secondary: 0x1e293b, accent: 0x38bdf8, skin: 0xffd4b8 },
  alchemist: { primary: 0xa855f7, secondary: 0x14b8a6, accent: 0xffc928, skin: 0xfbe2d4 },
};

function disposeObject3D(root: THREE.Object3D) {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry?.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => {
        if (!m) return;
        for (const val of Object.values(m)) {
          if (val && typeof val === 'object' && 'isTexture' in val) {
            (val as THREE.Texture).dispose();
          }
        }
        m.dispose();
      });
    }
  });
}

function buildSkyTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.0, '#1084FF');
    grad.addColorStop(0.38, '#3FB6FF');
    grad.addColorStop(0.72, '#8AD8FF');
    grad.addColorStop(1.0, '#BCEAFF');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 32, 512);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildHeroModel(
  avatarId: string,
  outfitId: string,
  hatId: string,
  accessoryId: string,
): {
  root: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftEye: THREE.Mesh;
  rightEye: THREE.Mesh;
  capeMesh: THREE.Mesh | null;
} {
  const pal = AVATAR_PALETTES[avatarId] || AVATAR_PALETTES.adventurer;

  let bodyColor = pal.primary;
  let trimColor = pal.accent;
  let pantsColor = pal.secondary;

  if (outfitId === 'outfit_cyber') {
    bodyColor = 0x2a1459;
    trimColor = 0xff8a24;
    pantsColor = 0x162447;
  } else if (outfitId === 'outfit_royal') {
    bodyColor = 0xd92672;
    trimColor = 0xffc928;
    pantsColor = 0x3b1278;
  }

  const root = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.36, metalness: 0.08 });
  const trimMat = new THREE.MeshStandardMaterial({ color: trimColor, roughness: 0.28, metalness: 0.25 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.45, metalness: 0.05 });
  const skinMat = new THREE.MeshStandardMaterial({ color: pal.skin, roughness: 0.42, metalness: 0.02 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x240b4b, roughness: 0.4, metalness: 0.1 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x120329, roughness: 0.15, metalness: 0.1 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xffc928, roughness: 0.22, metalness: 0.72 });

  // Torso (chunky Stumble-Guys style rounded bean torso)
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.56, 0.52, 12, 24), bodyMat);
  torso.position.y = 1.25;
  torso.scale.set(1.06, 1.0, 0.9);
  torso.castShadow = true;
  root.add(torso);

  // Waist belt + buckle
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.53, 0.065, 10, 28), shoeMat);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 0.96;
  belt.scale.set(1.04, 0.9, 1);
  root.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.08), goldMat);
  buckle.position.set(0, 0.96, 0.51);
  root.add(buckle);

  // Outfit details
  let capeMesh: THREE.Mesh | null = null;
  if (outfitId === 'outfit_cyber') {
    const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), new THREE.MeshStandardMaterial({
      color: 0x42b9ff,
      emissive: 0x42b9ff,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    }));
    chestCore.position.set(0, 1.32, 0.52);
    root.add(chestCore);

    const padGeo = new THREE.SphereGeometry(0.22, 14, 14);
    const leftPad = new THREE.Mesh(padGeo, trimMat);
    leftPad.position.set(-0.62, 1.56, 0);
    leftPad.scale.set(1, 0.65, 1);
    const rightPad = leftPad.clone();
    rightPad.position.x = 0.62;
    root.add(leftPad, rightPad);
  } else if (outfitId === 'outfit_royal') {
    const capeGeo = new THREE.CylinderGeometry(0.45, 0.78, 1.15, 14, 1, true, Math.PI * 0.68, Math.PI * 0.64);
    const capeMat = new THREE.MeshStandardMaterial({
      color: 0x8b35ff,
      roughness: 0.55,
      side: THREE.DoubleSide,
    });
    capeMesh = new THREE.Mesh(capeGeo, capeMat);
    capeMesh.position.set(0, 1.18, -0.2);
    capeMesh.rotation.x = 0.14;
    capeMesh.castShadow = true;
    root.add(capeMesh);

    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.08, 10, 24), goldMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 1.66;
    root.add(collar);
  } else {
    // Hoodie collar + bunny-ear hood flap
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.1, 12, 24), trimMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 1.64;
    root.add(collar);

    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.24, 0.12), trimMat);
    pocket.position.set(0, 1.16, 0.48);
    root.add(pocket);
  }

  // Legs & boots
  const buildLeg = (side: -1 | 1) => {
    const legGroup = new THREE.Group();
    legGroup.position.set(side * 0.28, 0.85, 0);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.34, 8, 14), pantsMat);
    thigh.position.y = -0.26;
    thigh.castShadow = true;
    legGroup.add(thigh);

    const shoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.16, 8, 14), shoeMat);
    shoe.rotation.x = Math.PI / 2;
    shoe.position.set(0, -0.62, 0.08);
    shoe.castShadow = true;
    legGroup.add(shoe);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.07, 0.5), whiteMat);
    sole.position.set(0, -0.76, 0.08);
    legGroup.add(sole);

    return legGroup;
  };
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);
  root.add(leftLeg, rightLeg);

  // Arms
  const buildArm = (side: -1 | 1) => {
    const armGroup = new THREE.Group();
    armGroup.position.set(side * 0.64, 1.48, 0);
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.36, 8, 14), bodyMat);
    sleeve.position.set(side * 0.08, -0.22, 0);
    sleeve.rotation.z = side * 0.32;
    sleeve.castShadow = true;
    armGroup.add(sleeve);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 14), skinMat);
    hand.position.set(side * 0.19, -0.46, 0.05);
    hand.castShadow = true;
    armGroup.add(hand);

    return armGroup;
  };
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  root.add(leftArm, rightArm);

  // Hand accessory
  if (accessoryId === 'acc_broom') {
    const broomGroup = new THREE.Group();
    broomGroup.position.set(0.22, -0.46, 0.14);
    broomGroup.rotation.z = -0.35;
    broomGroup.rotation.x = 0.2;
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 1.5, 10),
      new THREE.MeshStandardMaterial({ color: 0xa16207, roughness: 0.5 }),
    );
    handle.position.y = 0.25;
    broomGroup.add(handle);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.1, 12), goldMat);
    band.position.y = -0.45;
    broomGroup.add(band);
    const bristles = new THREE.Mesh(
      new THREE.ConeGeometry(0.22, 0.45, 12),
      new THREE.MeshStandardMaterial({ color: 0xffc928, roughness: 0.65 }),
    );
    bristles.position.y = -0.7;
    broomGroup.add(bristles);
    rightArm.add(broomGroup);
  } else if (accessoryId === 'acc_sponge') {
    const shield = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.54, 0.12),
      new THREE.MeshStandardMaterial({ color: 0xffc928, roughness: 0.4, metalness: 0.1 }),
    );
    shield.position.set(-0.24, -0.44, 0.2);
    shield.rotation.y = -0.4;
    const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), new THREE.MeshStandardMaterial({
      color: 0x42b9ff,
      emissive: 0x42b9ff,
      emissiveIntensity: 0.6,
    }));
    emblem.position.z = 0.08;
    shield.add(emblem);
    leftArm.add(shield);
  }

  // Head Group
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 2.24, 0);

  // Oversized cute head
  const head = new THREE.Mesh(new THREE.CapsuleGeometry(0.56, 0.14, 14, 24), skinMat);
  head.castShadow = true;
  headGroup.add(head);

  // Cute hoodie/hair cap around back of head
  const hoodCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.59, 20, 20, 0, Math.PI * 2, 0, Math.PI * 0.65),
    bodyMat,
  );
  hoodCap.rotation.x = -0.42;
  hoodCap.position.set(0, 0.06, -0.05);
  headGroup.add(hoodCap);

  // Expressive oval eyes + eye shine
  const eyeGeo = new THREE.CapsuleGeometry(0.065, 0.11, 6, 12);
  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  leftEye.position.set(-0.2, 0.04, 0.52);
  const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
  rightEye.position.set(0.2, 0.04, 0.52);

  const sparkleGeo = new THREE.SphereGeometry(0.03, 8, 8);
  const leftSpark = new THREE.Mesh(sparkleGeo, whiteMat);
  leftSpark.position.set(-0.18, 0.1, 0.58);
  const rightSpark = new THREE.Mesh(sparkleGeo, whiteMat);
  rightSpark.position.set(0.22, 0.1, 0.58);

  // Rosy cheeks
  const cheekMat = new THREE.MeshStandardMaterial({ color: 0xff7eb6, roughness: 0.5 });
  const cheekGeo = new THREE.SphereGeometry(0.085, 10, 10);
  const leftCheek = new THREE.Mesh(cheekGeo, cheekMat);
  leftCheek.scale.set(1.2, 0.65, 0.5);
  leftCheek.position.set(-0.34, -0.1, 0.45);
  const rightCheek = leftCheek.clone();
  rightCheek.position.x = 0.34;

  // Happy smile arc
  const smile = new THREE.Mesh(
    new THREE.TorusGeometry(0.1, 0.025, 8, 16, Math.PI),
    eyeMat,
  );
  smile.rotation.z = Math.PI;
  smile.position.set(0, -0.1, 0.54);

  headGroup.add(leftEye, rightEye, leftSpark, rightSpark, leftCheek, rightCheek, smile);

  // Bunny ears when wearing Chaos Bunny Hoodie
  if (outfitId === 'outfit_bunny') {
    const earGeo = new THREE.CapsuleGeometry(0.11, 0.36, 8, 14);
    const leftEar = new THREE.Mesh(earGeo, bodyMat);
    leftEar.position.set(-0.28, 0.72, -0.14);
    leftEar.rotation.z = 0.22;
    leftEar.rotation.x = -0.15;
    const rightEar = leftEar.clone();
    rightEar.position.x = 0.28;
    rightEar.rotation.z = -0.22;
    headGroup.add(leftEar, rightEar);
  }

  // Headwear (Hat)
  if (hatId === 'hat_crown') {
    const crownGroup = new THREE.Group();
    crownGroup.position.set(0, 0.62, 0.04);
    const crownBase = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.16, 14), goldMat);
    crownGroup.add(crownBase);
    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 8), goldMat);
      spike.position.set(Math.cos(angle) * 0.24, 0.16, Math.sin(angle) * 0.24);
      crownGroup.add(spike);
    }
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.08, 0),
      new THREE.MeshStandardMaterial({ color: 0xff3d8b, emissive: 0xff3d8b, emissiveIntensity: 0.5 }),
    );
    gem.position.set(0, 0.02, 0.29);
    crownGroup.add(gem);
    headGroup.add(crownGroup);
  } else if (hatId === 'hat_wizard') {
    const wizGroup = new THREE.Group();
    wizGroup.position.set(0, 0.56, -0.02);
    const wizPurple = new THREE.MeshStandardMaterial({ color: 0x6d28d9, roughness: 0.35 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.06, 24), wizPurple);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.4, 0.12, 20), goldMat);
    band.position.y = 0.08;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.78, 18), wizPurple);
    cone.position.y = 0.46;
    cone.rotation.z = -0.14;
    const tipStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), goldMat);
    tipStar.position.set(0.08, 0.88, 0);
    wizGroup.add(brim, band, cone, tipStar);
    headGroup.add(wizGroup);
  } else {
    // Signature Neon Gaming Headphones
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.61, 0.06, 10, 28, Math.PI), trimMat);
    band.position.set(0, 0.1, 0);
    const cupGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.12, 18);
    const leftCup = new THREE.Mesh(cupGeo, shoeMat);
    leftCup.rotation.z = Math.PI / 2;
    leftCup.position.set(-0.6, 0.05, 0);
    const rightCup = leftCup.clone();
    rightCup.position.x = 0.6;
    const ringGeo = new THREE.TorusGeometry(0.14, 0.025, 8, 18);
    const glowMat = new THREE.MeshStandardMaterial({
      color: 0x42b9ff,
      emissive: 0x42b9ff,
      emissiveIntensity: 0.85,
    });
    const leftRing = new THREE.Mesh(ringGeo, glowMat);
    leftRing.rotation.y = Math.PI / 2;
    leftRing.position.set(-0.66, 0.05, 0);
    const rightRing = leftRing.clone();
    rightRing.position.x = 0.66;
    headGroup.add(band, leftCup, rightCup, leftRing, rightRing);
  }

  root.add(headGroup);

  return { root, headGroup, leftArm, rightArm, leftLeg, rightLeg, leftEye, rightEye, capeMesh };
}

function buildPetModel(petSkin: string): THREE.Group {
  const petGroup = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xffc928, roughness: 0.2, metalness: 0.75 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x14032c, roughness: 0.15 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });

  if (petSkin === 'pet_slime_king') {
    const slimeMat = new THREE.MeshPhysicalMaterial({
      color: 0x22d3ee,
      roughness: 0.12,
      transmission: 0.45,
      thickness: 0.8,
      ior: 1.35,
    });
    const blob = new THREE.Mesh(new THREE.SphereGeometry(0.36, 20, 18), slimeMat);
    blob.scale.set(1.15, 0.86, 1.15);
    blob.castShadow = true;
    petGroup.add(blob);

    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.12, 8), goldMat);
    crown.position.y = 0.34;
    petGroup.add(crown);
  } else if (petSkin === 'pet_baby_dragon') {
    const dragonMat = new THREE.MeshStandardMaterial({ color: 0x8b35ff, roughness: 0.35 });
    const bellyMat = new THREE.MeshStandardMaterial({ color: 0xffc928, roughness: 0.4 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.33, 18, 16), dragonMat);
    body.castShadow = true;
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 14), bellyMat);
    belly.position.set(0, -0.05, 0.14);
    const wingGeo = new THREE.ConeGeometry(0.18, 0.38, 4);
    const leftWing = new THREE.Mesh(wingGeo, new THREE.MeshStandardMaterial({ color: 0xff8a24, roughness: 0.4 }));
    leftWing.position.set(-0.34, 0.12, -0.1);
    leftWing.rotation.z = 0.9;
    const rightWing = leftWing.clone();
    rightWing.position.x = 0.34;
    rightWing.rotation.z = -0.9;
    const hornGeo = new THREE.ConeGeometry(0.06, 0.18, 8);
    const hornL = new THREE.Mesh(hornGeo, goldMat);
    hornL.position.set(-0.14, 0.36, 0);
    const hornR = hornL.clone();
    hornR.position.x = 0.14;
    petGroup.add(body, belly, leftWing, rightWing, hornL, hornR);
  } else if (petSkin === 'pet_ember_fox') {
    const foxMat = new THREE.MeshStandardMaterial({ color: 0xff6b1a, roughness: 0.42 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 16), foxMat);
    body.castShadow = true;
    const earGeo = new THREE.ConeGeometry(0.1, 0.24, 8);
    const earL = new THREE.Mesh(earGeo, foxMat);
    earL.position.set(-0.18, 0.34, 0.04);
    const earR = earL.clone();
    earR.position.x = 0.18;
    const tail = new THREE.Mesh(
      new THREE.ConeGeometry(0.16, 0.44, 10),
      new THREE.MeshStandardMaterial({ color: 0xffc928, emissive: 0xff8a24, emissiveIntensity: 0.45 }),
    );
    tail.position.set(0, 0.05, -0.34);
    tail.rotation.x = -0.9;
    petGroup.add(body, earL, earR, tail);
  } else if (petSkin === 'pet_moon_bunny' || petSkin === 'pet_nebula') {
    const bunnyMat = new THREE.MeshStandardMaterial({ color: 0xe9d5ff, roughness: 0.38 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 16), bunnyMat);
    body.castShadow = true;
    const earGeo = new THREE.CapsuleGeometry(0.075, 0.28, 6, 10);
    const earL = new THREE.Mesh(earGeo, bunnyMat);
    earL.position.set(-0.15, 0.42, 0);
    earL.rotation.z = 0.16;
    const earR = earL.clone();
    earR.position.x = 0.15;
    earR.rotation.z = -0.16;
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.12, 0.1),
      new THREE.MeshStandardMaterial({ color: 0xffc928, emissive: 0xffc928, emissiveIntensity: 0.3 }),
    );
    visor.position.set(0, 0.08, 0.28);
    petGroup.add(body, earL, earR, visor);
  } else if (petSkin === 'pet_corgi_knight') {
    const corgiMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.33, 18, 16), corgiMat);
    body.castShadow = true;
    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 14), whiteMat);
    chest.position.set(0, -0.06, 0.15);
    const helm = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
      goldMat,
    );
    helm.position.y = 0.12;
    const earGeo = new THREE.ConeGeometry(0.09, 0.22, 8);
    const earL = new THREE.Mesh(earGeo, corgiMat);
    earL.position.set(-0.2, 0.34, 0.05);
    const earR = earL.clone();
    earR.position.x = 0.2;
    petGroup.add(body, chest, helm, earL, earR);
  } else {
    // Headphone Calico Cat
    const catMat = new THREE.MeshStandardMaterial({ color: 0xfff5eb, roughness: 0.4 });
    const patchMat = new THREE.MeshStandardMaterial({ color: 0xff8a24, roughness: 0.45 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.33, 18, 16), catMat);
    body.castShadow = true;
    const earGeo = new THREE.ConeGeometry(0.1, 0.22, 8);
    const earL = new THREE.Mesh(earGeo, patchMat);
    earL.position.set(-0.18, 0.34, 0.04);
    const earR = new THREE.Mesh(earGeo, new THREE.MeshStandardMaterial({ color: 0x240b4b, roughness: 0.45 }));
    earR.position.set(0.18, 0.34, 0.04);
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.34, 0.04, 8, 20, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0x8b35ff, roughness: 0.3 }),
    );
    band.position.y = 0.08;
    petGroup.add(body, earL, earR, band);
  }

  // Cute Pet Eyes
  const eyeGeo = new THREE.SphereGeometry(0.048, 10, 10);
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.12, 0.06, 0.31);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(0.12, 0.06, 0.31);
  petGroup.add(eyeL, eyeR);

  return petGroup;
}

export function LobbyStage3D({
  avatarId,
  outfitId,
  hatId,
  accessoryId,
  petSkin,
  celebrateNonce,
  onHeroTap,
}: LobbyStage3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const propsRef = useRef({ avatarId, outfitId, hatId, accessoryId, petSkin, onHeroTap });
  propsRef.current = { avatarId, outfitId, hatId, accessoryId, petSkin, onHeroTap };

  const celebrateTimerRef = useRef(0);
  const rebuildFnRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (celebrateNonce > 0) {
      celebrateTimerRef.current = 1.6;
    }
  }, [celebrateNonce]);

  useEffect(() => {
    rebuildFnRef.current?.();
  }, [avatarId, outfitId, hatId, accessoryId, petSkin]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const gl = renderer.getContext();
    const debugExt = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = debugExt ? String(gl.getParameter(debugExt.UNMASKED_RENDERER_WEBGL) || '') : '';
    const isSoftwareGl = /llvmpipe|swiftshader|software/i.test(rendererStr);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const skyTex = buildSkyTexture();
    scene.background = skyTex;
    scene.fog = new THREE.FogExp2(0x89d6ff, 0.0085);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.95;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 140);
    camera.position.set(0, 2.25, 6.9);
    camera.lookAt(0, 1.35, 0);

    // Bright Daytime Cartoon Studio Lighting
    const hemi = new THREE.HemisphereLight(0xe0f6ff, 0x4b5578, 1.15);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff9ea, 1.75);
    keyLight.position.set(5, 10, 8);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 28;
      keyLight.shadow.camera.left = -6;
      keyLight.shadow.camera.right = 6;
      keyLight.shadow.camera.top = 6;
      keyLight.shadow.camera.bottom = -6;
    }
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(0x67d8ff, 2.4, 18);
    rimLight.position.set(-4.0, 4.5, -3.5);
    scene.add(rimLight);

    // === ROOFTOP ARENA PLATFORM (MATCHING STUMBLE GUYS STAGE) ===
    const worldGroup = new THREE.Group();
    scene.add(worldGroup);

    const roofFloorMat = new THREE.MeshStandardMaterial({ color: 0x67728e, roughness: 0.72, metalness: 0.08 });
    const roofRimMat = new THREE.MeshStandardMaterial({ color: 0x46506b, roughness: 0.65 });
    const roofTrimMat = new THREE.MeshStandardMaterial({ color: 0x7a86a6, roughness: 0.55 });

    const rooftop = new THREE.Mesh(new THREE.BoxGeometry(28, 0.8, 12), roofFloorMat);
    rooftop.position.set(0, -0.4, -1.8);
    rooftop.receiveShadow = true;
    worldGroup.add(rooftop);

    // Rooftop back parapet wall & subtle stage pad
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(28, 0.65, 0.6), roofRimMat);
    backWall.position.set(0, 0.2, -6.2);
    worldGroup.add(backWall);

    const backCap = new THREE.Mesh(new THREE.BoxGeometry(28, 0.14, 0.72), roofTrimMat);
    backCap.position.set(0, 0.56, -6.2);
    worldGroup.add(backCap);

    // Subtle circular hero shadow ring on rooftop
    const heroRing = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.15, 0.03, 32),
      new THREE.MeshStandardMaterial({ color: 0x525c78, roughness: 0.75 }),
    );
    heroRing.position.set(0, 0.015, 0);
    heroRing.receiveShadow = true;
    worldGroup.add(heroRing);

    // === STYLIZED CARTOON CITY SKYLINE + GIANT MECH SILHOUETTE ===
    const bgGroup = new THREE.Group();
    const buildingSpecs = [
      { x: -13.5, y: -3.5, z: -14, w: 3.4, h: 11.5, d: 3.2, col: 0x5478c9, win: 0xbfe9ff },
      { x: -9.6, y: -3.5, z: -15.5, w: 3.2, h: 10.2, d: 3.2, col: 0x706bc4, win: 0xd9d8ff },
      { x: -6.2, y: -3.5, z: -13.5, w: 3.1, h: 9.2, d: 3.0, col: 0x458be0, win: 0xc2eeff },
      { x: -3.2, y: -3.5, z: -17.5, w: 2.8, h: 10.8, d: 2.8, col: 0x7a93dc, win: 0xe2f5ff },
      { x: 0.4, y: -3.5, z: -18.5, w: 3.0, h: 9.5, d: 3.0, col: 0x5e7ad1, win: 0xd0efff },
      { x: 5.5, y: -3.5, z: -14.5, w: 3.3, h: 8.6, d: 3.0, col: 0x4961a8, win: 0x99c2ff },
      { x: 9.2, y: -3.5, z: -13.5, w: 3.2, h: 9.8, d: 3.2, col: 0x5a73c4, win: 0xc2e9ff },
      { x: 13.0, y: -3.5, z: -15.0, w: 3.5, h: 11.0, d: 3.4, col: 0x4164b5, win: 0xb2dfff },
    ];

    buildingSpecs.forEach((b) => {
      const tower = new THREE.Mesh(
        new THREE.BoxGeometry(b.w, b.h, b.d),
        new THREE.MeshStandardMaterial({ color: b.col, roughness: 0.72 }),
      );
      tower.position.set(b.x, b.y + b.h / 2, b.z);
      bgGroup.add(tower);

      const roofCap = new THREE.Mesh(
        new THREE.BoxGeometry(b.w + 0.16, 0.28, b.d + 0.16),
        new THREE.MeshStandardMaterial({ color: 0x3b4d8f, roughness: 0.6 }),
      );
      roofCap.position.set(b.x, b.y + b.h + 0.1, b.z);
      bgGroup.add(roofCap);

      const winMat = new THREE.MeshStandardMaterial({
        color: b.win,
        emissive: b.win,
        emissiveIntensity: 0.18,
        roughness: 0.3,
      });
      for (let row = 0; row < 4; row++) {
        const winStrip = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.72, 0.55, 0.1), winMat);
        winStrip.position.set(b.x, b.y + b.h - 1.2 - row * 1.4, b.z + b.d / 2 + 0.03);
        bgGroup.add(winStrip);
      }
    });

    // Giant Stylized Green Chore-Mech / Titan Silhouette on the right skyline
    const mechGroup = new THREE.Group();
    const mechMat = new THREE.MeshStandardMaterial({ color: 0x4a7b52, roughness: 0.65 });
    const mechDarkMat = new THREE.MeshStandardMaterial({ color: 0x2c4b34, roughness: 0.6 });
    const mechTorso = new THREE.Mesh(new THREE.BoxGeometry(3.4, 4.4, 2.2), mechMat);
    mechTorso.position.set(3.8, 2.2, -13.8);
    mechTorso.rotation.z = -0.14;
    const mechShoulder = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.8, 2.0), mechDarkMat);
    mechShoulder.position.set(5.4, 3.3, -13.6);
    mechShoulder.rotation.z = -0.25;
    const mechHead = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.3, 1.5), mechMat);
    mechHead.position.set(3.5, 4.8, -13.6);
    mechHead.rotation.z = -0.1;
    mechGroup.add(mechTorso, mechShoulder, mechHead);
    bgGroup.add(mechGroup);

    // Soft Lavender Smoke Puff behind the Mech (matching reference sky)
    const smokeMat = new THREE.MeshStandardMaterial({ color: 0xd9c2e9, roughness: 0.92 });
    const smokeSpecs: Array<[number, number, number, number]> = [
      [2.2, 4.6, -15.5, 1.7],
      [3.9, 5.4, -15.8, 2.0],
      [1.3, 3.6, -15.4, 1.4],
      [4.7, 4.1, -15.6, 1.5],
    ];
    smokeSpecs.forEach(([sx, sy, sz, sr]) => {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(sr, 12, 12), smokeMat);
      puff.position.set(sx, sy, sz);
      bgGroup.add(puff);
    });

    scene.add(bgGroup);

    // Fluffy White Cartoon Clouds
    const clouds: THREE.Group[] = [];
    const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
    const cloudCount = isSoftwareGl ? 3 : 6;
    for (let i = 0; i < cloudCount; i++) {
      const cg = new THREE.Group();
      const s1 = new THREE.Mesh(new THREE.SphereGeometry(1.05, 10, 10), cloudMat);
      const s2 = new THREE.Mesh(new THREE.SphereGeometry(0.75, 10, 10), cloudMat);
      s2.position.set(-0.85, -0.15, 0);
      const s3 = new THREE.Mesh(new THREE.SphereGeometry(0.8, 10, 10), cloudMat);
      s3.position.set(0.85, -0.1, 0);
      cg.add(s1, s2, s3);
      cg.position.set(-11 + i * 4.5, 4.8 + (i % 3) * 0.9, -12 - (i % 2) * 3);
      cg.userData.speed = 0.14 + (i % 3) * 0.05;
      scene.add(cg);
      clouds.push(cg);
    }

    // === HERO & PET TURNTABLE GROUP ===
    const turntableGroup = new THREE.Group();
    scene.add(turntableGroup);

    const heroHolder = new THREE.Group();
    const petHolder = new THREE.Group();
    petHolder.position.set(-1.35, 0.16, -0.25);
    turntableGroup.add(heroHolder, petHolder);

    let heroRig: ReturnType<typeof buildHeroModel> | null = null;
    let petMesh: THREE.Group | null = null;

    const rebuildAvatarAndPet = () => {
      const { avatarId: a, outfitId: o, hatId: h, accessoryId: acc, petSkin: ps } = propsRef.current;

      if (heroRig) {
        heroHolder.remove(heroRig.root);
        disposeObject3D(heroRig.root);
      }
      heroRig = buildHeroModel(a, o, h, acc);
      heroHolder.add(heroRig.root);

      if (petMesh) {
        petHolder.remove(petMesh);
        disposeObject3D(petMesh);
      }
      petMesh = buildPetModel(ps);
      petHolder.add(petMesh);
    };

    rebuildAvatarAndPet();
    rebuildFnRef.current = rebuildAvatarAndPet;

    // Celebration 3D sparkle burst particles
    const sparkleGroup = new THREE.Group();
    const sparkles: THREE.Mesh[] = [];
    const sparkMat = new THREE.MeshStandardMaterial({
      color: 0xffc928,
      emissive: 0xff8a24,
      emissiveIntensity: 0.7,
    });
    const sparkGeo = new THREE.OctahedronGeometry(0.11, 0);
    for (let i = 0; i < 12; i++) {
      const s = new THREE.Mesh(sparkGeo, sparkMat);
      s.visible = false;
      sparkleGroup.add(s);
      sparkles.push(s);
    }
    scene.add(sparkleGroup);

    // Ambient floating magic motes around the island
    const ambientMotes: THREE.Mesh[] = [];
    const moteGeo = new THREE.SphereGeometry(0.055, 8, 8);
    const moteColors = [0xffc928, 0x42b9ff, 0xff8a24, 0xffffff];
    const moteCount = isSoftwareGl ? 6 : 14;
    for (let i = 0; i < moteCount; i++) {
      const moteMat = new THREE.MeshStandardMaterial({
        color: moteColors[i % moteColors.length],
        emissive: moteColors[i % moteColors.length],
        emissiveIntensity: 0.65,
        roughness: 0.2,
      });
      const mote = new THREE.Mesh(moteGeo, moteMat);
      const ang = (i / moteCount) * Math.PI * 2;
      const rad = 2.0 + (i % 4) * 0.9;
      mote.position.set(Math.cos(ang) * rad, 0.7 + (i % 5) * 0.65, Math.sin(ang) * rad - 0.5);
      mote.userData.baseY = mote.position.y;
      mote.userData.phase = i * 0.9;
      scene.add(mote);
      ambientMotes.push(mote);
    }

    // === POINTER INTERACTION (DRAG TO SPIN + HOVER LOOK + CLICK CELEBRATE) ===
    let isDragging = false;
    let pointerDownX = 0;
    let pointerDownY = 0;
    let dragDistance = 0;
    let targetYaw = 0.14;
    let currentYaw = 0.14;
    let pointerNdcX = 0;
    let pointerNdcY = 0;

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      pointerDownX = e.clientX;
      pointerDownY = e.clientY;
      dragDistance = 0;
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdcX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      pointerNdcY = -(((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1);

      if (isDragging) {
        const dx = e.clientX - pointerDownX;
        const dy = e.clientY - pointerDownY;
        dragDistance += Math.hypot(dx, dy);
        targetYaw += dx * 0.011;
        pointerDownX = e.clientX;
        pointerDownY = e.clientY;
      }
    };

    const onPointerUp = () => {
      if (isDragging && dragDistance < 10) {
        celebrateTimerRef.current = 1.4;
        propsRef.current.onHeroTap?.();
      }
      isDragging = false;
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    // Context lost/restored safety
    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    // Responsive ResizeObserver
    const updateSize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      // Slightly pull camera back on narrow portrait screens so hero + pet fit comfortably
      camera.position.z = w < 640 ? 8.6 : w < 1024 ? 7.6 : 6.9;
      camera.position.y = w < 640 ? 2.15 : 2.25;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(container);

    // === ANIMATION LOOP ===
    const clock = new THREE.Clock();
    let rafId = 0;
    let timeoutId = 0;
    let disposed = false;

    const animateFrame = () => {
      if (disposed) return;

      const delta = Math.min(clock.getDelta(), 0.05);
      const t = clock.getElapsedTime();

      // Smooth yaw damping
      if (!isDragging && celebrateTimerRef.current <= 0) {
        targetYaw += (0.12 + pointerNdcX * 0.25 - targetYaw) * delta * 1.4;
      }
      currentYaw += (targetYaw - currentYaw) * Math.min(1, delta * 9);
      turntableGroup.rotation.y = currentYaw;

      // Celebration jump & spin
      let jumpY = 0;
      if (celebrateTimerRef.current > 0) {
        celebrateTimerRef.current = Math.max(0, celebrateTimerRef.current - delta);
        const progress = 1 - celebrateTimerRef.current / 1.5;
        jumpY = Math.abs(Math.sin(progress * Math.PI * 2)) * 0.85;
        heroHolder.rotation.y = progress * Math.PI * 2;
        if (heroRig) {
          heroRig.leftArm.rotation.z = -2.3;
          heroRig.rightArm.rotation.z = 2.3;
        }
        sparkles.forEach((sp, i) => {
          sp.visible = true;
          const ang = (i / sparkles.length) * Math.PI * 2 + t * 3;
          const rad = 1.1 + progress * 1.2;
          sp.position.set(Math.cos(ang) * rad, 1.2 + progress * 2.1 + (i % 3) * 0.25, Math.sin(ang) * rad);
          sp.rotation.y += delta * 5;
          sp.scale.setScalar(Math.max(0.1, 1 - progress * 0.6));
        });
      } else {
        heroHolder.rotation.y *= 0.88;
        sparkles.forEach((sp) => {
          sp.visible = false;
        });
        if (heroRig) {
          const breathe = Math.sin(t * 2.6) * 0.035;
          heroRig.root.position.y = breathe;
          heroRig.headGroup.rotation.y = THREE.MathUtils.lerp(
            heroRig.headGroup.rotation.y,
            pointerNdcX * 0.35,
            delta * 6,
          );
          heroRig.headGroup.rotation.x = THREE.MathUtils.lerp(
            heroRig.headGroup.rotation.x,
            -pointerNdcY * 0.18,
            delta * 6,
          );
          heroRig.leftArm.rotation.z = THREE.MathUtils.lerp(
            heroRig.leftArm.rotation.z,
            Math.sin(t * 2.4) * 0.12 - 0.14,
            delta * 6,
          );
          heroRig.rightArm.rotation.z = THREE.MathUtils.lerp(
            heroRig.rightArm.rotation.z,
            -Math.sin(t * 2.4) * 0.12 + 0.14,
            delta * 6,
          );
          if (heroRig.capeMesh) {
            heroRig.capeMesh.rotation.x = 0.15 + Math.sin(t * 3.1) * 0.07;
          }
        }
      }
      if (heroRig) {
        const blinkCycle = t % 3.8;
        const eyeScaleY = blinkCycle > 3.64 ? 0.12 : 1.0;
        heroRig.leftEye.scale.y = eyeScaleY;
        heroRig.rightEye.scale.y = eyeScaleY;
      }
      heroHolder.position.y = jumpY;

      ambientMotes.forEach((mote) => {
        const ph = mote.userData.phase as number;
        mote.position.y = (mote.userData.baseY as number) + Math.sin(t * 1.6 + ph) * 0.28;
      });

      // Pet subtle hop beside hero
      petHolder.position.y = 0.16 + Math.sin(t * 3.0 + 1.0) * 0.08 + jumpY * 0.55;
      petHolder.rotation.y = Math.sin(t * 1.4) * 0.25;

      clouds.forEach((c) => {
        c.position.x += (c.userData.speed as number) * delta;
        if (c.position.x > 16) c.position.x = -16;
      });

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        timeoutId = window.setTimeout(() => {
          if (!disposed) rafId = requestAnimationFrame(animateFrame);
        }, 65);
      } else {
        rafId = requestAnimationFrame(animateFrame);
      }
    };

    rafId = requestAnimationFrame(animateFrame);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      clearTimeout(timeoutId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      disposeObject3D(scene);
      skyTex.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (webglFailed) {
    return (
      <div className="absolute inset-0 bg-gradient-to-b from-[#42B9FF] via-[#6D38E8] to-[#240B4B]" />
    );
  }

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing select-none"
      aria-label="Interactive 3D Hero Stage"
    />
  );
}
