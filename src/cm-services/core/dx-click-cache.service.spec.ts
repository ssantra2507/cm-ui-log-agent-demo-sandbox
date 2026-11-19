import { fakeAsync, TestBed, tick } from '@angular/core/testing';
import { off, on } from 'devextreme/events';
import { DxClickCacheService } from './dx-click-cache.service';

describe('DxClickCacheService', () => {
  let service: DxClickCacheService;
  let host: HTMLElement;
  let button: HTMLButtonElement;
  let onRemove: jasmine.Spy;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(DxClickCacheService);
    host = document.createElement('div');
    button = document.createElement('button');
    host.appendChild(button);
    document.body.appendChild(host);
    onRemove = jasmine.createSpy('dxremove');
    // The same subscription DevExtreme's dxclick emitter makes on a clicked node to clear its cache.
    on(button, 'dxremove', onRemove);
  });

  afterEach(() => {
    off(button, 'dxremove', onRemove);
    host.remove();
  });

  it('should fire dxremove on the last clicked node once it has left the document', fakeAsync(() => {
    button.click();
    host.remove();
    service.releaseIfDetached();
    tick(0);
    expect(onRemove).toHaveBeenCalledTimes(1);
  }));

  it('should never touch a clicked node that is still in the document', fakeAsync(() => {
    button.click();
    service.releaseIfDetached();
    tick(2000);
    expect(onRemove).not.toHaveBeenCalled();
  }));

  // A closing modal can detach its DOM after the component's ngOnDestroy has run.
  it('should re-check once when the node detaches late', fakeAsync(() => {
    button.click();
    service.releaseIfDetached();
    tick(0);
    host.remove();
    tick(1000);
    expect(onRemove).toHaveBeenCalledTimes(1);
  }));

  it('should release only once for repeated calls', fakeAsync(() => {
    button.click();
    host.remove();
    service.releaseIfDetached();
    service.releaseIfDetached();
    tick(2000);
    expect(onRemove).toHaveBeenCalledTimes(1);
  }));

  it('should do nothing when no click has been recorded', fakeAsync(() => {
    expect(() => {
      service.releaseIfDetached();
      tick(2000);
    }).not.toThrow();
    expect(onRemove).not.toHaveBeenCalled();
  }));
});
