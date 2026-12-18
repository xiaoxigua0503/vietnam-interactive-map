import * as THREE from 'three';

// One camera-local stream, reused for all trips. No additional renderer or loop.
export function createJourneyStream(camera, compact = false) {
  const count = compact ? 55 : 100,
    vertices = new Float32Array(count * 6),
    specs = [];
  for (let i = 0; i < count; i++) {
    const a = i * 2.39996,
      r = 2.8 + (i % 17) * 0.55;
    specs.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, z: (i * 7.13) % 65 });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
  const mat = new THREE.LineBasicMaterial({
    color: '#cba66b',
    transparent: true,
    opacity: 0,
    depthTest: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const group = new THREE.LineSegments(geo, mat);
  group.frustumCulled = false;
  group.renderOrder = 5;
  group.visible = false;
  camera.add(group);
  return {
    group,
    update(progress, still) {
      group.visible = progress > 0 && progress < 1 && !still;
      if (!group.visible) return;
      mat.opacity = Math.sin(progress * Math.PI) ** 2 * 0.38;
      for (let i = 0; i < count; i++) {
        const s = specs[i],
          z = -8 - ((((s.z - progress * 100) % 65) + 65) % 65);
        vertices.set([s.x, s.y, z, s.x * 1.025, s.y * 1.025, z - 1.3], i * 6);
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}
