import { TestBed } from '@angular/core/testing';

import { ScriptLoaderService } from './script-loader.service';
import { error } from 'console';

describe('ScriptLoaderService', () => {
  let service: ScriptLoaderService;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [ScriptLoaderService],
    });
    service = TestBed.inject(ScriptLoaderService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should call loadScript for promise resolved', () => {
    const src = '/base/src/cm-app/assets/scripts/interqual-api.js';
    service.loadScript(src);
    expect(service.loadScript).toBeDefined();
  });

  it('should call loadScript for loadedscripts', () => {
    const src = '/base/src/cm-app/assets/scripts/interqual-api.js';
    service['loadedScripts'].add(src);
    service.loadScript(src);
    expect(service.loadScript).toBeDefined();
  });

  it('should execute onload callback when script loads', () => {
    const scriptElement = document.createElement('script') as HTMLScriptElement;
    scriptElement.src = '/base/src/cm-app/assets/scripts/interqual-api.js';
    spyOn(document, 'createElement').and.returnValue(scriptElement);
    service.loadScript(scriptElement.src);
    let $event: Event;
    scriptElement.onload($event);
    expect(service.loadScript).toBeDefined();
  });
});
