// Writes the smoke test's workflow and credential: node prepare.js <dir>
const fs = require('fs');
const dir = process.argv[2];
const files = '/home/node/.n8n-files';
const nodes = [{ id: 't', name: 'Start', type: 'n8n-nodes-base.manualTrigger', typeVersion: 1, position: [0, 0], parameters: {} }];
const connections = {};
const link = (a, b) => (connections[a] ??= { main: [[]] }).main[0].push({ node: b, type: 'main', index: 0 });
const claude = (name, from, typeVersion, parameters) => {
	nodes.push({
		id: name, name, type: 'n8n-nodes-claude-cli-bridge.claudeCliBridge', typeVersion, position: [400, 0], onError: 'continueRegularOutput',
		parameters: { prompt: '=hi {{ 1+1 }}', model: 'm', ...parameters },
		credentials: { claudeCliBridgeApi: { id: 'fakecli', name: 'fakecli' } },
	});
	link(from, name);
};
claude('v1', 'Start', 1, { attachPdf: false, timeout: 20000 });
claude('text', 'Start', 2, { responseFormat: 'json' });
for (const [name, file] of [['jpg', 'sample-receipt.jpg'], ['pdf', 'sample-invoice.pdf'], ['heic', 'receipt.heic'], ['avif', 'receipt.avif']]) {
	nodes.push({ id: 'r' + name, name: 'read ' + name, type: 'n8n-nodes-base.readWriteFile', typeVersion: 1, position: [200, 0], parameters: { operation: 'read', fileSelector: `${files}/${file}`, options: {} } });
	link('Start', 'read ' + name);
	claude(name, 'read ' + name, 2, { attachmentMode: 'selected', binaryFields: 'data', responseFormat: 'json' });
}
// The JPEG in the output: from the Claude call, and from the operation that
// does not call Claude and has no credential.
claude('outputJpeg', 'read heic', 2, { operation: 'ask', attachmentMode: 'selected', binaryFields: 'data', responseFormat: 'json', options: { outputJpeg: true } });
claude('convert', 'read heic', 2, { operation: 'convertToJpeg', convertFields: 'data' });
delete nodes[nodes.length - 1].credentials;
claude('convertPdf', 'read pdf', 2, { operation: 'convertToJpeg', convertFields: 'data' });
delete nodes[nodes.length - 1].credentials;
fs.writeFileSync(`${dir}/workflow.json`, JSON.stringify([{ id: 'smoketest0000001', name: 'smoke', active: false, nodes, connections, settings: { executionOrder: 'v1' } }]));
fs.writeFileSync(`${dir}/credential.json`, JSON.stringify([{ id: 'fakecli', name: 'fakecli', type: 'claudeCliBridgeApi', data: { cliPath: `${files}/fake-claude`, homeDir: '', configDir: '', oauthToken: '' } }]));
