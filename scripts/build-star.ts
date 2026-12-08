/**
 * Generates the puffy 5-point star and writes it as a meshopt-compressed,
 * quantised GLB to public/models/star.glb.
 *
 * Outline: a straight-edged 5-point star polygon whose radius R(θ) is smoothed
 * around the circle, which rounds both the tips and the inner corners.
 *
 * Body: each point inside the outline is lifted by its distance to the edge
 * (a round bevel of EDGE_RADIUS) plus a gentle dome toward the centre, then
 * mirrored for the back. Front and back meet at the rim with a vertical
 * tangent, so the silhouette is round from every angle.
 *
 * Two meshes are written: `star` (full detail) and `star_lod` (for distance).
 *
 * Run: bun run build:models
 */
import { Document, NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { meshopt } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import path from "node:path";

const POINTS = 5;
const OUTER = 1;
// Inner corner radius. 0.38 is a classic sharp star; higher is chubbier.
const INNER = 0.5;
// Angular smoothing (radians, gaussian sigma) that rounds tips and corners.
const CORNER_SMOOTHING = 0.05;
// Width of the rounded bevel around the edge, and its height.
const EDGE_RADIUS = 0.22;
const EDGE_DEPTH = 0.2;
// Extra height at the centre, fading to nothing at OUTER.
const DOME_DEPTH = 0.1;

const OUTLINE_SAMPLES = 2048;

/** Radius of the straight-edged star polygon at angle θ, tip pointing up (+Y). */
function polygonRadius(theta: number): number {
  const step = Math.PI / POINTS;
  // Angle relative to the top tip, folded into one tip-to-corner half-segment.
  let a = (((theta - Math.PI / 2) % (2 * step)) + 2 * step) % (2 * step);
  if (a > step) a = 2 * step - a;
  // Ray from the origin at angle a against the edge from the tip (OUTER, 0)
  // to the inner corner (INNER at angle step).
  const [px, py] = [OUTER, 0];
  const [qx, qy] = [INNER * Math.cos(step), INNER * Math.sin(step)];
  const [ex, ey] = [qx - px, qy - py];
  const [dx, dy] = [Math.cos(a), Math.sin(a)];
  // Solve origin + r·d = p + u·e for r.
  return (px * ey - py * ex) / (dx * ey - dy * ex);
}

/** Smoothed outline radius, sampled evenly around the circle. */
const outlineRadii = (() => {
  const raw = Array.from({ length: OUTLINE_SAMPLES }, (_, i) =>
    polygonRadius((i / OUTLINE_SAMPLES) * Math.PI * 2),
  );
  const sigma = (CORNER_SMOOTHING / (Math.PI * 2)) * OUTLINE_SAMPLES;
  const reach = Math.ceil(sigma * 3);
  const kernel = Array.from({ length: reach * 2 + 1 }, (_, k) => Math.exp(-((k - reach) ** 2) / (2 * sigma * sigma)));
  const total = kernel.reduce((a, b) => a + b, 0);
  return raw.map((_, i) =>
    kernel.reduce((sum, w, k) => sum + w * raw[(i + k - reach + OUTLINE_SAMPLES) % OUTLINE_SAMPLES], 0) / total,
  );
})();

/** Outline as 2D points, for distance queries. */
const outlinePoints = outlineRadii.map((r, i) => {
  const theta = (i / OUTLINE_SAMPLES) * Math.PI * 2;
  return [r * Math.cos(theta), r * Math.sin(theta)] as const;
});

function outline(theta: number): number {
  const f = (((theta / (Math.PI * 2)) % 1) + 1) % 1 * OUTLINE_SAMPLES;
  const i = Math.floor(f);
  const t = f - i;
  return outlineRadii[i % OUTLINE_SAMPLES] * (1 - t) + outlineRadii[(i + 1) % OUTLINE_SAMPLES] * t;
}

function distanceToOutline(x: number, y: number): number {
  let best = Infinity;
  for (let i = 0; i < OUTLINE_SAMPLES; i++) {
    const [ax, ay] = outlinePoints[i];
    const [bx, by] = outlinePoints[(i + 1) % OUTLINE_SAMPLES];
    const [ex, ey] = [bx - ax, by - ay];
    const u = Math.min(1, Math.max(0, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey)));
    best = Math.min(best, Math.hypot(x - ax - u * ex, y - ay - u * ey));
  }
  return best;
}

/** Height of the front surface above the z = 0 rim plane. */
function height(x: number, y: number): number {
  const d = Math.min(distanceToOutline(x, y) / EDGE_RADIUS, 1);
  const bevel = Math.sqrt(1 - (1 - d) ** 2);
  const dome = Math.max(0, 1 - (x * x + y * y) / (OUTER * OUTER));
  return bevel * (EDGE_DEPTH + DOME_DEPTH * dome);
}

