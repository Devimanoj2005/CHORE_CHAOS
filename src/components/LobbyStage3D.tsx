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
    grad.addColorStop(0.0, '#1C8CFF');
    grad.addColorStop(0.32, '#42B9FF');
    grad.addColorStop(0.62, '#9E7BFF');
    grad.addColorStop(0.84, '#5926A6');
    grad.addColorStop(1.0, '#240B4B');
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
    scene.fog = new THREE.FogExp2(0x5234a8, 0.015);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.85;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 140);
    camera.position.set(0, 2.75, 7.6);
    camera.lookAt(0, 1.4, 0);

    // 3-Point Stylized Studio + Fantasy World Lighting
    const hemi = new THREE.HemisphereLight(0xa5e6ff, 0x3b1278, 0.95);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff5db, 1.65);
    keyLight.position.set(6, 10, 8);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 28;
      keyLight.shadow.camera.left = -5;
      keyLight.shadow.camera.right = 5;
      keyLight.shadow.camera.top = 5;
      keyLight.shadow.camera.bottom = -5;
    }
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(0xff8a24, 3.2, 16);
    rimLight.position.set(-3.5, 4.2, -3.5);
    scene.add(rimLight);

    // === MAIN FLOATING ISLAND ===
    const worldGroup = new THREE.Group();
    scene.add(worldGroup);

    const turfMat = new THREE.MeshStandardMaterial({ color: 0x38d9a9, roughness: 0.55 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x4b2294, roughness: 0.72 });
    const rimGoldMat = new THREE.MeshStandardMaterial({ color: 0xffc928, roughness: 0.25, metalness: 0.65 });

    const islandGroup = new THREE.Group();
    const turfTop = new THREE.Mesh(new THREE.CylinderGeometry(2.75, 2.85, 0.36, 32), turfMat);
    turfTop.position.y = -0.18;
    turfTop.receiveShadow = true;
    islandGroup.add(turfTop);

    const stagePad = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.26, 0.1, 24), rimGoldMat);
    stagePad.position.set(0, 0.03, 0);
    stagePad.receiveShadow = true;
    islandGroup.add(stagePad);

    const innerPad = new THREE.Mesh(
      new THREE.CylinderGeometry(1.02, 1.02, 0.11, 24),
      new THREE.MeshStandardMaterial({ color: 0x8b35ff, roughness: 0.35 }),
    );
    innerPad.position.set(0, 0.035, 0);
    innerPad.receiveShadow = true;
    islandGroup.add(innerPad);

    const cliffCone = new THREE.Mesh(new THREE.ConeGeometry(2.72, 2.55, 10), stoneMat);
    cliffCone.rotation.x = Math.PI;
    cliffCone.position.y = -1.62;
    islandGroup.add(cliffCone);
    worldGroup.add(islandGroup);

    // Side mini floating islands
    const createMiniIsland = (x: number, y: number, z: number, scale: number) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.scale.setScalar(scale);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.16, 0.24, 16), turfMat);
      const base = new THREE.Mesh(new THREE.ConeGeometry(1.08, 1.35, 7), stoneMat);
      base.rotation.x = Math.PI;
      base.position.y = -0.78;
      g.add(top, base);
      return g;
    };

    const leftIsland = createMiniIsland(-4.4, -0.35, -2.1, 1.05);
    const rightIsland = createMiniIsland(4.6, 0.15, -2.5, 0.95);
    worldGroup.add(leftIsland, rightIsland);

    // === CHORE-THEMED FLOATING PROPS ===
    // Giant Laundry Basket on Left Mini-Island
    const basketGroup = new THREE.Group();
    basketGroup.position.set(0, 0.52, 0);
    const basketMat = new THREE.MeshStandardMaterial({ color: 0xffa94d, roughness: 0.55 });
    const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.46, 0.72, 14), basketMat);
    basketGroup.add(basket);
    const clothColors = [0xff4d94, 0x42b9ff, 0x8b35ff, 0xffc928];
    clothColors.forEach((col, i) => {
      const puff = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 10, 10),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.6 }),
      );
      const ang = (i / clothColors.length) * Math.PI * 2;
      puff.position.set(Math.cos(ang) * 0.22, 0.36, Math.sin(ang) * 0.22);
      basketGroup.add(puff);
    });
    leftIsland.add(basketGroup);

    // Cute Floating Mini Dust/Bubble Monster on Right Mini-Island
    const monsterGroup = new THREE.Group();
    monsterGroup.position.set(0, 0.6, 0);
    const monsterBody = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 16, 14),
      new THREE.MeshStandardMaterial({ color: 0xff4d94, roughness: 0.38 }),
    );
    const mEyeGeo = new THREE.SphereGeometry(0.09, 10, 10);
    const mWhite = new THREE.MeshStandardMaterial({ color: 0xffffff });
    const mEyeL = new THREE.Mesh(mEyeGeo, mWhite);
    mEyeL.position.set(-0.15, 0.1, 0.4);
    const mEyeR = mEyeL.clone();
    mEyeR.position.x = 0.15;
    const mPupilGeo = new THREE.SphereGeometry(0.045, 8, 8);
    const mDark = new THREE.MeshStandardMaterial({ color: 0x150430 });
    const mPupilL = new THREE.Mesh(mPupilGeo, mDark);
    mPupilL.position.set(-0.14, 0.1, 0.47);
    const mPupilR = mPupilL.clone();
    mPupilR.position.x = 0.16;
    monsterGroup.add(monsterBody, mEyeL, mEyeR, mPupilL, mPupilR);
    rightIsland.add(monsterGroup);

    // Floating Golden Coins
    const floatingCoins: THREE.Mesh[] = [];
    const coinGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.07, 18);
    const coinMat = new THREE.MeshStandardMaterial({
      color: 0xffc928,
      emissive: 0xff9900,
      emissiveIntensity: 0.22,
      roughness: 0.2,
      metalness: 0.8,
    });
    const coinPositions: Array<[number, number, number]> = [
      [-2.35, 1.9, -0.4],
      [2.5, 2.25, -0.8],
      [-3.1, 3.2, -2.5],
      [3.35, 0.95, 0.3],
    ];
    coinPositions.forEach(([cx, cy, cz]) => {
      const c = new THREE.Mesh(coinGeo, coinMat);
      c.rotation.z = Math.PI / 2;
      c.position.set(cx, cy, cz);
      c.userData.baseY = cy;
      worldGroup.add(c);
      floatingCoins.push(c);
    });

    // === FANTASY TOWN BUILDINGS & CASTLES IN BACKGROUND ===
    const bgGroup = new THREE.Group();
    const buildingSpecs = [
      { x: -11, y: -2.2, z: -13, w: 3.4, h: 7.5, d: 3.4, col: 0x6246ea, roof: 0xff8a24 },
      { x: -6.8, y: -2.8, z: -15, w: 3.8, h: 9.2, d: 3.6, col: 0x42b9ff, roof: 0x8b35ff },
      { x: 7.2, y: -2.5, z: -14.5, w: 3.6, h: 8.4, d: 3.4, col: 0xff6b9d, roof: 0xffc928 },
      { x: 11.4, y: -2.0, z: -13, w: 3.4, h: 7.0, d: 3.2, col: 0x5c36b5, roof: 0x42b9ff },
    ];
    const winMat = new THREE.MeshStandardMaterial({
      color: 0xbef2ff,
      emissive: 0x67d8ff,
      emissiveIntensity: 0.4,
      roughness: 0.2,
    });
    buildingSpecs.forEach((b) => {
      const tower = new THREE.Mesh(
        new THREE.BoxGeometry(b.w, b.h, b.d),
        new THREE.MeshStandardMaterial({ color: b.col, roughness: 0.65 }),
      );
      tower.position.set(b.x, b.y + b.h / 2 - 2, b.z);
      bgGroup.add(tower);

      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(b.w * 0.72, 2.2, 4),
        new THREE.MeshStandardMaterial({ color: b.roof, roughness: 0.45 }),
      );
      roof.rotation.y = Math.PI / 4;
      roof.position.set(b.x, b.y + b.h - 0.9, b.z);
      bgGroup.add(roof);

      const win = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.65, b.h * 0.55, 0.14), winMat);
      win.position.set(b.x, b.y + b.h * 0.52 - 1.6, b.z + b.d / 2 + 0.02);
      bgGroup.add(win);
    });

    // Background Castle Silhouette behind center-right
    const castleKeep = new THREE.Mesh(
      new THREE.CylinderGeometry(2.1, 2.3, 9.5, 12),
      new THREE.MeshStandardMaterial({ color: 0x3b187a, roughness: 0.75 }),
    );
    castleKeep.position.set(0.4, 0.2, -21);
    const castleSpire = new THREE.Mesh(
      new THREE.ConeGeometry(2.4, 3.8, 12),
      new THREE.MeshStandardMaterial({ color: 0xff8a24, roughness: 0.45 }),
    );
    castleSpire.position.set(0.4, 6.8, -21);
    bgGroup.add(castleKeep, castleSpire);
    scene.add(bgGroup);

    // Stylized Clouds
    const clouds: THREE.Group[] = [];
    const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
    const cloudCount = isSoftwareGl ? 3 : 6;
    for (let i = 0; i < cloudCount; i++) {
      const cg = new THREE.Group();
      const s1 = new THREE.Mesh(new THREE.SphereGeometry(0.9, 10, 10), cloudMat);
      const s2 = new THREE.Mesh(new THREE.SphereGeometry(0.68, 10, 10), cloudMat);
      s2.position.set(-0.75, -0.15, 0);
      const s3 = new THREE.Mesh(new THREE.SphereGeometry(0.72, 10, 10), cloudMat);
      s3.position.set(0.75, -0.1, 0);
      cg.add(s1, s2, s3);
      cg.position.set(-10 + i * 4.2, 4.4 + (i % 3) * 1.1, -10 - (i % 2) * 4);
      cg.userData.speed = 0.18 + (i % 3) * 0.07;
      scene.add(cg);
      clouds.push(cg);
    }

    // === HERO & PET TURNTABLE GROUP ===
    const turntableGroup = new THREE.Group();
    scene.add(turntableGroup);

    const heroHolder = new THREE.Group();
    const petHolder = new THREE.Group();
    petHolder.position.set(1.55, 0.42, 0.35);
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
      camera.position.z = w < 640 ? 9.4 : w < 1024 ? 8.3 : 7.6;
      camera.position.y = w < 640 ? 2.6 : 2.75;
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

      // Pet floating bounce
      petHolder.position.y = 0.42 + Math.sin(t * 3.2 + 1.0) * 0.16 + jumpY * 0.55;
      petHolder.rotation.y = Math.sin(t * 1.4) * 0.25;

      // Floating islands & chore props
      leftIsland.position.y = -0.35 + Math.sin(t * 1.3) * 0.14;
      rightIsland.position.y = 0.15 + Math.sin(t * 1.5 + 1.4) * 0.16;
      monsterGroup.rotation.y = Math.sin(t * 1.8) * 0.35;

      floatingCoins.forEach((coin, i) => {
        coin.rotation.x = t * 2.1 + i;
        coin.position.y = (coin.userData.baseY as number) + Math.sin(t * 2.2 + i) * 0.18;
      });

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
