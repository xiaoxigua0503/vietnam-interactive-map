import * as THREE from 'three';

// A small, deterministic backdrop for exploration only. The finale owns its sky.
export function createExplorationSky(compact = false) {
  const count = compact ? 80 : 180;
  const positions = new Float32Array(count * 3), phases = new Float32Array(count);
  let seed = 271828;
  const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < count; i++) {
    const y = random() * 2 - 1, angle = random() * Math.PI * 2;
    const radius = Math.sqrt(1 - y * y) * 360;
    positions.set([Math.cos(angle) * radius, y * 360, Math.sin(angle) * radius], i * 3);
    phases[i] = random() * Math.PI * 2;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('phase', new THREE.BufferAttribute(phases, 1));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { time: { value: 0 }, pixelRatio: { value: Math.min(devicePixelRatio, 1.5) } },
    vertexShader: `
      attribute float phase;
      uniform float time, pixelRatio;
      varying float light, warmth;
      void main() {
        vec4 view = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * view;
        gl_PointSize = (1.1 + .5 * fract(phase)) * pixelRatio;
        light = .38 + .1 * sin(time * .32 + phase);
        warmth = step(.78, fract(phase));
      }
    `,
    fragmentShader: `
      varying float light, warmth;
      void main() {
        float edge = 1.0 - smoothstep(.12, .5, length(gl_PointCoord - .5));
        gl_FragColor = vec4(mix(vec3(.58,.76,.88), vec3(.9,.76,.5), warmth), edge * light);
      }
    `,
  });
  const stars = new THREE.Points(geometry, material);
  stars.frustumCulled = false;
  return { stars, update: (time, still) => { material.uniforms.time.value = still ? 0 : time; } };
}

export function createGlobeAtmosphere(radius) {
  return new THREE.Mesh(new THREE.SphereGeometry(radius * 1.045, 48, 32), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec3 surfaceNormal, viewDirection;
      void main() {
        vec4 view = modelViewMatrix * vec4(position, 1.0);
        surfaceNormal = normalMatrix * normal;
        viewDirection = -view.xyz;
        gl_Position = projectionMatrix * view;
      }
    `,
    fragmentShader: `
      varying vec3 surfaceNormal, viewDirection;
      void main() {
        float rim = pow(1.0 - abs(dot(normalize(surfaceNormal), normalize(viewDirection))), 2.2);
        gl_FragColor = vec4(.22, .61, .8, rim * .36);
      }
    `,
  }));
}
