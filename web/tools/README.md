# Site tools

The site itself has no build step. These scripts are only needed when the 3D room or a library changes.

## The 3D models: make-lite.mjs

`tools/source/room.glb` is the source. It is not part of the live site. The script makes two versions from it in `public/models`:

- `room-hi.glb` for desktops
- `room-lite.glb` for phones, tablets and weaker machines

Run it again whenever `room.glb` changes:

    cd web
    npm install --no-save @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer draco3dgltf sharp
    node tools/make-lite.mjs

Then raise the `?v=` numbers after both models near the top of `preview.html`, so browsers fetch the new files.

## The code library: build-lib.mjs

See the notes at the top of that file.

## Photos

Each wall photo has four sizes in `public/photos`: `wall` (original), `wall-2560` (desktop pop-up, WebP),
`wall-1280` (phone pop-up) and `wall-thumbs` (on the wall). A new photo needs all four, with the same file name.
Browsers keep photos and videos for up to a week, so give a replaced photo a new name.

## Albums (the books)

Each photo in an album has three sizes in `public/photos/albums/<album>`: longest side 640, 1280 and 2048 px, WebP.
`src/data/gallery.json` points to them without the size, with the photo's shape next to it:

    { "src": "./public/photos/albums/goa/goa-01", "w": 2048, "h": 1152 }

Upright photos get tall tiles by themselves. Raise `gallery.json?v=` near the top of `preview.html` after a change.
The words and years on the book spines are part of the book textures inside `tools/source/room.glb`.
