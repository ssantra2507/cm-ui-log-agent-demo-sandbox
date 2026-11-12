import { ChangeDetectorRef, Component, ChangeDetectionStrategy } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { MidasTabPushComponent } from './tab-push-component';

// Concrete test subclass since MidasTabPushComponent is abstract
@Component({
  standalone: false,
  selector: 'test-tab-push',
  changeDetection: ChangeDetectionStrategy.Eager,
  template: '',
})
class TestTabPushComponent extends MidasTabPushComponent<any> {
  constructor(modalService: BsModalService, cdRef: ChangeDetectorRef) {
    super(modalService, cdRef);
  }
}

describe('MidasTabPushComponent', () => {
  let component: TestTabPushComponent;
  let modalServiceSpy: jasmine.SpyObj<BsModalService>;
  let cdRefSpy: jasmine.SpyObj<ChangeDetectorRef>;

  beforeEach(() => {
    modalServiceSpy = jasmine.createSpyObj('BsModalService', ['show', 'hide']);
    cdRefSpy = jasmine.createSpyObj('ChangeDetectorRef', ['detectChanges']);

    component = new TestTabPushComponent(modalServiceSpy, cdRefSpy);
  });

  it('should create an instance', () => {
    expect(component).toBeTruthy();
  });

  describe('constructor', () => {
    it('should have cdRef injected', () => {
      expect(component.cdRef).toBe(cdRefSpy);
    });
  });

  describe('ngAfterViewInit', () => {
    it('should call cdRef.detectChanges', () => {
      component.ngAfterViewInit();
      expect(cdRefSpy.detectChanges).toHaveBeenCalled();
    });
  });

  describe('detectChanges', () => {
    it('should call cdRef.detectChanges', () => {
      component.detectChanges();
      expect(cdRefSpy.detectChanges).toHaveBeenCalled();
    });

    it('should be callable multiple times', () => {
      component.detectChanges();
      component.detectChanges();
      expect(cdRefSpy.detectChanges).toHaveBeenCalledTimes(2);
    });
  });
});
