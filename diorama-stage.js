import * as THREE from 'three';

export function frameLandmark(model) {
  model.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(model),
    size = b.getSize(new THREE.Vector3()),
    center = b.getCenter(new THREE.Vector3());
  const scale = Math.min(14 / Math.max(size.x, size.z), 14 / size.y);
  model.scale.setScalar(scale);
  model.position.set(-center.x * scale, 0.84 - b.min.y * scale, -center.z * scale);
  const root = new THREE.Group();
  root.name = 'Original cultural landmark';
  root.add(model);
  root.userData.model = model;
  root.userData.radius = Math.max(6.6, Math.max(size.x, size.z) * scale * 0.61 + 1.2);
  return root;
}
export function createDioramaStage(compact = false) {
  const group = new THREE.Group();
  group.name = 'Bronze and jade cultural stage';
  const solid = new THREE.Group();
  group.add(solid);
  const dark = new THREE.MeshStandardMaterial({
    color: '#12322f',
    roughness: 0.48,
    metalness: 0.5,
  });
  const bronze = new THREE.MeshStandardMaterial({
    color: '#725438',
    roughness: 0.45,
    metalness: 0.72,
  });
  const top = new THREE.MeshStandardMaterial({
    color: '#233f39',
    roughness: 0.65,
    metalness: 0.28,
  });
  const light = new THREE.MeshBasicMaterial({ color: '#b8955f', transparent: true, opacity: 0.65 });
  const cylinder = (rt, rb, h, y, mat) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, 80), mat);
    m.position.y = y;
    m.castShadow = true;
    m.receiveShadow = true;
    solid.add(m);
    return m;
  };
  cylinder(7.8, 7.25, 0.5, -0.36, dark);
  cylinder(8, 7.8, 0.24, 0.0, bronze);
  cylinder(7.8, 8, 0.36, 0.29, dark);
  cylinder(7.65, 7.8, 0.36, 0.65, top);
  for (const [r, y, width] of [
    [7.92, 0.18, 0.035],
    [7.64, 0.84, 0.028],
    [7.2, 0.845, 0.012],
  ]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, width, 5, 100), light);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y;
    solid.add(ring);
  }
  const ticks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.025, 0.012, 0.12), bronze, 64),
    dummy = new THREE.Object3D();
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    dummy.position.set(Math.sin(a) * 7.38, 0.85, Math.cos(a) * 7.38);
    dummy.rotation.y = a;
    dummy.scale.z = i % 4 === 0 ? 2.2 : 1;
    dummy.updateMatrix();
    ticks.setMatrixAt(i, dummy.matrix);
  }
  solid.add(ticks);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#1b332e';
  ctx.fillRect(0, 0, 512, 512);
  let seed = 1908;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 24000; i++) {
    ctx.fillStyle = `rgba(${random() > 0.5 ? '170,180,143' : '0,12,15'},${0.025 + random() * 0.055})`;
    ctx.fillRect(random() * 512, random() * 512, 1 + random() * 2, 1 + random() * 2);
  }
  ctx.lineWidth = 0.7;
  ctx.strokeStyle = '#b5a06318';
  for (let i = 0; i < 9; i++) {
    ctx.beginPath();
    ctx.arc(256, 256, 130 + i * 11, 0.2 + i * 0.14, 5.4 - i * 0.11);
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const surface = new THREE.Mesh(
    new THREE.CircleGeometry(7.25, 80),
    new THREE.MeshStandardMaterial({ map: texture, roughness: 0.65, metalness: 0.38 }),
  );
  surface.rotation.x = -Math.PI / 2;
  surface.position.y = 0.839;
  surface.receiveShadow = true;
  solid.add(surface);
  cylinder(4.6, 4.0, 0.34, -0.77, bronze);
  // A restrained transparent pool of light grounds the floating plinth.
  const aura = new THREE.Mesh(
    new THREE.PlaneGeometry(25, 25),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { tint: { value: new THREE.Color('#327c73') } },
      vertexShader:
        'varying vec2 p;void main(){p=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'varying vec2 p;uniform vec3 tint;void main(){float r=length(p);float a=exp(-pow((r-.3)*15.,2.))*.13;gl_FragColor=vec4(tint,a);}',
    }),
  );
  aura.rotation.x = -Math.PI / 2;
  aura.position.y = -0.9;
  group.add(aura);
  const dustGeometry = new THREE.BufferGeometry(),
    dust = [];
  for (let i = 0; i < (compact ? 42 : 80); i++) {
    const a = i * 2.39996,
      r = 8.5 + (i % 7) * 0.53;
    dust.push(Math.cos(a) * r, -0.1 + (i % 13) * 0.15, Math.sin(a) * r);
  }
  dustGeometry.setAttribute('position', new THREE.Float32BufferAttribute(dust, 3));
  const motes = new THREE.Points(
    dustGeometry,
    new THREE.PointsMaterial({
      color: '#c5aa73',
      size: 0.045,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    }),
  );
  group.add(motes);
  const fill = new THREE.PointLight('#d8ae66', 15, 35, 2);
  fill.position.set(-8, 9, 7);
  group.add(fill);
  let radius = 8;
  return {
    group,
    solid,
    configure(name, r) {
      radius = r;
      solid.scale.set(r / 8, 1, r / 8);
      motes.scale.set(r / 8, 1, r / 8);
      aura.scale.setScalar(r / 8);
      const warm = ['Huế', 'Hà Nội', 'Ninh Bình', 'Bắc Ninh'].includes(name);
      fill.color.set(warm ? '#e9b46b' : '#82cfc0');
      aura.material.uniforms.tint.value.set(warm ? '#90703d' : '#327c73');
    },
    bounds() {
      return new THREE.Box3(
        new THREE.Vector3(-radius, -0.96, -radius),
        new THREE.Vector3(radius, 0.88, radius),
      );
    },
    update(time, still) {
      motes.rotation.y = still ? 0 : time * 0.015;
    },
  };
}
