import { spawnSync } from 'node:child_process';
import { constants } from 'node:os';

function databaseTarget(connectionString) {
  const url = new URL(connectionString);
  const localHosts = ['localhost', '127.0.0.1', '[::1]'];
  const host = localHosts.includes(url.hostname) ? 'localhost' : url.hostname;
  return [host, url.port || '5432', decodeURIComponent(url.pathname)].join(':');
}

function main() {
  const { DATABASE_URL, DEMO_DATABASE_URL, DEMO_PASSWORD } = process.env;
  if (!DEMO_DATABASE_URL || !DEMO_PASSWORD) {
    throw new Error(
      'Renseigne DEMO_DATABASE_URL et DEMO_PASSWORD dans le fichier .env.',
    );
  }
  if (
    DATABASE_URL &&
    databaseTarget(DATABASE_URL) === databaseTarget(DEMO_DATABASE_URL)
  ) {
    throw new Error(
      'DEMO_DATABASE_URL doit désigner une base distincte de DATABASE_URL.',
    );
  }

  const env = { ...process.env, DATABASE_URL: DEMO_DATABASE_URL };
  const commands = [
    ['prisma:db:push'],
    ['prisma:db:seed:demo'],
    ['dev', ...process.argv.slice(2)],
  ];

  for (const args of commands) {
    // On Windows pnpm is a .cmd file, which only cmd.exe can run.
    const [command, commandArgs] =
      process.platform === 'win32'
        ? ['cmd.exe', ['/d', '/c', 'pnpm', ...args]]
        : ['pnpm', args];
    const { error, status, signal } = spawnSync(command, commandArgs, {
      env,
      stdio: 'inherit',
    });
    if (error) throw error;
    if (signal) return 128 + constants.signals[signal];
    if (status !== 0) return status;
  }

  return 0;
}

try {
  process.exitCode = main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
