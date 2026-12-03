import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ASSETS, FLAVOURS, FlavourSpec, proxyImg } from '../data/kalapaData';
import {
  clamp,
  easeInOutCubic,
  easeOutBack,
  easeOutQuart,
  getCarouselJarPose,
  getHeroJarPose,
  getOrbitJarPose,
  interpTable,
  JarPose,
  lerp,
  lerpPose,
  seg,
  ViewportMetrics,
} from './mathUtils';

const DESKTOP_SLOTS = [0, 0.17, 0.29, 0.39, 0.475, 0.55];
const MOBILE_SLOTS = [0, 0.62, 1.05, 1.4, 1.7, 2.0];
const SCALE_TABLE = [1, 0.68, 0.64, 0.6, 0.57, 0.54];

interface PreparedJar {
  index: number;
  root: THREE.Group;
  spinGroup: THREE.Group;
  bodyMesh: THREE.Mesh;
  lidGroup: THREE.Group;
  lidMesh: THREE.Mesh;
  labelMesh: THREE.Mesh | null;
  materials: THREE.MeshStandardMaterial[];
  textures: THREE.Texture[];
  aspect: number;
  midRadius: number;
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function toFloat32Attribute(attr: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): THREE.Float32BufferAttribute {
  const itemSize = attr.itemSize;
  const count = attr.count;
  const arr = new Float32Array(count * itemSize);
  for (let i = 0; i < count; i++) {
    arr[i * itemSize] = attr.getX(i);
    if (itemSize > 1) arr[i * itemSize + 1] = attr.getY(i);
    if (itemSize > 2) arr[i * itemSize + 2] = attr.getZ(i);
    if (itemSize > 3) arr[i * itemSize + 3] = attr.getW(i);
  }
  return new THREE.Float32BufferAttribute(arr, itemSize);
}

function loadImageCors(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = url;
  });
}

