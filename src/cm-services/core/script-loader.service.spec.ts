import { TestBed } from '@angular/core/testing';
import { ScriptLoaderService } from './script-loader.service';

describe('ScriptLoaderService', () => {
  let service: ScriptLoaderService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [ScriptLoaderService],
    });
    service = TestBed.inject(ScriptLoaderService);
  });

  // ─── INITIAL STATE ────────────────────────────────────────────────────────

  describe('INITIAL STATE', () => {
    it('should be created', () => {
      expect(service).toBeTruthy();
    });

    it('loadedScripts set starts empty', () => {
      expect(service['loadedScripts'].size).toBe(0);
    });
  });

  // ─── loadScript — already-loaded fast path ─────────────────────────────────

  describe('loadScript — already in loadedScripts', () => {
    it('should return a resolved Promise without touching the DOM', async () => {
      const src = 'https://example.com/lib.js';
      service['loadedScripts'].add(src);

      const appendSpy = spyOn(document.body, 'appendChild');
      await service.loadScript(src);

      expect(appendSpy).not.toHaveBeenCalled();
    });

    it('should resolve immediately (no rejection)', async () => {
      const src = 'https://example.com/cached.js';
      service['loadedScripts'].add(src);

      await expectAsync(service.loadScript(src)).toBeResolved();
    });
  });

  // ─── loadScript — new script (onload path) ────────────────────────────────

  describe('loadScript — new script, onload resolves', () => {
    let mockScript: HTMLScriptElement;
    const src = 'https://example.com/new-script.js';

    beforeEach(() => {
      mockScript = document.createElement('script');
      spyOn(document, 'createElement').and.returnValue(mockScript);
      spyOn(document.body, 'appendChild').and.callFake((() => {
        // Simulate browser firing onload synchronously for tests
        mockScript.onload(new Event('load'));
        return mockScript;
      }) as any);
    });

    it('should resolve the promise when onload fires', async () => {
      await expectAsync(service.loadScript(src)).toBeResolved();
    });

    it('should add src to loadedScripts after onload', async () => {
      await service.loadScript(src);
      expect(service['loadedScripts'].has(src)).toBeTrue();
    });

    it('should call document.createElement with "script"', async () => {
      await service.loadScript(src);
      expect(document.createElement).toHaveBeenCalledWith('script');
    });

    it('should set script.src to the provided URL', async () => {
      await service.loadScript(src);
      expect(mockScript.src).toContain(src);
    });

    it('should append the script element to document.body', async () => {
      await service.loadScript(src);
      expect(document.body.appendChild).toHaveBeenCalledWith(mockScript);
    });

    it('should default async to false', async () => {
      await service.loadScript(src);
      expect(mockScript.async).toBeFalse();
    });

    it('should default defer to false', async () => {
      await service.loadScript(src);
      expect(mockScript.defer).toBeFalse();
    });
  });

  // ─── loadScript — async and defer flags ───────────────────────────────────

  describe('loadScript — async and defer flags', () => {
    let mockScript: HTMLScriptElement;
    const src = 'https://example.com/async-script.js';

    beforeEach(() => {
      mockScript = document.createElement('script');
      spyOn(document, 'createElement').and.returnValue(mockScript);
      spyOn(document.body, 'appendChild').and.callFake((() => {
        mockScript.onload(new Event('load'));
        return mockScript;
      }) as any);
    });

    it('should set async=true when passed as true', async () => {
      await service.loadScript(src, true);
      expect(mockScript.async).toBeTrue();
    });

    it('should set defer=true when passed as true', async () => {
      await service.loadScript(src, false, true);
      expect(mockScript.defer).toBeTrue();
    });

    it('should set both async=true and defer=true', async () => {
      await service.loadScript(src, true, true);
      expect(mockScript.async).toBeTrue();
      expect(mockScript.defer).toBeTrue();
    });
  });

  // ─── loadScript — onerror path ────────────────────────────────────────────

  describe('loadScript — onerror rejects', () => {
    const src = 'https://example.com/missing.js';
    let mockScript: HTMLScriptElement;

    beforeEach(() => {
      mockScript = document.createElement('script');
      spyOn(document, 'createElement').and.returnValue(mockScript);
      spyOn(document.body, 'appendChild').and.callFake((() => {
        // Simulate browser firing onerror synchronously for tests
        mockScript.onerror(new Event('error'));
        return mockScript;
      }) as any);
    });

    it('should reject the promise when onerror fires', async () => {
      await expectAsync(service.loadScript(src)).toBeRejected();
    });

    it('should reject with the expected error message', async () => {
      await expectAsync(service.loadScript(src)).toBeRejectedWith(`Failed to load script ${src}`);
    });

    it('should NOT add src to loadedScripts on error', async () => {
      try {
        await service.loadScript(src);
      } catch {
        // expected
      }
      expect(service['loadedScripts'].has(src)).toBeFalse();
    });
  });

  // ─── loadedScripts isolation ──────────────────────────────────────────────

  describe('loadedScripts isolation', () => {
    it('should not re-run DOM logic for a second call with the same src', async () => {
      const src = 'https://example.com/once.js';
      const mockScript = document.createElement('script');
      spyOn(document, 'createElement').and.returnValue(mockScript);
      const appendSpy = spyOn(document.body, 'appendChild').and.callFake((() => {
        mockScript.onload(new Event('load'));
        return mockScript;
      }) as any);

      await service.loadScript(src);         // first call — DOM op
      await service.loadScript(src);         // second call — cache hit

      expect(appendSpy).toHaveBeenCalledTimes(1);
    });

    it('should independently load two different scripts', async () => {
      const src1 = 'https://example.com/a.js';
      const src2 = 'https://example.com/b.js';

      spyOn(document, 'createElement').and.callFake(() => {
        const el: any = { src: '', async: false, defer: false, onload: null, onerror: null };
        return el;
      });
      spyOn(document.body, 'appendChild').and.callFake((s: any) => {
        s.onload(new Event('load'));
        return s;
      });

      await service.loadScript(src1);
      await service.loadScript(src2);

      expect(service['loadedScripts'].has(src1)).toBeTrue();
      expect(service['loadedScripts'].has(src2)).toBeTrue();
    });
  });
});
