import { BufferGeometry, Float32BufferAttribute, Matrix3, type Matrix4, Vector2, Vector3 } from "three";

/**
 * Picks `count` fracture seeds spread evenly over a mesh, in star space XY.
 * Up to half come from `impacts` (the click points), so areas hit hardest
 * break around where they were hit; the rest are added by farthest-point
 * sampling over the triangle centres. Seeding from triangles means every seed
 * owns at least one triangle, so the fracture gives exactly `count` pieces.
 */
export function pickSeeds(geometry: BufferGeometry, toStar: Matrix4, impacts: Vector2[], count: number): Vector2[] {
  const position = geometry.getAttribute("position");
  const index = geometry.getIndex();
  const triangleCount = (index ? index.count : position.count) / 3;
  const p = new Vector3();
  const candidates: Vector2[] = [];
  for (let t = 0; t < triangleCount; t++) {
    const c = new Vector2();
    for (let k = 0; k < 3; k++) {
      p.fromBufferAttribute(position, index ? index.getX(t * 3 + k) : t * 3 + k).applyMatrix4(toStar);
      c.x += p.x / 3;
      c.y += p.y / 3;
    }
    candidates.push(c);
  }

  // Snap impacts to their nearest triangle so each one owns a piece.
  const snap = (v: Vector2) =>
    candidates.reduce((best, c) => (c.distanceToSquared(v) < best.distanceToSquared(v) ? c : best));
  const seeds = farthestPoints(impacts.map(snap), [], Math.min(impacts.length, Math.floor(count / 2)));
  return farthestPoints(candidates, seeds, count - seeds.length);
}

/** Greedily adds the point farthest from those already chosen, `add` times. */
function farthestPoints(pool: Vector2[], chosen: Vector2[], add: number): Vector2[] {
  const result = [...chosen];
  if (pool.length === 0 || add <= 0) return result;
  const nearest = pool.map((c) => Math.min(Infinity, ...result.map((s) => c.distanceToSquared(s))));
  for (let n = 0; n < add; n++) {
    // First pick with nothing chosen yet: start from a random point.
    let pick = result.length === 0 ? Math.floor(Math.random() * pool.length) : 0;
    if (result.length > 0) nearest.forEach((d, i) => d > nearest[pick] && (pick = i));
    const seed = pool[pick];
    result.push(seed);
    pool.forEach((c, i) => (nearest[i] = Math.min(nearest[i], c.distanceToSquared(seed))));
  }
  return result;
}

export type Piece = {
  geometry: BufferGeometry;
  /** Centre of the piece in star space; the geometry is centred on it. */
  centre: Vector3;
  /** Distance from the centre to the farthest vertex, in star units. */
  radius: number;
};

/**
 * Splits a mesh into pieces by assigning each triangle to the nearest seed in
 * the XY plane (a 2D Voronoi fracture). Cells run through the star's full
 * depth, so every piece has front and back faces.
 *
 * `toStar` maps the mesh's (quantised) positions into star space. Each piece's
 * geometry is centred on its own centre and carries an `aStarPosition`
 * attribute with where each vertex sat on the intact star.
 */
export function fracture(geometry: BufferGeometry, toStar: Matrix4, seeds: Vector2[]): Piece[] {
  const position = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  const index = geometry.getIndex();
  const normalMatrix = new Matrix3().getNormalMatrix(toStar);
  const triangleCount = (index ? index.count : position.count) / 3;

  const buckets = seeds.map(() => ({ positions: [] as number[], normals: [] as number[] }));
  const p = [new Vector3(), new Vector3(), new Vector3()];
  const n = new Vector3();
  const centroid = new Vector2();

  for (let t = 0; t < triangleCount; t++) {
    const ids = [0, 1, 2].map((k) => (index ? index.getX(t * 3 + k) : t * 3 + k));
    ids.forEach((id, k) => p[k].fromBufferAttribute(position, id).applyMatrix4(toStar));
    centroid.set((p[0].x + p[1].x + p[2].x) / 3, (p[0].y + p[1].y + p[2].y) / 3);

    let nearest = 0;
    let best = Infinity;
    seeds.forEach((seed, s) => {
      const d = seed.distanceToSquared(centroid);
      if (d < best) [best, nearest] = [d, s];
    });

    const bucket = buckets[nearest];
    ids.forEach((id, k) => {
      bucket.positions.push(p[k].x, p[k].y, p[k].z);
      n.fromBufferAttribute(normal, id).applyMatrix3(normalMatrix).normalize();
      bucket.normals.push(n.x, n.y, n.z);
    });
  }

  return buckets
    .filter((b) => b.positions.length > 0)
    .map(({ positions, normals }) => {
      const centre = new Vector3();
      for (let i = 0; i < positions.length; i += 3) centre.x += positions[i];
      for (let i = 1; i < positions.length; i += 3) centre.y += positions[i];
      for (let i = 2; i < positions.length; i += 3) centre.z += positions[i];
      centre.divideScalar(positions.length / 3);

      const local = positions.map((v, i) => v - centre.getComponent(i % 3));
      let radius = 0;
      for (let i = 0; i < local.length; i += 3) radius = Math.max(radius, Math.hypot(local[i], local[i + 1], local[i + 2]));
      const piece = new BufferGeometry();
      piece.setAttribute("position", new Float32BufferAttribute(local, 3));
      piece.setAttribute("normal", new Float32BufferAttribute(normals, 3));
      piece.setAttribute("aStarPosition", new Float32BufferAttribute(positions, 3));
      return { geometry: piece, centre, radius };
    });
}
