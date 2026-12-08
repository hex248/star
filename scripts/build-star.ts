/**
 * Generates the puffy 5-point star and writes it as a meshopt-compressed,
 * quantised GLB to public/models/star.glb.
 *
 * The star is a squashed sphere whose equator follows a star-shaped outline:
 *   p(θ, φ) = (R(θ)·sinφ·cosθ, R(θ)·sinφ·sinθ, H·cosφ)
 * so it is thickest at the centre and rounds off to a thin edge at the rim.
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
const INNER = 0.52;
// >1 sharpens the tips and widens the valleys; 1 is a plain cosine flower.
const TIP_SHARPNESS = 1.8;
// Half-thickness at the centre.
const HALF_DEPTH = 0.32;
const MEAN_RADIUS = (OUTER + INNER) / 2;
// Higher keeps the centre rounder for longer before the arms take over.
const CENTRE_SMOOTHING = 3;

/** Outline radius at angle θ, with a tip pointing up (+Y). */
function outline(theta: number): number {
  const wave = (Math.cos(POINTS * (theta - Math.PI / 2)) + 1) / 2;
  return INNER + (OUTER - INNER) * Math.pow(wave, TIP_SHARPNESS);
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

  positions.set([0, 0, HALF_DEPTH], 0);
  for (let r = 0; r < rings; r++) {
    const phi = ((r + 1) / phiSegments) * Math.PI;
    for (let s = 0; s < thetaSegments; s++) {
      const theta = (s / thetaSegments) * Math.PI * 2;
      // Near the poles, blend the outline toward a circle so the arm ridges
      // fade out instead of pinching into the centre.
      const t = Math.sin(phi);
      const shape = MEAN_RADIUS + (outline(theta) - MEAN_RADIUS) * Math.pow(t, CENTRE_SMOOTHING);
      const radius = shape * t;
      const i = 1 + r * thetaSegments + s;
      positions.set(
        [radius * Math.cos(theta), radius * Math.sin(theta), HALF_DEPTH * Math.cos(phi)],
        i * 3,
      );
    }
  }
  const back = vertexCount - 1;
  positions.set([0, 0, -HALF_DEPTH], back * 3);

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
  scene.addChild(addMesh(doc, "star", buildStar(150, 40)));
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
