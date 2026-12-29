// Builds the two web models from tools/source/room.glb (the source; kept outside public so it is not uploaded with the site):
//   room-hi.glb    desktops: same texture sizes, better compression
//   room-lite.glb  phones and weaker machines: smaller textures, simpler meshes
// Usage (from the web folder):  node tools/make-lite.mjs
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { simplifyPrimitive, weldPrimitive, textureCompress, prune, dedup, draco } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import draco3d from 'draco3dgltf';
import sharp from 'sharp';

const SRC = process.argv[2] || 'tools/source/room.glb';
const DIR = process.argv[3] || 'public/models';

// Objects left out of both models
const REMOVE = /^Prop_FilmCanister_/;

// simplify: [node name pattern, fraction of triangles to keep]. size: [texture name pattern, longest side in px]
const BUILDS = [
  {
    out: 'room-hi.glb',
    quality: 92,
    simplify: [],
    size: [[/.*/, 4096]],
    soft: /^telescope_|^book_/, // textures that can be packed tighter without a visible change
  },
  {
    out: 'room-lite.glb',
    quality: 82,
    simplify: [
      [/^Tele_(Stand|Tube)$/, 0.45],
      [/^Camera_01$/, 0.5],
      [/^Camera_01_strap$/, 0.5],
      [/^Object_10$/, 0.6],
      [/potted_plant_0$/, 0.6],
      [/^base stem_red_0$/, 0.5],
    ],
    size: [
      [/painted_plaster|walnut/i, 1024],
      [/Camera_01_body|Monstera_Leafs1/i, 1024],
      [/^telescope_|^book_[A-Z]/, 1024],
      [/.*/, 512],
    ],
  },
];

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'draco3d.decoder': await draco3d.createDecoderModule(),
  'draco3d.encoder': await draco3d.createEncoderModule(),
});
await MeshoptSimplifier.ready;
for (const build of BUILDS) {
  const doc = await io.read(SRC);
  const root = doc.getRoot();
  const count = () => root.listMeshes().reduce((n, m) => n + m.listPrimitives().reduce((k, p) => k + (p.getIndices() ? p.getIndices().getCount() : p.getAttribute('POSITION').getCount()) / 3, 0), 0);
  const before = count();

  for (const node of root.listNodes()) if (REMOVE.test(node.getName())) node.dispose();

  const done = new Set();
  for (const node of root.listNodes()) {
    const mesh = node.getMesh();
    if (!mesh || done.has(mesh)) continue;
    const rule = build.simplify.find(([re]) => re.test(node.getName()));
    if (!rule) continue;
    done.add(mesh);
    for (const prim of mesh.listPrimitives()) {
      weldPrimitive(prim, {});
      simplifyPrimitive(prim, { simplifier: MeshoptSimplifier, ratio: rule[1], error: 0.002, lockBorder: false });
    }
  }

  for (const tex of root.listTextures()) {
    const name = tex.getName() || tex.getURI() || '';
    const max = build.size.find(([re]) => re.test(name))[1];
    const size = tex.getSize();
    if (!size) continue;
    const target = Math.min(max, Math.max(size[0], size[1]));
    await textureCompress({ encoder: sharp, targetFormat: 'webp', quality: build.soft && build.soft.test(name) ? 82 : build.quality, resize: [target, target], pattern: new RegExp('^' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$') })(doc);
  }

  await doc.transform(dedup(), prune(), draco({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12 }));
  await io.write(`${DIR}/${build.out}`, doc);
  console.log(`${build.out}: triangles ${before} -> ${count()}`);
}
