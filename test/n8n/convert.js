// Checks that converted photos come out the right way up, with both converters:
// node convert.js <package dir> <fixtures dir>
// Every fixture shows the same picture: 160x240, red top left, blue bottom
// right, white (or transparent) elsewhere. o3/o6/o8 are stored turned, with both
// the HEIF rotation and the EXIF orientation set, as phones write them.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const [pkg, dir] = process.argv.slice(2).map((p) => path.resolve(p));
const { convertBuiltin, convertWithGm } = require(pkg + '/dist/nodes/ClaudeCliBridge/attachments.js');
const magick = require(pkg + '/dist/vendor/magick.cjs');
let hasGm = true;
try {
	execFileSync('gm', ['version'], { stdio: 'ignore' });
} catch {
	hasGm = false;
}

function look(jpg) {
	let out;
	magick.ImageMagick.read(new Uint8Array(jpg), (img) => {
		const at = (x, y) => img.getPixels((p) => Array.from(p.getPixel(x, y)).slice(0, 3));
		const name = ([r, g, b]) => (r > 200 && g > 200 && b > 200 ? 'white' : r > 180 && g < 80 && b < 80 ? 'red' : b > 180 && r < 80 && g < 80 ? 'blue' : `${r},${g},${b}`);
		out = [`${img.width}x${img.height}`, name(at(40, 60)), name(at(120, 60)), name(at(40, 180)), name(at(120, 180)), `orientation ${img.orientation > 1 ? img.orientation : 'ok'}`].join(' ');
	});
	return out;
}

(async () => {
	await magick.initializeImageMagick(fs.readFileSync(pkg + '/dist/vendor/magick.wasm'));
	const want = '160x240 red white white blue orientation ok';
	let bad = 0;
	for (const f of fs.readdirSync(dir)) {
		const buf = fs.readFileSync(path.join(dir, f));
		const from = path.extname(f).slice(1);
		for (const [name, run] of [['built-in', () => convertBuiltin(buf, from, 60000)], ...(hasGm ? [['gm', () => convertWithGm(buf, from, 'gm', 60000)]] : [])]) {
			let got;
			try {
				got = look(await run());
			} catch (e) {
				got = e.message;
			}
			if (got !== want) bad++;
			console.log(got === want ? 'ok  ' : 'FAIL', f, name, got === want ? '' : got);
		}
	}
	process.exit(bad ? 1 : 0);
})();