function buildCrispLabelTexture(
  img: HTMLImageElement,
  midRadius3d: number,
  maxAnisotropy: number
): { texture: THREE.CanvasTexture; labelTopFrac: number; labelBotFrac: number } | null {
  const W = img.naturalWidth || img.width;
  const H = img.naturalHeight || img.height;
  if (!W || !H) return null;

  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = W;
  srcCanvas.height = H;
  const srcCtx = srcCanvas.getContext('2d', { willReadFrequently: true });
  if (!srcCtx) return null;
  srcCtx.drawImage(img, 0, 0, W, H);
  const srcData = srcCtx.getImageData(0, 0, W, H).data;

  // 1. Sample background color at x=40 and x=W-41
  const sampleCols = [Math.min(40, W - 1), Math.max(0, W - 41)];
  let bgR = 0;
  let bgG = 0;
  let bgB = 0;
  let bgN = 0;
  const stepY = Math.max(1, Math.floor(H / 40));
  for (const sx of sampleCols) {
    for (let sy = 0; sy < H; sy += stepY) {
      const idx = (sy * W + sx) * 4;
      bgR += srcData[idx];
      bgG += srcData[idx + 1];
      bgB += srcData[idx + 2];
      bgN++;
    }
  }
  bgR /= Math.max(1, bgN);
  bgG /= Math.max(1, bgN);
  bgB /= Math.max(1, bgN);

  const colorDist = (r: number, g: number, b: number) =>
    Math.hypot(r - bgR, g - bgG, b - bgB);

  // Find jar silhouette (threshold 70)
  let jarTop = H;
  let jarBot = 0;
  for (let y = 0; y < H; y += 2) {
    let found = false;
    for (let x = Math.floor(W * 0.12); x < Math.floor(W * 0.88); x += 4) {
      const idx = (y * W + x) * 4;
      if (srcData[idx + 3] > 20 && colorDist(srcData[idx], srcData[idx + 1], srcData[idx + 2]) > 70) {
        found = true;
        break;
      }
    }
    if (found) {
      if (y < jarTop) jarTop = y;
      if (y > jarBot) jarBot = y;
    }
  }

  const jarH = jarBot - jarTop;
  if (jarH < H * 0.15) return null;

  // 2. Label spans jar height fractions 0.330 to 0.804
  const labelTopFrac = 0.33;
  const labelBotFrac = 0.804;
  const labelY0 = Math.round(jarTop + labelTopFrac * jarH);
  const labelY1 = Math.round(jarTop + labelBotFrac * jarH);
  const labelPxH = Math.max(10, labelY1 - labelY0);

  // 3. Find label left and right edges at middle row (threshold 60)
  const midY = Math.round((labelY0 + labelY1) * 0.5);
  let leftX = -1;
  let rightX = -1;
  for (let x = 20; x < W - 20; x++) {
    const idx = (midY * W + x) * 4;
    if (srcData[idx + 3] > 20 && colorDist(srcData[idx], srcData[idx + 1], srcData[idx + 2]) > 60) {
      leftX = x;
      break;
    }
  }
  for (let x = W - 21; x >= 20; x--) {
    const idx = (midY * W + x) * 4;
    if (srcData[idx + 3] > 20 && colorDist(srcData[idx], srcData[idx + 1], srcData[idx + 2]) > 60) {
      rightX = x;
      break;
    }
  }
  if (leftX < 0 || rightX <= leftX + 20) return null;

  const cx = (leftX + rightX) * 0.5;
  const rPx = (rightX - leftX) * 0.5;

  // 4. Plain-paper rows near top of label (0.04..0.10) for median kraft & brightness flattening
  const pRow0 = Math.round(labelY0 + labelPxH * 0.04);
  const pRow1 = Math.max(pRow0 + 2, Math.round(labelY0 + labelPxH * 0.1));
  const outW = 2048;
  const r3d = midRadius3d > 0.05 ? midRadius3d : 0.36;
  const outH = Math.max(256, Math.min(1024, Math.round(outW / ((2 * Math.PI * r3d * 1.012) / 0.5))));

  const maxAngleRad = (74 * Math.PI) / 180;
  const fadeStartRad = (64 * Math.PI) / 180;

  // Collect median kraft color & raw luminance profile along u
  const kraftR: number[] = [];
  const kraftG: number[] = [];
  const kraftB: number[] = [];
  const profile = new Float32Array(outW);
  const profileValid = new Uint8Array(outW);

  for (let u = 0; u < outW; u++) {
    const theta = (u / outW - 0.5) * Math.PI * 2;
    if (Math.abs(theta) > maxAngleRad) continue;
    const sx = clamp(Math.round(cx + Math.sin(theta) * rPx), 0, W - 1);
    let lumSum = 0;
    let cnt = 0;
    for (let y = pRow0; y < pRow1; y++) {
      const idx = (y * W + sx) * 4;
      const r = srcData[idx];
      const g = srcData[idx + 1];
      const b = srcData[idx + 2];
      lumSum += 0.299 * r + 0.587 * g + 0.114 * b;
      if (Math.abs(theta) < (50 * Math.PI) / 180 && (u & 3) === 0) {
        kraftR.push(r);
        kraftG.push(g);
        kraftB.push(b);
      }
      cnt++;
    }
    if (cnt > 0) {
      profile[u] = lumSum / cnt;
      profileValid[u] = 1;
    }
  }

  const median = (arr: number[], fallback: number) => {
    if (arr.length === 0) return fallback;
    arr.sort((a, b) => a - b);
    return arr[Math.floor(arr.length * 0.5)];
  };

  const kR = Math.round(median(kraftR, 214));
  const kG = Math.round(median(kraftG, 196));
  const kB = Math.round(median(kraftB, 170));

  // Smooth brightness profile 3 times with ±20 px box filter
  let curProf = new Float32Array(profile);
  const tmpProf = new Float32Array(outW);
  for (let pass = 0; pass < 3; pass++) {
    for (let u = 0; u < outW; u++) {
      if (!profileValid[u]) {
        tmpProf[u] = 0;
        continue;
      }
      let sum = 0;
      let cnt = 0;
      const a = Math.max(0, u - 20);
      const b = Math.min(outW - 1, u + 20);
      for (let j = a; j <= b; j++) {
        if (profileValid[j]) {
          sum += curProf[j];
          cnt++;
        }
      }
      tmpProf[u] = cnt > 0 ? sum / cnt : curProf[u];
    }
    curProf.set(tmpProf);
  }

  let pmax = 1;
  for (let u = 0; u < outW; u++) {
    if (profileValid[u] && curProf[u] > pmax) pmax = curProf[u];
  }

  // Unwrap onto 2048-wide canvas
  const outCanvas = document.createElement('canvas');
  outCanvas.width = outW;
  outCanvas.height = outH;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) return null;

  const outImg = outCtx.createImageData(outW, outH);
  const dst = outImg.data;

  // Fill with median kraft color
  for (let i = 0; i < outW * outH; i++) {
    const p = i * 4;
    dst[p] = kR;
    dst[p + 1] = kG;
    dst[p + 2] = kB;
    dst[p + 3] = 255;
  }

  for (let u = 0; u < outW; u++) {
    const theta = (u / outW - 0.5) * Math.PI * 2;
    const absTheta = Math.abs(theta);
    if (absTheta > maxAngleRad) continue;

    const alpha =
      absTheta <= fadeStartRad
        ? 1
        : clamp(1 - (absTheta - fadeStartRad) / (maxAngleRad - fadeStartRad), 0, 1);

    const sxFloat = cx + Math.sin(theta) * rPx;
    const sx0 = clamp(Math.floor(sxFloat), 0, W - 1);
    const sx1 = clamp(sx0 + 1, 0, W - 1);
    const fx = sxFloat - sx0;

    const gain =
      profileValid[u] && curProf[u] > 10 ? clamp(pmax / curProf[u], 1, 1.7) : 1;

    for (let v = 0; v < outH; v++) {
      const syFloat = labelY0 + (v / Math.max(1, outH - 1)) * (labelPxH - 1);
      const sy = clamp(Math.round(syFloat), 0, H - 1);
      const i0 = (sy * W + sx0) * 4;
      const i1 = (sy * W + sx1) * 4;

      const sr = lerp(srcData[i0], srcData[i1], fx) * gain;
      const sg = lerp(srcData[i0 + 1], srcData[i1 + 1], fx) * gain;
      const sb = lerp(srcData[i0 + 2], srcData[i1 + 2], fx) * gain;

      const di = (v * outW + u) * 4;
      dst[di] = clamp(Math.round(lerp(kR, sr, alpha)), 0, 255);
      dst[di + 1] = clamp(Math.round(lerp(kG, sg, alpha)), 0, 255);
      dst[di + 2] = clamp(Math.round(lerp(kB, sb, alpha)), 0, 255);
      dst[di + 3] = 255;
    }
  }

  outCtx.putImageData(outImg, 0, 0);

  const texture = new THREE.CanvasTexture(outCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(8, maxAnisotropy);
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;

  return { texture, labelTopFrac, labelBotFrac };
}

