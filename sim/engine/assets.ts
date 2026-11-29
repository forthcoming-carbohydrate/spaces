import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import heights from "../assets/models/heights.json";

// Models and textures are CC0 from Poly Haven, packed by tools/fetch-assets.ts.

const modelUrls = import.meta.glob<string>("../assets/models/*.glb", {
  query: "?url",
  import: "default",
  eager: true,
});
const textureUrls = import.meta.glob<string>("../assets/textures/*.webp", {
  query: "?url",
  import: "default",
  eager: true,
});

const basename = (p: string) =>
  p.slice(p.lastIndexOf("/") + 1).replace(/\.\w+$/, "");
const modelHeights = new Map<string, number>(Object.entries(heights));
const models = new Map<string, THREE.Object3D>();
const textures = new Map<string, THREE.Texture>();

export async function loadAssets(onProgress: (fraction: number) => void) {
  const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const tex = new THREE.TextureLoader();
  const jobs = [
    ...Object.entries(modelUrls).map(async ([file, url]) => {
      const { scene } = await gltf.loadAsync(url);
      const id = basename(file);
      models.set(id, normalize(scene, modelHeights.get(id)));
    }),
    ...Object.entries(textureUrls).map(async ([file, url]) => {
      textures.set(basename(file), await tex.loadAsync(url));
    }),
  ];
  let done = 0;
  await Promise.all(
    jobs.map((job) =>
      job.then(() => {
        done += 1;
        onProgress(done / jobs.length);
      }),
    ),
  );
}

// Wrap a model so it is at real-world scale, its footprint is centred on the
// origin and it sits on y = 0.
function normalize(scene: THREE.Object3D, height: number | undefined) {
  let box = new THREE.Box3().setFromObject(scene);
  if (height) {
    scene.scale.multiplyScalar(height / (box.max.y - box.min.y));
    box = new THREE.Box3().setFromObject(scene);
  }
  const center = box.getCenter(new THREE.Vector3());
  scene.position.set(-center.x, -box.min.y, -center.z);
  scene.traverse((o) => {
    if ("isMesh" in o && o.isMesh === true) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  const root = new THREE.Group();
  root.add(scene);
  return root;
}

export function modelIds() {
  return [...models.keys()];
}

export function model(id: string): THREE.Object3D {
  const m = models.get(id);
  if (!m) {
    throw new Error(`Missing model ${id}`);
  }
  return m.clone();
}

export function modelSize(id: string) {
  const m = models.get(id);
  if (!m) {
    throw new Error(`Missing model ${id}`);
  }
  return new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3());
}

function texture(id: string, repeat: [number, number], color = false) {
  const base = textures.get(id);
  if (!base) {
    throw new Error(`Missing texture ${id}`);
  }
  const t = base.clone();
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  t.anisotropy = 8;
  t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}

// A PBR material from a Poly Haven texture set. `repeat` is in tiles per UV unit.
// With `paint`, only the relief is kept: a flat colour over the texture's bumps.
export function surface(
  id: string,
  repeat: [number, number] = [1, 1],
  params: THREE.MeshStandardMaterialParameters & { paint?: boolean } = {},
) {
  const { paint, ...rest } = params;
  const arm = texture(`${id}_arm`, repeat);
  return new THREE.MeshStandardMaterial({
    map: paint ? null : texture(`${id}_diff`, repeat, true),
    normalMap: texture(`${id}_nor`, repeat),
    roughnessMap: arm,
    aoMap: arm,
    aoMapIntensity: 0.6,
    ...rest,
  });
}
