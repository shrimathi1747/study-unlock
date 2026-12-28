import { spawn } from 'child_process';

const isWindows = process.platform === 'win32';
const npmCmd = isWindows ? 'npm.cmd' : 'npm';

function startProcess(name, colorCode, args) {
  const child = spawn(npmCmd, args, {
    stdio: ['ignore', 'pipe', 'pipe'],
    shell: isWindows,
  });

  const prefix = `\x1b[${colorCode}m[${name}]\x1b[0m `;

  const pipeLines = (stream, target) => {
    let buffer = '';
    stream.on('data', (chunk) => {
      buffer += chunk.toString();
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        if (line.length > 0) {
          target.write(`${prefix}${line}\n`);
        }
      }
    });
    stream.on('end', () => {
      if (buffer.length > 0) {
        target.write(`${prefix}${buffer}\n`);
      }
    });
  };

  pipeLines(child.stdout, process.stdout);
  pipeLines(child.stderr, process.stderr);

  return child;
}

const backend = startProcess('BACKEND', '34', ['run', 'dev', '--prefix', 'backend']);
const frontend = startProcess('FRONTEND', '35', ['run', 'dev', '--prefix', 'frontend']);

let shuttingDown = false;
function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;

  for (const child of [backend, frontend]) {
    if (!child || child.killed) continue;
    if (isWindows && child.pid) {
      spawn('taskkill', ['/pid', String(child.pid), '/t', '/f'], { stdio: 'ignore' });
    } else {
      child.kill('SIGINT');
    }
  }
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

backend.on('exit', (code) => {
  if (!shuttingDown && code && code !== 0) {
    console.error(`\x1b[31m[BACKEND] exited with code ${code}\x1b[0m`);
    shutdown();
  }
});

frontend.on('exit', (code) => {
  if (!shuttingDown && code && code !== 0) {
    console.error(`\x1b[31m[FRONTEND] exited with code ${code}\x1b[0m`);
    shutdown();
  }
});
