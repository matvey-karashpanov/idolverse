import os from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Keep Storybook's telemetry settings inside the workspace instead of writing to a user profile.
const localSettingsHome = resolve(dirname(fileURLToPath(import.meta.url)), '.home');
os.homedir = () => localSettingsHome;
await import('../node_modules/storybook/bin/index.cjs');
