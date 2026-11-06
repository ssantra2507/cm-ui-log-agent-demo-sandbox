import { saveAs } from 'file-saver';

/**
 * Mutable wrapper around file-saver's `saveAs`, so specs can `spyOn(fileSaver, 'saveAs')`.
 *
 * The unit tests are built with esbuild (Karma `builderMode: "application"`, since Angular 22), where a module
 * namespace like `import * as fileSaver from 'file-saver'` is frozen. Spying on it fails with "saveAs is not
 * declared writable". Under webpack it was mutable, and named `saveAs` imports were looked up live, so the
 * spies used to work. Code that needs to be spied on calls `fileSaver.saveAs(...)` on this object instead.
 */
export const fileSaver = {
  saveAs: (...args: Parameters<typeof saveAs>): ReturnType<typeof saveAs> => saveAs(...args),
};