function splitJarGeometry(srcGeo: THREE.BufferGeometry, worldMatrix: THREE.Matrix4): {
  bodyGeo: THREE.BufferGeometry;
  lidGeo: THREE.BufferGeometry;
  aspect: number;
  midRadius: number;
} {
  const posAttr = toFloat32Attribute(srcGeo.attributes.position);
  const normAttr = srcGeo.attributes.normal
    ? toFloat32Attribute(srcGeo.attributes.normal)
    : null;
  const uvAttr = srcGeo.attributes.uv ? toFloat32Attribute(srcGeo.attributes.uv) : null;

  const tempGeo = new THREE.BufferGeometry();
  tempGeo.setAttribute('position', posAttr);
  if (normAttr) tempGeo.setAttribute('normal', normAttr);
  if (uvAttr) tempGeo.setAttribute('uv', uvAttr);
  if (srcGeo.index) tempGeo.setIndex(srcGeo.index.clone());

  tempGeo.applyMatrix4(worldMatrix);
  tempGeo.computeBoundingBox();
  const bbox = tempGeo.boundingBox!;
  const center = new THREE.Vector3();
  const size = new THREE.Vector3();
  bbox.getCenter(center);
  bbox.getSize(size);

  const scale = size.y > 0 ? 1 / size.y : 1;
  tempGeo.translate(-center.x, -center.y, -center.z);
  tempGeo.scale(scale, scale, scale);
  if (!normAttr) tempGeo.computeVertexNormals();

  // Compute aspect & widest radius in y ∈ [-0.17, 0.07]
  const p = tempGeo.attributes.position as THREE.BufferAttribute;
  let minBodyX = Infinity;
  let maxBodyX = -Infinity;
  let maxMidR = 0;

  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    if (y <= 0.365) {
      if (x < minBodyX) minBodyX = x;
      if (x > maxBodyX) maxBodyX = x;
    }
    if (y >= -0.17 && y <= 0.07) {
      const r = Math.hypot(x, z);
      if (r > maxMidR) maxMidR = r;
    }
  }
  const aspect =
    maxBodyX > minBodyX ? maxBodyX - minBodyX : size.x * scale || 0.735;

  // Split triangles by centroid y > 0.365
  const nonIndexed = tempGeo.index ? tempGeo.toNonIndexed() : tempGeo;
  const nPos = nonIndexed.attributes.position as THREE.BufferAttribute;
  const nNorm = nonIndexed.attributes.normal as THREE.BufferAttribute | undefined;
  const nUv = nonIndexed.attributes.uv as THREE.BufferAttribute | undefined;

  const bodyPos: number[] = [];
  const bodyNorm: number[] = [];
  const bodyUv: number[] = [];
  const lidPos: number[] = [];
  const lidNorm: number[] = [];
  const lidUv: number[] = [];

  for (let i = 0; i < nPos.count; i += 3) {
    const cy = (nPos.getY(i) + nPos.getY(i + 1) + nPos.getY(i + 2)) / 3;
    const isLid = cy > 0.365;
    const tPos = isLid ? lidPos : bodyPos;
    const tNorm = isLid ? lidNorm : bodyNorm;
    const tUv = isLid ? lidUv : bodyUv;

    for (let k = 0; k < 3; k++) {
      const vi = i + k;
      tPos.push(nPos.getX(vi), nPos.getY(vi), nPos.getZ(vi));
      if (nNorm) tNorm.push(nNorm.getX(vi), nNorm.getY(vi), nNorm.getZ(vi));
      if (nUv) tUv.push(nUv.getX(vi), nUv.getY(vi));
    }
  }

  if (nonIndexed !== tempGeo) nonIndexed.dispose();
  tempGeo.dispose();

  const makeGeo = (pa: number[], na: number[], ua: number[]) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pa, 3));
    if (na.length === pa.length) {
      g.setAttribute('normal', new THREE.Float32BufferAttribute(na, 3));
    } else {
      g.computeVertexNormals();
    }
    if (ua.length > 0) {
      g.setAttribute('uv', new THREE.Float32BufferAttribute(ua, 2));
    }
    return g;
  };

  return {
    bodyGeo: makeGeo(bodyPos, bodyNorm, bodyUv),
    lidGeo: makeGeo(lidPos, lidNorm, lidUv),
    aspect,
    midRadius: maxMidR || aspect * 0.5,
  };
}

