// Builds public/models/room-lite.glb from public/models/room.glb for phones and weaker machines.
// Usage (from the web folder):  node tools/make-lite.mjs
// What it does: simplifies the heaviest meshes, caps texture sizes, re-encodes textures as WebP, keeps Draco.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { simplifyPrimitive, weldPrimitive, textureCompress, prune, dedup, draco } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import draco3d from 'draco3dgltf';
import sharp from 'sharp';

const SRC = process.argv[2] || 'public/models/room.glb';
const OUT = process.argv[3] || 'public/models/room-lite.glb';

// node name pattern -> fraction of triangles to keep
const SIMPLIFY = [
  [/^Book_.*_Cover$/, 0.08],
  [/^Camera_01$/, 0.5],
  [/^Camera_01_strap$/, 0.5],
  [/^Object_10$/, 0.6],
  [/potted_plant_0$/, 0.6],
  [/^base stem_red_0$/, 0.5],
];
// texture name pattern -> longest side in px (first match wins)
const TEX_SIZE = [
  [/painted_plaster|walnut/i, 1024],
  [/Camera_01_body|Monstera_Leafs1/i, 1024],
  [/.*/, 512],
];

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'draco3d.decoder': await draco3d.createDecoderModule(),
  'draco3d.encoder': await draco3d.createEncoderModule(),
});
await MeshoptSimplifier.ready;
const doc = await io.read(SRC);
const root = doc.getRoot();
const count = () => root.listMeshes().reduce((n, m) => n + m.listPrimitives().reduce((k, p) => k + (p.getIndices() ? p.getIndices().getCount() : p.getAttribute('POSITION').getCount()) / 3, 0), 0);
const before = count();

const done = new Set();
for (const node of root.listNodes()) {
  const mesh = node.getMesh();
  if (!mesh || done.has(mesh)) continue;
  const rule = SIMPLIFY.find(([re]) => re.test(node.getName()));
  if (!rule) continue;
  done.add(mesh);
  for (const prim of mesh.listPrimitives()) {
    weldPrimitive(prim, {});
    simplifyPrimitive(prim, { simplifier: MeshoptSimplifier, ratio: rule[1], error: 0.002, lockBorder: false });
  }
}

for (const tex of root.listTextures()) {
  const name = tex.getName() || tex.getURI() || '';
  const max = TEX_SIZE.find(([re]) => re.test(name))[1];
  const size = tex.getSize();
  if (!size) continue;
  const target = Math.min(max, Math.max(size[0], size[1]));
  await textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 82, resize: [target, target], pattern: new RegExp('^' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$') })(doc);
}

await doc.transform(dedup(), prune(), draco({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12 }));
await io.write(OUT, doc);
console.log(`triangles ${before} -> ${count()}`);
for (const tex of root.listTextures()) console.log(' ', (tex.getName() || '').padEnd(58), tex.getSize().join('x'), tex.getMimeType(), Math.round(tex.getImage().byteLength / 1024) + ' KB');
