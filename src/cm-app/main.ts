import { enableProdMode, provideZoneChangeDetection } from '@angular/core';
import { platformBrowserDynamic } from '@angular/platform-browser-dynamic';
import { defineCustomElements } from '@symplr-ux/alloy-components/dist/loader';
// Configure moment.js to use only en-us locale (reduces bundle size by ~500KB)
import moment from 'moment';

import { AppModule } from './app/app.module';
import { environment } from './environments/environment';

moment.locale('en');

if (environment.production) {
  enableProdMode();
}

defineCustomElements();

platformBrowserDynamic()
  .bootstrapModule(AppModule, { applicationProviders: [provideZoneChangeDetection()] })
  .then((ref) => {
    // Ensure Angular destroys itself on hot reloads
    // eslint-disable-next-line @typescript-eslint/dot-notation
    if (window['ngRef']) {
      // eslint-disable-next-line @typescript-eslint/dot-notation
      window['ngRef'].destroy();
    }
    // eslint-disable-next-line @typescript-eslint/dot-notation
    window['ngRef'] = ref;

    // Otherise, log the boot error
  })
  .catch((err) => console.error(err));
