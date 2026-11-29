// Renders real `docker` command output from the running production stack as
// terminal-style screenshots for the README.
//
//   cd app
//   GATEWAY_HOST_PORT=8080 PUBLIC_URL=http://localhost:8080 SEED_DEMO_DATA=true \
//     docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build --wait
//   cd ../scripts/screenshots && npm install && npm run capture:docker
//
// Nothing is mocked: every image shows the exact command and its stdout.
import { spawnSync } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const APP_DIR = path.resolve(HERE, '../../app');
const OUT_DIR = path.resolve(HERE, '../../docs/screenshots');
const GATEWAY = process.env.GATEWAY_URL ?? 'http://localhost:8080';

// Lets every command below be a plain `docker compose …` against the prod stack
const env = {
  ...process.env,
  COMPOSE_FILE: ['docker-compose.yml', 'docker-compose.prod.yml'].join(path.delimiter),
};

const run = (cmd, args) => {
  const r = spawnSync(cmd, args, { cwd: APP_DIR, env, encoding: 'utf8' });
  return (r.stdout + r.stderr).replace(/\s+$/, '');
};

// `shown` is exactly what was executed, formatted as a shell command
const step = (shown, cmd, args) => ({ shown, output: run(cmd, args) });

const shots = [
  {
    file: 'docker-compose-ps.png',
    title: 'All five services healthy (production overlay)',
    steps: [
      step(
        "docker compose ps -a --format 'table {{.Service}}\\t{{.Image}}\\t{{.Status}}\\t{{.Ports}}'",
        'docker',
        ['compose', 'ps', '-a', '--format', 'table {{.Service}}\t{{.Image}}\t{{.Status}}\t{{.Ports}}'],
      ),
    ],
  },
  {
    file: 'docker-images.png',
    title: 'Images built from one Dockerfile per service',
    steps: [
      step(
        "docker images --filter 'reference=*/neostore-*' --format 'table {{.Repository}}\\t{{.Tag}}\\t{{.Size}}'",
        'docker',
        ['images', '--filter', 'reference=*/neostore-*', '--format', 'table {{.Repository}}\t{{.Tag}}\t{{.Size}}'],
      ),
    ],
  },
  {
    file: 'docker-networks.png',
    title: 'Network segmentation: the database is only on the backend network',
    steps: [
      step(
        "docker network inspect neostore_frontend --format '{{.Name}}: {{range .Containers}}{{.Name}}  {{end}}'",
        'docker',
        ['network', 'inspect', 'neostore_frontend', '--format', '{{.Name}}: {{range .Containers}}{{.Name}}  {{end}}'],
      ),
      step(
        "docker network inspect neostore_backend --format '{{.Name}}: {{range .Containers}}{{.Name}}  {{end}}'",
        'docker',
        ['network', 'inspect', 'neostore_backend', '--format', '{{.Name}}: {{range .Containers}}{{.Name}}  {{end}}'],
      ),
      step("docker compose exec client sh -c 'nc -z -w 2 database 3306 || echo BLOCKED'", 'docker', [
        'compose', 'exec', '-T', 'client', 'sh', '-c', 'nc -z -w 2 database 3306 || echo BLOCKED',
      ]),
      step("docker compose exec server sh -c 'nc -z -w 2 database 3306 && echo REACHABLE'", 'docker', [
        'compose', 'exec', '-T', 'server', 'sh', '-c', 'nc -z -w 2 database 3306 && echo REACHABLE',
      ]),
    ],
  },
  {
    file: 'docker-volume.png',
    title: 'Persistent storage: named volume for MySQL data',
    steps: [
      step(
        "docker volume inspect neostore_mysql_data --format 'name={{.Name}}  driver={{.Driver}}  mountpoint={{.Mountpoint}}'",
        'docker',
        ['volume', 'inspect', 'neostore_mysql_data', '--format', 'name={{.Name}}  driver={{.Driver}}  mountpoint={{.Mountpoint}}'],
      ),
      step(
        "docker inspect neostore-database-1 --format '{{range .Mounts}}{{.Type}} {{.Name}} -> {{.Destination}}{{end}}'",
        'docker',
        ['inspect', 'neostore-database-1', '--format', '{{range .Mounts}}{{.Type}} {{.Name}} -> {{.Destination}}{{end}}'],
      ),
      step('docker compose exec database du -sh /var/lib/mysql/neostore', 'docker', [
        'compose', 'exec', '-T', 'database', 'du', '-sh', '/var/lib/mysql/neostore',
      ]),
    ],
  },
  {
    file: 'docker-health.png',
    title: 'Healthchecks and health-gated startup',
    steps: [
      step(
        "docker inspect --format '{{.Name}}  health={{.State.Health.Status}}  failing-streak={{.State.Health.FailingStreak}}' neostore-database-1 neostore-server-1 neostore-client-1 neostore-gateway-1",
        'docker',
        [
          'inspect', '--format',
          '{{.Name}}  health={{.State.Health.Status}}  failing-streak={{.State.Health.FailingStreak}}',
          'neostore-database-1', 'neostore-server-1', 'neostore-client-1', 'neostore-gateway-1',
        ],
      ),
      step("docker inspect neostore-migrate-1 --format 'migrate: status={{.State.Status}}  exit-code={{.State.ExitCode}}'", 'docker', [
        'inspect', 'neostore-migrate-1', '--format', 'migrate: status={{.State.Status}}  exit-code={{.State.ExitCode}}',
      ]),
      step(`curl -s ${GATEWAY}/health`, 'curl', ['-s', `${GATEWAY}/health`]),
    ],
  },
  {
    file: 'docker-security.png',
    title: 'Containers run as non-root; API uses a least-privilege DB account',
    steps: [
      ...['server', 'client', 'gateway'].map((svc) =>
        step(`docker compose exec ${svc} whoami`, 'docker', ['compose', 'exec', '-T', svc, 'whoami']),
      ),
      step(
        'docker compose exec database sh -c \'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot -e "SHOW GRANTS FOR neostore"\'',
        'docker',
        ['compose', 'exec', '-T', 'database', 'sh', '-c', 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot -e "SHOW GRANTS FOR neostore"'],
      ),
    ],
  },
  {
    file: 'docker-stats.png',
    title: 'Resource usage per container',
    steps: [
      step(
        "docker stats --no-stream --format 'table {{.Name}}\\t{{.CPUPerc}}\\t{{.MemUsage}}\\t{{.NetIO}}'",
        'docker',
        ['stats', '--no-stream', '--format', 'table {{.Name}}\t{{.CPUPerc}}\t{{.MemUsage}}\t{{.NetIO}}'],
      ),
    ],
  },
  {
    file: 'smoke-test.png',
    title: 'End-to-end smoke tests through the Nginx gateway',
    steps: [
      step(`WEB_URL=${GATEWAY} API_URL=${GATEWAY} sh ../scripts/smoke-test.sh`, 'sh', [
        '-c', `WEB_URL=${GATEWAY} API_URL=${GATEWAY} sh ../scripts/smoke-test.sh`,
      ]),
    ],
  },
];

const escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const colorize = (s) =>
  escape(s)
    .replace(/\b(healthy|PASS|BLOCKED|REACHABLE|All smoke tests passed|exit-code=0)\b/g, '<span class="ok">$1</span>')
    .replace(/\b(FAIL|unhealthy)\b/g, '<span class="bad">$1</span>');

const html = ({ title, steps }) => `<!doctype html><html><head><meta charset="utf-8"><style>
  body { margin:0; padding:24px; background:#e9e9e4; font-family:'Cascadia Code',Consolas,'SF Mono',monospace; }
  .term { display:inline-block; min-width:900px; max-width:1500px; background:#0d1117; color:#d1d7e0;
          border:3px solid #111; box-shadow:8px 8px 0 #111; }
  .bar { background:#ffd93d; color:#111; padding:8px 14px; font-weight:700; font-size:14px; border-bottom:3px solid #111;
         display:flex; gap:8px; align-items:center; }
  .dot { width:12px; height:12px; border:2px solid #111; border-radius:50%; background:#fff; }
  pre { margin:0; padding:16px 18px; font-size:13.5px; line-height:1.5; white-space:pre-wrap; word-break:break-all; }
  .p { color:#7ee787; } .cmd { color:#ffffff; font-weight:600; } .ok { color:#7ee787; } .bad { color:#ff7b72; }
  .gap { display:block; height:10px; }
</style></head><body><div class="term">
  <div class="bar"><span class="dot"></span><span class="dot"></span><span class="dot"></span>&nbsp;${escape(title)}</div>
  <pre>${steps
    .map((s) => `<span class="p">neostore/app $</span> <span class="cmd">${escape(s.shown)}</span>\n${colorize(s.output)}`)
    .join('\n<span class="gap"></span>')}</pre>
</div></body></html>`;

await mkdir(OUT_DIR, { recursive: true });
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL ?? 'msedge' });
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
  for (const shot of shots) {
    await page.setContent(html(shot));
    await page.locator('.term').screenshot({ path: path.join(OUT_DIR, shot.file) });
    console.log(`  ✓ ${shot.file}`);
  }
} finally {
  await browser.close();
}
