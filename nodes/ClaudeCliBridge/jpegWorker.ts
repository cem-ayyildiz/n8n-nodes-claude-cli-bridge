// Child process that turns one image (stdin) into a JPEG (stdout) with the
// ImageMagick WebAssembly build that ships in dist/vendor. It is a separate
// process so that decoding a 12 MP photo does not block n8n's event loop, its
// memory is returned right after, and an image from a stranger is parsed away
// from n8n. attachments.ts starts it with an empty environment.
import * as fs from 'fs';
import * as path from 'path';

const vendor = path.join(__dirname, '..', '..', 'vendor');

async function main(from: string, quality: number) {
	// eslint-disable-next-line @typescript-eslint/no-var-requires
	const magick = require(path.join(vendor, 'magick.cjs'));
	const formats: Record<string, string> = {
		heic: magick.MagickFormat.Heic,
		avif: magick.MagickFormat.Avif,
		png: magick.MagickFormat.Png,
		webp: magick.MagickFormat.WebP,
		gif: magick.MagickFormat.Gif,
	};
	if (!formats[from]) throw new Error(`unknown format "${from}"`);
	const chunks: Buffer[] = [];
	for await (const c of process.stdin) chunks.push(c as Buffer);
	await magick.initializeImageMagick(fs.readFileSync(path.join(vendor, 'magick.wasm')));
	// The format is given, not guessed, so no other ImageMagick reader can run.
	// Only the first frame of an animation is used.
	const settings = new magick.MagickReadSettings({ format: formats[from], frameIndex: 0, frameCount: 1 });
	let jpg: Buffer | undefined;
	magick.ImageMagick.read(new Uint8Array(Buffer.concat(chunks)), settings, (img: any) => {
		// For HEIC/AVIF the reader has already turned the pixels and reset the
		// orientation, so this only acts on formats that still carry one.
		img.autoOrient();
		if (img.hasAlpha) {
			// JPEG has no transparency; without this it turns black.
			img.backgroundColor = magick.MagickColors.White;
			img.alpha(magick.AlphaAction.Remove);
		}
		img.quality = quality;
		img.write(magick.MagickFormat.Jpeg, (d: Uint8Array) => {
			jpg = Buffer.from(d);
		});
	});
	if (!jpg) throw new Error('no image in the file');
	process.stdout.write(jpg);
}

main(process.argv[2], Number(process.argv[3]) || 90).catch((e) => {
	process.stderr.write(String((e && e.message) || e));
	process.exitCode = 1;
});
