import { app } from 'electron';
import { existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';

/** Dev builds (launched with --dev) get their own folder, so they never clobber a release install's data. */
export const DEV = process.argv.includes('--dev');

export const portable=process.argv.includes('--portable')||existsSync(join(dirname(app.getPath('exe')),'Seyn.portable'));
const portableRoot=join(dirname(app.getPath('exe')),'Seyn-Data');
if(portable){
  const profile=join(portableRoot,'profile');
  mkdirSync(profile,{recursive:true});
  app.setPath('userData',profile);
  app.setPath('sessionData',profile);
}

/** The app's own folder in the user's Music directory. */
export function appRoot(): string {
  if(portable)return portableRoot;
  return join(app.getPath('music'), DEV ? 'Seyn-Dev' : 'Seyn');
}

/** The subfolders created inside it on first run. */
export const APP_SUBFOLDERS = ['cache', 'config', 'thumbnails', 'songs', 'lyrics'] as const;

/** Creates the app folder and its subfolders. Returns the root path. */
export function ensureAppFolders(): string {
  const root = appRoot();
  mkdirSync(root, { recursive: true });
  for (const name of APP_SUBFOLDERS) mkdirSync(join(root, name), { recursive: true });
  return root;
}