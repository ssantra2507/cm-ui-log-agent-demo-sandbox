import { ComponentFixture, TestBed, fakeAsync, flushMicrotasks } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';

import { CancelSignInConfirmComponent } from './cancel-sign-in-confirm.component';

describe('CancelSignInConfirmComponent', () => {
  let component: CancelSignInConfirmComponent;
  let fixture: ComponentFixture<CancelSignInConfirmComponent>;

  const dialog = {
    open: jasmine.createSpy('open').and.returnValue(Promise.resolve()),
    close: jasmine.createSpy('close'),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CancelSignInConfirmComponent],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(CancelSignInConfirmComponent);
    component = fixture.componentInstance;

    dialog.open.calls.reset();
    dialog.open.and.returnValue(Promise.resolve());
    dialog.close.calls.reset();
    (component as any).dialogEl = { nativeElement: dialog };
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('open', () => {
    it('should open the dialog and clear the auto-focus placed by showModal()', fakeAsync(() => {
      const focused = jasmine.createSpyObj<HTMLElement>('focused', ['blur']);
      spyOnProperty(document, 'activeElement').and.returnValue(focused);
      component.open();
      flushMicrotasks();
      expect(dialog.open).toHaveBeenCalled();
      expect(focused.blur).toHaveBeenCalled();
    }));

    it('should log the error and not blur when the dialog fails to open', fakeAsync(() => {
      const error = new Error('open failed');
      dialog.open.and.returnValue(Promise.reject(error));
      const focused = jasmine.createSpyObj<HTMLElement>('focused', ['blur']);
      spyOnProperty(document, 'activeElement').and.returnValue(focused);
      spyOn(console, 'error');
      component.open();
      flushMicrotasks();
      expect(console.error).toHaveBeenCalledWith('Failed to open cancel sign-in dialog', error);
      expect(focused.blur).not.toHaveBeenCalled();
    }));
  });

  describe('onAccept', () => {
    it('should emit confirmed', () => {
      spyOn(component.confirmed, 'emit');
      component.onAccept();
      expect(component.confirmed.emit).toHaveBeenCalled();
    });
  });

  describe('onReject', () => {
    it('should close the dialog and emit declined', () => {
      spyOn(component.declined, 'emit');
      component.onReject();
      expect(dialog.close).toHaveBeenCalled();
      expect(component.declined.emit).toHaveBeenCalled();
    });
  });
});
