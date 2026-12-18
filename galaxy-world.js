import * as THREE from 'three';

// Three authored spiral arms. Canonical IDs never determine a geographic position.
export function galaxyDestinations(count = 34) {
  return Array.from({ length: count }, (_, index) => {
    const arm = index % 3,
      step = Math.floor(index / 3);
    const theta = (arm * Math.PI * 2) / 3 + step * 0.355 - 0.75;
    const radius = 10 + step * 3.25;
    return new THREE.Vector3(
      Math.cos(theta) * radius,
      Math.sin(theta) * radius * 0.62,
      Math.sin(step * 0.87 + arm) * 5 - step * 0.38,
    );
  });
}
function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d'),
    gradient = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(255,249,221,1)');
  gradient.addColorStop(0.055, 'rgba(255,234,181,.95)');
  gradient.addColorStop(0.16, 'rgba(231,185,106,.3)');
  gradient.addColorStop(0.45, 'rgba(130,180,168,.07)');
  gradient.addColorStop(1, 'rgba(70,130,140,0)');
  g.fillStyle = gradient;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const noise = `float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*noise(p);p=mat2(.8,.6,-.6,.8)*p*2.03;a*=.5;}return v;}`;
export function createGalaxyWorld(compact = false) {
  const group = new THREE.Group();
  group.name = 'Cultural galaxy';
  const backdrop = new THREE.Group();
  backdrop.position.z = -100;
  backdrop.scale.setScalar(2.4);
  const nebula = new THREE.Mesh(
    new THREE.PlaneGeometry(175, 108),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { time: { value: 0 }, opacity: { value: 1 } },
      vertexShader:
        'varying vec2 uvv;void main(){uvv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 uvv;uniform float time,opacity;${noise}
void main(){vec2 p=(uvv-.5)*vec2(3.8,2.5);float n=fbm(p*3.3+vec2(time*.006,0.));float bend=p.y-.38*sin(p.x*1.8)-p.x*.24;
float band=exp(-pow(bend*(2.5+n*2.),2.));float wisps=pow(fbm(p*5.+n*2.),2.1);float hole=smoothstep(.05,.5,abs(bend)+n*.25);
float edge=smoothstep(1.95,.7,length(p));float alpha=(band*wisps*1.35+band*.095)*edge*opacity;
vec3 jade=vec3(.19,.44,.40),copper=vec3(.62,.39,.20);vec3 color=mix(jade,copper,smoothstep(-.7,.85,p.x+n));
color+=vec3(.18,.21,.19)*pow(n,4.);gl_FragColor=vec4(color,alpha);}`,
    }),
  );
  nebula.position.set(0, 0, -24);
  backdrop.add(nebula);
  const positions = [],
    colors = [],
    sizes = [];
  let seed = 340819;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < (compact ? 900 : 1900); i++) {
    positions.push((random() - 0.5) * 260, (random() - 0.5) * 160, -25 - random() * 140);
    const warm = random() > 0.82;
    colors.push(...(warm ? [0.8, 0.57, 0.29] : [0.4, 0.6, 0.65]));
    sizes.push(random() > 0.96 ? 2.1 : 0.65 + random() * 0.65);
  }
  for (let i = 0; i < (compact ? 1300 : 3000); i++) {
    const x = (random() - 0.5) * 135,
      y = (0.38 * Math.sin((x / 43) * 1.8) + (x / 43) * 0.24) * 43 + (random() - 0.5) * 14;
    positions.push(x, y, -30 - random() * 20);
    colors.push(0.24 + random() * 0.15, 0.3 + random() * 0.16, 0.29 + random() * 0.12);
    sizes.push(0.45 + random() * 0.6);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('size', new THREE.Float32BufferAttribute(sizes, 1));
  const stars = new THREE.Points(
    geometry,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { opacity: { value: 1 }, ratio: { value: Math.min(devicePixelRatio, 1.5) } },
      vertexShader:
        'attribute vec3 color;attribute float size;varying vec3 tint;uniform float ratio;void main(){tint=color;gl_PointSize=size*ratio;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'varying vec3 tint;uniform float opacity;void main(){float a=1.-smoothstep(.12,.5,length(gl_PointCoord-.5));gl_FragColor=vec4(tint,a*.7*opacity);}',
    }),
  );
  backdrop.add(stars);
  const texture = glowTexture(),
    positions34 = galaxyDestinations(),
    nodes = [];
  for (let index = 0; index < 34; index++) {
    const root = new THREE.Group();
    root.position.copy(positions34[index]);
    root.userData.provinceIdx = index;
    root.name = `Destination ${index}`;
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: texture,
        color: '#c7d9bf',
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    halo.scale.setScalar(5.4 + (index % 4) * 0.65);
    root.add(halo);
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.115 + (index % 3) * 0.025, 8, 6),
      new THREE.MeshBasicMaterial({ color: '#fff0c2', transparent: true }),
    );
    root.add(core);
    const ring = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(
        Array.from(
          { length: 48 },
          (_, i) =>
            new THREE.Vector3(
              Math.cos((i / 48) * Math.PI * 2) * 0.65,
              Math.sin((i / 48) * Math.PI * 2) * 0.65,
              0,
            ),
        ),
      ),
      new THREE.LineBasicMaterial({ color: '#c7a66c', transparent: true, opacity: 0.75 }),
    );
    ring.visible = false;
    root.add(ring);
    // A visited star has a four-point compass glint as well as a bronze ring.
    const glint = new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-0.9, 0, 0),
        new THREE.Vector3(0.9, 0, 0),
        new THREE.Vector3(0, -0.9, 0),
        new THREE.Vector3(0, 0.9, 0),
      ]),
      new THREE.LineBasicMaterial({ color: '#e7c58b', transparent: true, opacity: 0.6 }),
    );
    glint.visible = false;
    root.add(glint);
    group.add(root);
    nodes.push({ root, halo, core, ring, glint, index });
  }
  // Sparse engraved arcs recall concentric Đông Sơn bands without drawing a network.
  for (let k = 0; k < 3; k++) {
    const points = Array.from({ length: 100 }, (_, i) => {
      const a = (i / 99) * 1.5 + k * 2.1;
      const r = 18 + k * 8;
      return new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r * 0.62, -9);
    });
    group.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(points),
        new THREE.LineBasicMaterial({ color: '#b38d56', transparent: true, opacity: 0.095 }),
      ),
    );
  }
  const journey = new THREE.Line(
    new THREE.BufferGeometry(),
    new THREE.LineBasicMaterial({ color: '#cda36c', transparent: true, opacity: 0.1 }),
  );
  journey.frustumCulled = false;
  group.add(journey);
  let hovered = -1,
    pulseIndex = -1,
    pulseTime = -99,
    visited = new Set(),
    visitedKey = null;
  return {
    group,
    backdrop,
    nodes,
    positions: positions34,
    updateBackdrop(time, still, opacity) {
      nebula.material.uniforms.time.value = still ? 0 : time;
      nebula.material.uniforms.opacity.value = opacity;
      stars.material.uniforms.opacity.value = Math.max(0.45, opacity);
    },
    focus(index) {
      hovered = index;
    },
    pulse(index, time) {
      pulseIndex = index;
      pulseTime = time;
    },
    setVisited(indices) {
      const key = indices.join(',');
      if (key === visitedKey) return;
      visitedKey = key;
      visited = new Set(indices);
      // Only the three most recent legs: visited stars remain the main visual record.
      const pts = [...indices].slice(-4).map((i) => positions34[i]);
      journey.geometry.dispose();
      journey.geometry = new THREE.BufferGeometry().setFromPoints(
        pts.length > 1 ? pts : [new THREE.Vector3(), new THREE.Vector3()],
      );
      journey.visible = pts.length > 1;
    },
    update(time, still, opacity = 1) {
      nebula.material.uniforms.time.value = still ? 0 : time;
      nebula.material.uniforms.opacity.value = opacity;
      stars.material.uniforms.opacity.value = Math.max(0.35, opacity);
      for (const n of nodes) {
        const active = n.index === hovered,
          seen = visited.has(n.index);
        const pulse = n.index === pulseIndex ? Math.max(0, 1 - (time - pulseTime) / 1.6) : 0;
        n.halo.material.color.set(active || seen ? '#ffd18a' : '#b7d5cf');
        n.halo.material.opacity = opacity * (active ? 1 : seen ? 0.95 : 0.65);
        const size = 5.4 + (n.index % 4) * 0.65;
        n.halo.scale.setScalar(size * (1 + (active ? 0.24 : 0) + pulse * 0.65));
        n.core.material.opacity = opacity;
        n.core.scale.setScalar(active ? 1.5 : 1);
        n.core.material.color.set(seen ? '#ffe0a0' : '#d2e5da');
        n.ring.visible = seen;
        n.glint.visible = seen || [0, 11, 14, 25].includes(n.index);
        n.ring.material.opacity = opacity * 0.65;
        n.glint.material.opacity = opacity * (seen ? 0.5 : 0.24);
      }
    },
  };
}