export class JarSceneEngine {
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private pmremEnv: THREE.WebGLRenderTarget;
  private isSoftwareGl: boolean;

  private jars: Array<PreparedJar | null> = FLAVOURS.map(() => null);
  private readyCount = 0;
  private heroAspect = 0.735;

  private vw = 1440;
  private vh = 900;
  private canvasVisible = false;
  private disposed = false;

  // Dirty-tracking to skip redundant WebGL draws
  private lastT = -999;
  private lastVW = -1;
  private lastVH = -1;
  private lastReady = -1;
  private lastVisibleCount = -1;

  private onReadyChange?: (count: number) => void;

  constructor(canvas: HTMLCanvasElement, onReadyChange?: (count: number) => void) {
    this.canvas = canvas;
    this.onReadyChange = onReadyChange;
    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );

    this.scene = new THREE.Scene();

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.pmremEnv = pmrem.fromScene(roomEnv, 0.04);
    this.scene.environment = this.pmremEnv.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const dirLight = new THREE.DirectionalLight(0xffffff, 0.9);
    dirLight.position.set(-3, 5, 6);
    this.scene.add(dirLight);

    this.camera = new THREE.PerspectiveCamera(18, 16 / 9, 0.1, 100);
    this.camera.position.set(0, 0, 10);
    this.camera.lookAt(0, 0, 0);

