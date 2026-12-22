#!/bin/sh
# Installs the packed node into an official n8n image and runs one workflow
# through it: test/n8n/smoke.sh 3.6.8   (build first: npm run build)
set -eu
tag=$1
cd "$(dirname "$0")/../.."
work=$(mktemp -d)
trap 'rm -rf "$work" 2>/dev/null || true' EXIT
mkdir -p "$work/home/nodes" "$work/files"
cp examples/sample-receipt.jpg examples/sample-invoice.pdf test/n8n/files/receipt.* test/n8n/fake-claude test/n8n/check.js test/n8n/convert.js "$work/files/"
cp -r test/n8n/files/orientation "$work/files/"
chmod +x "$work/files/fake-claude"
node test/n8n/prepare.js "$work/files"
tgz=$(npm pack --silent --pack-destination "$work" | tail -1)
echo '{"name":"installed-nodes","private":true}' > "$work/home/nodes/package.json"
npm install --prefix "$work/home/nodes" --silent --no-audit --no-fund --ignore-scripts --install-links "$work/$tgz"
chmod -R a+rwX "$work"
docker run --rm --network none -e N8N_UNVERIFIED_PACKAGES_ENABLED=true -e N8N_DIAGNOSTICS_ENABLED=false \
	-v "$work/home:/home/node/.n8n" -v "$work/files:/home/node/.n8n-files:ro" --entrypoint sh "n8nio/n8n:$tag" -c '
	cd /home/node/.n8n-files
	echo "n8n $(n8n --version), gm: $(command -v gm || echo none)"
	node convert.js /home/node/.n8n/nodes/node_modules/n8n-nodes-claude-cli-bridge orientation || exit 1
	# A first start creates the database and, on 3.x, the encryption key.
	n8n start > /tmp/start.log 2>&1 & pid=$!
	i=0; until wget -qO- http://127.0.0.1:5678/healthz/readiness >/dev/null 2>&1; do
		i=$((i+1)); [ $i -lt 90 ] || { tail -40 /tmp/start.log; exit 1; }; sleep 1
	done
	kill $pid; wait $pid || true
	n8n import:credentials --input=credential.json >/tmp/import.log 2>&1 || { cat /tmp/import.log; exit 1; }
	n8n import:workflow --input=workflow.json >/tmp/import.log 2>&1 || { cat /tmp/import.log; exit 1; }
	n8n execute --id=smoketest0000001 --rawOutput > /tmp/run.txt 2>&1 || true
	node check.js /tmp/run.txt; code=$?
	chmod -R a+rwX /home/node/.n8n 2>/dev/null || true
	exit $code'
