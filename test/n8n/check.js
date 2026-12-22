// Reads the raw output of `n8n execute` and compares every node's answer.
const out = require('fs').readFileSync(process.argv[2], 'utf8');
let run;
for (let i = out.indexOf('{'); i >= 0 && !run; i = out.indexOf('{', i + 1)) {
	try {
		run = JSON.parse(out.slice(i, out.lastIndexOf('}') + 1));
	} catch {}
}
if (!run) {
	console.error('No run data:\n' + out.slice(-3000));
	process.exit(1);
}
const jpeg = 'image:image/jpeg:ffd8ff';
const want = { v1: 'argv:--model m -p hi 2', text: 'text:hi 2', jpg: jpeg + ',text:hi 2', pdf: 'document:application/pdf:255044,text:hi 2', heic: jpeg + ',text:hi 2', avif: jpeg + ',text:hi 2' };
let bad = 0;
for (const [name, expected] of Object.entries(want)) {
	const r = run.data.resultData.runData[name]?.[0];
	const j = r?.data?.main?.[0]?.[0]?.json;
	const got = name === 'v1' ? j?.output : j?.data?.got?.join(',');
	const ok = j?.success === true && got === expected;
	if (!ok) bad++;
	console.log(ok ? 'ok  ' : 'FAIL', name, ok ? '' : JSON.stringify(j ?? r?.error ?? run.data.resultData.error));
}
process.exit(bad ? 1 : 0);