    this.canvas.style.visibility = 'hidden';

    // Handle context loss gracefully
    this.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });
  }

  getHeroAspect(): number {
    return this.heroAspect;
  }

  resize(vw: number, vh: number): void {
    if (vw === this.vw && vh === this.vh) return;
    this.vw = Math.max(1, vw);
    this.vh = Math.max(1, vh);
    this.camera.aspect = this.vw / this.vh;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.vw, this.vh, false);
    this.lastVW = -1; // mark dirty
  }

  async loadAllJars(): Promise<void> {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    const allTextures: THREE.Texture[] = [];

    for (let i = 0; i < FLAVOURS.length; i++) {
      if (this.disposed) return;
      const flav: FlavourSpec = FLAVOURS[i];
      try {
        const gltf = await loader.loadAsync(ASSETS.glbUrl(flav.key));
        if (this.disposed) return;
        await nextFrame();

        gltf.scene.updateMatrixWorld(true);
        let firstMesh: THREE.Mesh | null = null;
        gltf.scene.traverse((obj) => {
          if (!firstMesh && (obj as THREE.Mesh).isMesh) {
            firstMesh = obj as THREE.Mesh;
          }
        });

        if (!firstMesh) continue;
        const mesh = firstMesh as THREE.Mesh;
        const { bodyGeo, lidGeo, aspect, midRadius } = splitJarGeometry(
          mesh.geometry,
          mesh.matrixWorld
        );

        if (i === 0) {
          this.heroAspect = aspect;
        }

        const baseMat = (
          Array.isArray(mesh.material) ? mesh.material[0] : mesh.material
        ) as THREE.MeshStandardMaterial;

        const bodyMat = baseMat.clone();
        const lidMat = baseMat.clone();

        const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
        const lidMesh = new THREE.Mesh(lidGeo, lidMat);

        const lidGroup = new THREE.Group();
        lidGroup.add(lidMesh);

        const spinGroup = new THREE.Group();
        spinGroup.add(bodyMesh);
        spinGroup.add(lidGroup);

        const root = new THREE.Group();
        root.add(spinGroup);
        root.visible = false;

        const materials: THREE.MeshStandardMaterial[] = [bodyMat, lidMat];
        const textures: THREE.Texture[] = [];
        if (bodyMat.map) textures.push(bodyMat.map);
        if (bodyMat.normalMap) textures.push(bodyMat.normalMap);
        if (bodyMat.roughnessMap) textures.push(bodyMat.roughnessMap);

        // Build crisp label band from 2048px still
        let labelMesh: THREE.Mesh | null = null;
        try {
          const stillImg = await loadImageCors(proxyImg(flav.stillFile, 2048));
          if (!this.disposed) {
            await nextFrame();
            const built = buildCrispLabelTexture(stillImg, midRadius, maxAniso);
            if (built) {
              const pad = 0.01;
              const yTop = 0.5 - built.labelTopFrac + pad;
              const yBot = 0.5 - built.labelBotFrac - pad;
              const bandH = Math.max(0.1, yTop - yBot);
              const bandY = (yTop + yBot) * 0.5;
              const cylRadius = midRadius * 1.012;

              const labelGeo = new THREE.CylinderGeometry(
                cylRadius,
                cylRadius,
                bandH,
                160,
                1,
                true,
                -Math.PI,
                Math.PI * 2
              );
              const labelMat = new THREE.MeshStandardMaterial({
                map: built.texture,
                roughness: 0.86,
                metalness: 0,
              });
              labelMesh = new THREE.Mesh(labelGeo, labelMat);
              labelMesh.position.y = bandY;
              spinGroup.add(labelMesh);
              materials.push(labelMat);
              textures.push(built.texture);
            }
          }
        } catch {
          // Graceful fallback: GLB native texture remains cleanly visible
        }

        const prepared: PreparedJar = {
          index: i,
          root,
          spinGroup,
          bodyMesh,
          lidGroup,
          lidMesh,
          labelMesh,
          materials,
          textures,
          aspect,
          midRadius,
        };

        this.jars[i] = prepared;
        this.scene.add(root);
        this.readyCount++;
        this.onReadyChange?.(this.readyCount);
        allTextures.push(...textures);

        // Dispose source mesh geometry to free memory
        mesh.geometry.dispose();
        await nextFrame();
      } catch {
        // Continue loading remaining jars even if one fails
      }
    }

    // Pre-upload every texture, one per frame, to avoid first-use hitches
    const seen = new Set<THREE.Texture>();
    for (const tex of allTextures) {
      if (this.disposed) return;
      if (seen.has(tex)) continue;
      seen.add(tex);
      try {
        this.renderer.initTexture(tex);
      } catch {
        // Ignore
      }
      await nextFrame();
    }

    // Compile shaders async with jars briefly visible (skip on software WebGL)
    if (!this.disposed && !this.isSoftwareGl && typeof this.renderer.compileAsync === 'function') {
      const prevVis = this.jars.map((j) => (j ? j.root.visible : false));
      for (const j of this.jars) {
        if (j) j.root.visible = true;
      }
      try {
        await this.renderer.compileAsync(this.scene, this.camera);
      } catch {
        // Ignore
      }
      for (let i = 0; i < this.jars.length; i++) {
        const j = this.jars[i];
        if (j) j.root.visible = prevVis[i];
      }
      this.lastReady = -1; // trigger fresh draw
    }
  }

  private placeJar(jar: PreparedJar, pose: JarPose, wpp: number, z = 0): void {
    jar.root.position.set(
      (pose.x - this.vw * 0.5) * wpp,
      (this.vh * 0.5 - pose.y) * wpp,
      z
    );
    jar.root.scale.setScalar(Math.max(0.0001, pose.h * wpp));
    jar.root.rotation.set(0, 0, THREE.MathUtils.degToRad(pose.rz));
  }

  private setJarBrightness(jar: PreparedJar, brightness: number): void {
    const b = clamp(brightness, 0.1, 1);
    for (const m of jar.materials) {
      m.color.setScalar(b);
    }
  }

  update(T: number, metrics: ViewportMetrics): void {
    const exitAlpha = 1 - seg(T, 8.25, 8.45);
    const shouldShowAny = T > 0.0001 && T <= 8.45 && exitAlpha > 0.001;

    if (!shouldShowAny || this.readyCount === 0) {
      if (this.canvasVisible) {
        this.canvas.style.visibility = 'hidden';
        this.canvas.style.opacity = '0';
        this.canvasVisible = false;
        for (const j of this.jars) {
          if (j) j.root.visible = false;
        }
        this.lastVisibleCount = 0;
      }
      return;
    }

    const heroPose = getHeroJarPose(metrics.vw, metrics.vh, metrics.isMobile, this.heroAspect);
    const orbitPose = getOrbitJarPose(metrics);
    const carPose = getCarouselJarPose(metrics);

    const wpp = (2 * 10 * Math.tan(THREE.MathUtils.degToRad(9))) / Math.max(1, metrics.vh);
    let visibleCount = 0;

    if (T <= 1) {
      // State 0 -> 1: Hero pose + Lid drop
      for (let i = 0; i < this.jars.length; i++) {
        const jar = this.jars[i];
        if (!jar) continue;
        if (i === 0) {
          jar.root.visible = true;
          visibleCount++;
          this.placeJar(jar, heroPose, wpp, 0);
          jar.spinGroup.rotation.y = 0;
          this.setJarBrightness(jar, 1);

          if (T < 0.45) {
            jar.lidGroup.visible = false;
          } else {
            jar.lidGroup.visible = true;
            const lp = seg(T, 0.45, 0.85);
            const dropHeights = (heroPose.y + heroPose.h) / Math.max(1, heroPose.h) + 0.2;
            const lift = (1 - easeOutBack(lp, 1.15)) * dropHeights;
            jar.lidGroup.position.y = lift;
          }
        } else {
          jar.root.visible = false;
        }
      }
    } else if (T <= 2) {
      // State 1 -> 2: Hero -> Orbit pose
      const p = easeInOutCubic(seg(T, 1, 1.4));
      const pose = lerpPose(heroPose, orbitPose, p);

      for (let i = 0; i < this.jars.length; i++) {
        const jar = this.jars[i];
        if (!jar) continue;
        if (i === 0) {
          jar.root.visible = true;
          visibleCount++;
          jar.lidGroup.visible = true;
          jar.lidGroup.position.y = 0;
          this.placeJar(jar, pose, wpp, 0);
          jar.spinGroup.rotation.y = 0;
          this.setJarBrightness(jar, 1);
        } else {
          jar.root.visible = false;
        }
      }
    } else if (T < 3) {
      // State 2 -> 3: Orbit -> Carousel transition, jars 1..5 slide in from right spinning
      const centerP = easeInOutCubic(seg(T, 2.2, 2.8));
      const centerPose = lerpPose(orbitPose, carPose, centerP);
      const slotTable = metrics.isMobile ? MOBILE_SLOTS : DESKTOP_SLOTS;
      const slotScale = metrics.isMobile ? 0.55 * metrics.vw : metrics.vw;

      for (let i = 0; i < this.jars.length; i++) {
        const jar = this.jars[i];
        if (!jar) continue;
        jar.lidGroup.visible = true;
        jar.lidGroup.position.y = 0;

        if (i === 0) {
          jar.root.visible = true;
          visibleCount++;
          this.placeJar(jar, centerPose, wpp, 0);
          jar.spinGroup.rotation.y = 0;
          this.setJarBrightness(jar, 1);
        } else {
          const rawEntry = clamp(seg(T, 2.3, 3) * 1.3 - 0.06 * i, 0, 1);
          if (rawEntry <= 0.001) {
            jar.root.visible = false;
            continue;
          }
          const e = easeOutQuart(rawEntry);
          const d = i; // at carousel start pos=0
          const dAbs = Math.abs(d);
          const baseOffsetX = interpTable(slotTable, dAbs) * slotScale;
          const slideX = (1 - e) * 0.75 * metrics.vw;
          const sc = interpTable(SCALE_TABLE, dAbs);
          const y = carPose.y - (1 - sc) * carPose.h * 0.06;
          const rz = -(12 * Math.min(dAbs, 1) + 2 * Math.max(dAbs - 1, 0));
          const bright = Math.max(
            0.18,
            lerp(1, 0.3, clamp(dAbs)) - 0.04 * Math.max(dAbs - 1, 0)
          );

          jar.root.visible = true;
          visibleCount++;
          this.placeJar(
            jar,
            {
              x: carPose.x + baseOffsetX + slideX,
              y,
              h: carPose.h * sc,
              rz,
            },
            wpp,
            -dAbs * 0.08
          );
          const entryTurn = (1 - e) * Math.PI * 2;
          const inwardAngle = -clamp(d * 0.22, -0.5, 0.5);
          jar.spinGroup.rotation.y = entryTurn + inwardAngle;
          this.setJarBrightness(jar, bright);
        }
      }
    } else {
      // State 3 -> 8 (+ exit 8..8.45): 6-jar 3D carousel row
      const k = Math.min(Math.floor(T - 3), 4);
      const frac = T >= 8 ? 0 : T - 3 - k;
      const easedFrac = easeOutQuart(frac);
      const pos = T >= 8 ? 5 : k + easedFrac;

      const slotTable = metrics.isMobile ? MOBILE_SLOTS : DESKTOP_SLOTS;
      const slotScale = metrics.isMobile ? 0.55 * metrics.vw : metrics.vw;
      const isGliding = T < 8 && frac > 0.0005 && frac < 0.9995;
      const glideSpin = isGliding ? -Math.PI * 2 * (1 - easedFrac) : 0;

      for (let i = 0; i < this.jars.length; i++) {
        const jar = this.jars[i];
        if (!jar) continue;
        jar.lidGroup.visible = true;
        jar.lidGroup.position.y = 0;

        const d = i - pos;
        const dAbs = Math.abs(d);
        const sgn = d < 0 ? -1 : d > 0 ? 1 : 0;

        const offsetX = sgn * interpTable(slotTable, dAbs) * slotScale;
        const sc = interpTable(SCALE_TABLE, dAbs);
        const y = carPose.y - (1 - sc) * carPose.h * 0.06;
        let rz = -sgn * (12 * Math.min(dAbs, 1) + 2 * Math.max(dAbs - 1, 0));

        if (dAbs < 0.5 && isGliding) {
          rz += Math.sin(Math.PI * 2 * frac) * (1 - frac) * 5;
        }

        const bright = Math.max(
          0.18,
          lerp(1, 0.3, clamp(dAbs)) - 0.04 * Math.max(dAbs - 1, 0)
        );
        const inwardAngle = -clamp(d * 0.22, -0.5, 0.5);

        jar.root.visible = true;
        visibleCount++;
        this.placeJar(
          jar,
          {
            x: carPose.x + offsetX,
            y,
            h: carPose.h * sc,
            rz,
          },
          wpp,
          -dAbs * 0.08
        );
        jar.spinGroup.rotation.y = glideSpin + inwardAngle;
        this.setJarBrightness(jar, bright);
      }
    }

    if (visibleCount === 0) {
      if (this.canvasVisible) {
        this.canvas.style.visibility = 'hidden';
        this.canvasVisible = false;
      }
      return;
    }

    if (!this.canvasVisible) {
      this.canvas.style.visibility = 'visible';
      this.canvasVisible = true;
    }
    this.canvas.style.opacity = String(exitAlpha);

    // Render only when T, viewport size, ready count, or visible count changed
    const isDirty =
      Math.abs(T - this.lastT) > 0.00001 ||
      this.vw !== this.lastVW ||
      this.vh !== this.lastVH ||
      this.readyCount !== this.lastReady ||
      visibleCount !== this.lastVisibleCount;

    if (isDirty) {
      this.lastT = T;
      this.lastVW = this.vw;
      this.lastVH = this.vh;
      this.lastReady = this.readyCount;
      this.lastVisibleCount = visibleCount;
      this.renderer.render(this.scene, this.camera);
    }
  }

  dispose(): void {
    this.disposed = true;
    for (const j of this.jars) {
      if (!j) continue;
      j.bodyMesh.geometry.dispose();
      j.lidMesh.geometry.dispose();
      if (j.labelMesh) j.labelMesh.geometry.dispose();
      for (const m of j.materials) m.dispose();
      for (const t of j.textures) t.dispose();
    }
    this.pmremEnv.dispose();
    this.renderer.dispose();
  }
}
