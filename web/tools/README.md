# Rebuilding the lighter model

`public/models/room-lite.glb` is made from `public/models/room.glb`. Phones, tablets and
low-core machines load the lite file; everything else keeps loading `room.glb`.

Run this again whenever `room.glb` changes:

    cd web
    npm install --no-save @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer draco3dgltf sharp
    node tools/make-lite.mjs

Then raise the `?v=` number after `room-lite.glb` in `preview.html` so browsers fetch the new file.

The mesh and texture limits are the two tables at the top of `make-lite.mjs`.
