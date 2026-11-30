import test from 'node:test';
import assert from 'node:assert/strict';
import { validateSnapshot } from './capture-contract.js';
import { fitCaptureCamera } from './capture-camera.js';
import { Box3, PerspectiveCamera, Vector3 } from 'three';
const target = { fabricId: 'fabric-1', campusId: '11' };
const leaf = (id) => ({ record: { sID: 'RMTObject', twObjectIx: id, nChildren: 0 }, children: [] });
const snapshot = () => ({ target, scopeId: 'capture', resourceRoot: 'https://assets.example/', root: leaf(11) });
test('closed non-map snapshot preserves every descendant regardless of UI state', () => {
 const s = snapshot(); s.root.children=[leaf(12)]; s.root.record.nChildren=1;
 assert.equal(validateSnapshot(target,s).nodeCount,2);
});
test('rejects missing descendant, duplicate node and target mismatch', () => {
 const s=snapshot(); s.root.record.nChildren=1;
 assert.throws(()=>validateSnapshot(target,s), /incomplete/);
 s.root.children=[leaf(11)]; assert.throws(()=>validateSnapshot(target,s), /duplicate/);
 assert.throws(()=>validateSnapshot({...target,campusId:'12'},snapshot()), /target/);
});
test('node limit and malformed child counts cannot certify closure', () => {
 const s=snapshot(); s.root.record.nChildren=undefined;
 assert.throws(()=>validateSnapshot(target,s), /incomplete/);
 assert.throws(()=>validateSnapshot(target,snapshot(),0), /limit/);
});
test('camera keeps every bounding corner inside the frame, including distant outliers', () => {
  for (const size of [[5000, 2, 300], [1, 900, 20], [75, 35, 100000], [5, 0, 5]]) {
    for (const aspect of [16/9, 0.25]) {
      const min = new Vector3(300, -20, -4500);
      const max = min.clone().add(new Vector3(...size));
      const camera = new PerspectiveCamera(60);
      fitCaptureCamera(camera, new Box3(min, max), aspect);
      let extent = 0;
      for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) {
        const p = new Vector3(x, y, z).project(camera);
        extent = Math.max(extent, Math.abs(p.x), Math.abs(p.y));
        assert.ok(p.z > -1 && p.z < 1);
      }
      assert.ok(Math.abs(extent - 0.92) < 1e-6);
    }
  }
});

test('counts resources on descendants even when UI marks them hidden or collapsed', () => {
  const s=snapshot(); const child=leaf(12);
  child.record.pResource={sReference:'hidden.glb'}; child.record.isExpanded=false; child.record.isHiddenInResource=true;
  s.root.record.nChildren=1; s.root.children=[child];
  assert.equal(validateSnapshot(target,s).resourceCount,1);
});
