// Runs after tsc: puts what tsc does not emit next to the compiled node.
// The ImageMagick WebAssembly build (Apache-2.0) is copied from the pinned dev
// dependency, so the published package itself has no dependencies.
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const magick = path.join(root, 'node_modules/@imagemagick/magick-wasm');
const copies = [
	[path.join(root, 'nodes/ClaudeCliBridge/claudeCliBridge.svg'), 'nodes/ClaudeCliBridge/claudeCliBridge.svg'],
	[path.join(root, 'nodes/ClaudeCliBridge/ClaudeCliBridge.node.json'), 'nodes/ClaudeCliBridge/ClaudeCliBridge.node.json'],
	[path.join(magick, 'dist/index.umd.cjs'), 'vendor/magick.cjs'],
	[path.join(magick, 'dist/x86/magick.wasm'), 'vendor/magick.wasm'],
	[path.join(magick, 'LICENSE'), 'vendor/LICENSE'],
	[path.join(magick, 'NOTICE'), 'vendor/NOTICE'],
];
for (const [from, to] of copies) {
	const target = path.join(root, 'dist', to);
	fs.mkdirSync(path.dirname(target), { recursive: true });
	fs.copyFileSync(from, target);
}
