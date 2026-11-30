import { Vector3 } from 'three';

// A perspective frustum is convex. If its six planes contain all eight corners
// of the scene's world-space bounding box, they contain the entire box.
export function fitCaptureCamera(camera, bounds, aspect) {
  if (bounds.isEmpty()) throw new Error('capture_no_geometry');
  const center = bounds.getCenter(new Vector3());
  const direction = new Vector3(1, 0.65, 1).normalize();
  const right = new Vector3().crossVectors(camera.up, direction).normalize();
  const up = new Vector3().crossVectors(direction, right);
  const tanY = Math.tan(camera.fov * Math.PI / 360);
  const corners = [];
  const fill = 0.92;
  let distance = 0;
  let minDepth = Infinity;
  let maxDepth = -Infinity;
  for (const x of [bounds.min.x, bounds.max.x]) {
    for (const y of [bounds.min.y, bounds.max.y]) {
      for (const z of [bounds.min.z, bounds.max.z]) {
        const corner = new Vector3(x, y, z);
        corners.push(corner);
        const offset = corner.clone().sub(center);
        const depth = offset.dot(direction);
        minDepth = Math.min(minDepth, depth);
        maxDepth = Math.max(maxDepth, depth);
        distance = Math.max(distance, depth + Math.max(
          Math.abs(offset.dot(right)) / (fill * tanY * aspect),
          Math.abs(offset.dot(up)) / (fill * tanY),
        ));
      }
    }
  }
  const depthMargin = Math.max((maxDepth - minDepth) * 0.01, 0.001);
  distance = Math.max(distance, maxDepth + 2 * depthMargin);
  camera.aspect = aspect;
  camera.position.copy(center).addScaledVector(direction, distance);
  camera.near = (distance - maxDepth) / 2;
  camera.far = distance - minDepth + depthMargin;
  camera.lookAt(center);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  for (const corner of corners) {
    const { x, y, z } = corner.project(camera);
    if (!(Math.abs(x) <= fill + 1e-6 && Math.abs(y) <= fill + 1e-6 && z > -1 && z < 1)) {
      throw new Error('capture_incomplete_frame');
    }
  }
  return distance;
}