type MeshData = {
  positions: Float32Array<ArrayBuffer>;
  normals: Float32Array<ArrayBuffer>;
  indices: Uint32Array<ArrayBuffer>;
};

function buildStar(thetaSegments: number, phiSegments: number): MeshData {
  // Vertex layout: front pole, (phiSegments - 1) rings of thetaSegments, back pole.
  // Rings wrap around in θ without a duplicated seam so normals stay smooth.
  const rings = phiSegments - 1;
  const vertexCount = 2 + rings * thetaSegments;
  const positions = new Float32Array(vertexCount * 3);

  const centre = height(0, 0);
  positions.set([0, 0, centre], 0);
  for (let r = 0; r < rings; r++) {
    const phi = ((r + 1) / phiSegments) * Math.PI;
    for (let s = 0; s < thetaSegments; s++) {
      const theta = (s / thetaSegments) * Math.PI * 2;
      // sin(φ) packs rings toward the rim, where the bevel curves fastest.
      const radius = outline(theta) * Math.sin(phi);
      const [x, y] = [radius * Math.cos(theta), radius * Math.sin(theta)];
      // The rim ring (φ = π/2) sits exactly on the outline at z = 0.
      const rim = Math.abs(phi - Math.PI / 2) < 1e-9;
      const z = rim ? 0 : Math.sign(Math.cos(phi)) * height(x, y);
      positions.set([x, y, z], (1 + r * thetaSegments + s) * 3);
    }
  }
  const back = vertexCount - 1;
  positions.set([0, 0, -centre], back * 3);

  const ring = (r: number, s: number) => 1 + r * thetaSegments + (s % thetaSegments);
  const indices: number[] = [];
  for (let s = 0; s < thetaSegments; s++) {
    indices.push(0, ring(0, s), ring(0, s + 1));
    indices.push(back, ring(rings - 1, s + 1), ring(rings - 1, s));
  }
  for (let r = 0; r < rings - 1; r++) {
    for (let s = 0; s < thetaSegments; s++) {
      const a = ring(r, s);
      const b = ring(r, s + 1);
      const c = ring(r + 1, s);
      const d = ring(r + 1, s + 1);
      indices.push(a, c, b, b, c, d);
    }
  }

  return { positions, normals: vertexNormals(positions, indices), indices: Uint32Array.from(indices) };
}

/** Area-weighted smooth normals. */
function vertexNormals(positions: Float32Array, indices: number[]): Float32Array<ArrayBuffer> {
  const normals = new Float32Array(positions.length);
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [indices[i] * 3, indices[i + 1] * 3, indices[i + 2] * 3];
    const e1 = [positions[b] - positions[a], positions[b + 1] - positions[a + 1], positions[b + 2] - positions[a + 2]];
    const e2 = [positions[c] - positions[a], positions[c + 1] - positions[a + 1], positions[c + 2] - positions[a + 2]];
    const n = [
      e1[1] * e2[2] - e1[2] * e2[1],
      e1[2] * e2[0] - e1[0] * e2[2],
      e1[0] * e2[1] - e1[1] * e2[0],
    ];
    for (const v of [a, b, c]) {
      normals[v] += n[0];
      normals[v + 1] += n[1];
      normals[v + 2] += n[2];
    }
  }
  for (let i = 0; i < normals.length; i += 3) {
    const len = Math.hypot(normals[i], normals[i + 1], normals[i + 2]) || 1;
    normals[i] /= len;
    normals[i + 1] /= len;
    normals[i + 2] /= len;
  }
  return normals;
}

function addMesh(doc: Document, name: string, data: MeshData) {
  const buffer = doc.getRoot().listBuffers()[0];
  const prim = doc
    .createPrimitive()
    .setAttribute("POSITION", doc.createAccessor().setType("VEC3").setArray(data.positions).setBuffer(buffer))
    .setAttribute("NORMAL", doc.createAccessor().setType("VEC3").setArray(data.normals).setBuffer(buffer))
    .setIndices(doc.createAccessor().setType("SCALAR").setArray(data.indices).setBuffer(buffer));
  const mesh = doc.createMesh(name).addPrimitive(prim);
  return doc.createNode(name).setMesh(mesh);
}

async function main() {
  await MeshoptEncoder.ready;

  const doc = new Document();
  doc.createBuffer();
  const scene = doc.createScene("scene");
  scene.addChild(addMesh(doc, "star", buildStar(160, 48)));
  scene.addChild(addMesh(doc, "star_lod", buildStar(60, 16)));

  // meshopt() reorders, quantises (KHR_mesh_quantization) and compresses
  // (EXT_meshopt_compression).
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: "high" }));

  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });
  const out = path.resolve("public", "models", "star.glb");
  await io.write(out, doc);
  console.log(`wrote ${path.relative(process.cwd(), out)}`);
}

main();
