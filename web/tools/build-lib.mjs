// Bundles only the parts of three.js and GSAP that the site uses into public/vendor/studio-lib.js.
// Needed only when upgrading a library or using a new THREE feature (add its name to studio-lib.entry.mjs).
// From the web folder:
//   npm install --no-save three@0.169.0 gsap@3.12.5 esbuild
//   node tools/build-lib.mjs
// Then raise the ?v= number after studio-lib.js in preview.html (it appears twice).
import { build } from 'esbuild';
await build({
  entryPoints: ['tools/studio-lib.entry.mjs'],
  outfile: 'public/vendor/studio-lib.js',
  bundle: true,
  minify: true,
  format: 'esm',
  target: 'es2022',
  legalComments: 'eof',
});
