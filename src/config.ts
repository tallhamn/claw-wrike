import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';

export interface Config {
  token: string;
  host: string;
}

const CONFIG_DIR = join(homedir(), '.claw-wrike');
const CONFIG_FILE = join(CONFIG_DIR, 'config.json');

export function getConfigDir(): string {
  return CONFIG_DIR;
}

export function getCacheDir(): string {
  return join(CONFIG_DIR, 'cache');
}

export function loadConfig(): Config | null {
  if (!existsSync(CONFIG_FILE)) return null;
  try {
    return JSON.parse(readFileSync(CONFIG_FILE, 'utf-8'));
  } catch {
    return null;
  }
}

export function saveConfig(config: Config): void {
  if (!existsSync(CONFIG_DIR)) {
    mkdirSync(CONFIG_DIR, { recursive: true });
  }
  writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2) + '\n', 'utf-8');
}

export function resolveConfig(): Config {
  const token = process.env.WRIKE_TOKEN ?? loadConfig()?.token;
  const host = process.env.WRIKE_HOST ?? loadConfig()?.host ?? 'www.wrike.com';

  if (!token) {
    throw new Error(
      'No Wrike token configured. Run: claw-wrike config set --token <token>'
    );
  }

  return { token, host };
}
