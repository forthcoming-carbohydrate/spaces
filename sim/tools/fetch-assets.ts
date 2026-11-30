// Usage: bun run sim/tools/fetch-assets.ts
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import { z } from "zod";

const root = path.resolve(import.meta.dirname, "../assets");

// Poly Haven id -> max texture size for the packed model.
const models = {
  drill_press_01: 1024,
  metal_tool_chest: 1024,
  tool_cart: 1024,
  steel_frame_shelves_01: 1024,
  bench_vice_01: 512,
  hand_plane_no4: 512,
  wooden_hammer_01: 512,
  measuring_tape_01: 512,
  hanging_industrial_lamp: 512,
  cardboard_box_01: 512,
  wooden_crate_01: 512,
  handsaw_wood: 512,
  plastic_crate_01: 512,
  security_camera_02: 512,
  sofa_02: 1024,
  mid_century_lounge_chair: 1024,
  modern_coffee_table_01: 1024,
  modern_wooden_cabinet: 1024,
  wooden_display_shelves_01: 1024,
  potted_plant_01: 1024,
  potted_plant_02: 1024,
  potted_plant_04: 512,
  dining_chair_02: 1024,
  painted_wooden_table: 1024,
  modern_ceiling_lamp_01: 512,
  ceramic_vase_01: 512,
} as const satisfies Record<string, number>;

const textures = [
  "concrete_floor_worn_001",
  "plywood",
  "wood_table_001",
  "white_plaster_02",
  "herringbone_parquet",
  "marble_01",
  "oak_veneer_01",
  "rosewood_veneer1",
  "black_oak_veneer",
  "poly_wool_herringbone",
];

const fileRefSchema = z.object({ url: z.string(), size: z.number() });
const gltfFilesSchema = z.object({
  gltf: z.record(
    z.string(),
    z.object({
      gltf: fileRefSchema.extend({
        include: z.record(z.string(), fileRefSchema),
      }),
    }),
  ),
});
// Only the 1k JPG of each map is used; other formats vary in shape.
const textureMapSchema = z.object({
  "1k": z.object({ jpg: fileRefSchema.optional() }).optional(),
});
const textureFilesSchema = z.record(z.string(), z.unknown());
const infoSchema = z.object({
  dimensions: z.tuple([z.number(), z.number(), z.number()]),
});

async function files<T extends z.ZodType>(
  id: string,
  schema: T,
): Promise<z.infer<T>> {
  const res = await fetch(`https://api.polyhaven.com/files/${id}`);
  if (!res.ok) {
    throw new Error(`${id}: ${res.status}`);
  }
  return schema.parse(await res.json());
}

async function download(url: string, to: string) {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`${url}: ${res.status}`);
  }
  await mkdir(path.dirname(to), { recursive: true });
  await Bun.write(to, res);
}

async function fetchModel(id: string, size: number) {
  const out = path.join(root, "models", `${id}.glb`);
  if (await Bun.file(out).exists()) {
    return;
  }
  const { gltf } = await files(id, gltfFilesSchema);
  const entry = gltf["1k"]?.gltf;
  if (!entry) {
    throw new Error(`${id}: no 1k glTF`);
  }
  const dir = await mkdtemp(path.join(tmpdir(), `ph-${id}-`));
  try {
    const src = path.join(dir, `${id}.gltf`);
    await download(entry.url, src);
    await Promise.all(
      Object.entries(entry.include).map(([rel, f]) => {
        const to = path.join(dir, rel);
        if (path.relative(dir, to).startsWith("..")) {
          throw new Error(`${id}: include path escapes ${dir}: ${rel}`);
        }
        return download(f.url, to);
      }),
    );
    const proc = Bun.spawn(
      [
        "bunx",
        "--bun",
        "@gltf-transform/cli",
        "optimize",
        src,
        out,
        "--compress",
        "meshopt",
        "--texture-compress",
        "webp",
        "--texture-size",
        String(size),
        "--simplify",
        "false",
      ],
      { stdout: "ignore", stderr: "inherit" },
    );
    if ((await proc.exited) !== 0) {
      throw new Error(`${id}: gltf-transform failed`);
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

async function fetchTexture(id: string) {
  const maps = await files(id, textureFilesSchema);
  const wanted = {
    Diffuse: "diff",
    nor_gl: "nor",
    arm: "arm",
  };
  await Promise.all(
    Object.entries(wanted).map(async ([key, suffix]) => {
      const out = path.join(root, "textures", `${id}_${suffix}.webp`);
      const map = textureMapSchema.safeParse(maps[key]);
      const ref = map.success ? map.data["1k"]?.jpg : undefined;
      if (!ref || (await Bun.file(out).exists())) {
        return;
      }
      const res = await fetch(ref.url);
      if (!res.ok) {
        throw new Error(`${ref.url}: ${res.status}`);
      }
      const jpg = Buffer.from(await res.arrayBuffer());
      await mkdir(path.dirname(out), { recursive: true });
      await sharp(jpg).webp({ quality: 80 }).toFile(out);
    }),
  );
}

// Some source files are not authored at real-world scale, so record the
// published height (metres) and let the loader scale each model to it.
async function height(id: string) {
  const res = await fetch(`https://api.polyhaven.com/info/${id}`);
  if (!res.ok) {
    throw new Error(`${id} info: ${res.status}`);
  }
  const info = infoSchema.parse(await res.json());
  return info.dimensions[2] / 1000;
}

await mkdir(path.join(root, "models"), { recursive: true });
const heights: Record<string, number> = {};
for (const [id, size] of Object.entries(models)) {
  process.stdout.write(`model   ${id}\n`);
  await fetchModel(id, size);
  heights[id] = Number((await height(id)).toFixed(4));
}
await Bun.write(
  path.join(root, "models", "heights.json"),
  `${JSON.stringify(heights, null, 2)}\n`,
);
await Promise.all(
  textures.map(async (id) => {
    await fetchTexture(id);
    process.stdout.write(`texture ${id}\n`);
  }),
);
