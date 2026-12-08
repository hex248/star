import { BufferGeometry, Float32BufferAttribute, Matrix3, type Matrix4, Vector2, Vector3 } from "three";

export type Piece = {
  geometry: BufferGeometry;
  /** Centre of the piece in star space; the geometry is centred on it. */
  centre: Vector3;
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
      const piece = new BufferGeometry();
      piece.setAttribute("position", new Float32BufferAttribute(local, 3));
      piece.setAttribute("normal", new Float32BufferAttribute(normals, 3));
      piece.setAttribute("aStarPosition", new Float32BufferAttribute(positions, 3));
      return { geometry: piece, centre };
    });
}
