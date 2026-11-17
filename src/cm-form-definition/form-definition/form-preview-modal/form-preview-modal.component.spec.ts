import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { NgxSpinnerModule } from 'ngx-spinner';
import {
  FormPreviewFormComponent,
  PreviewLoadFailure,
} from 'src/cm-form-preview/component/form-preview-form/form-preview-form.component';
import { FormPreviewModalComponent } from './form-preview-modal.component';
import { FormPreviewModalTestIds } from './form-preview-modal.testids';

/**
 * Stands in for the shared renderer, which issues `UserForm_Init` / `UserForm_Get` and pulls in the
 * rules and help services. Same selector and the same inputs/outputs, so the modal's template binds to
 * it exactly as it does to the real one - which is what the template-wiring tests below assert.
 */
@Component({
  selector: 'cm-form-preview-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  template: '',
})
class FormPreviewFormStubComponent {
  @Input() public formOID: number;
  @Input() public blockRules: boolean;
  @Input() public allowTrialSave: boolean;
  @Input() public releaseLockOnInit: boolean;
  @Input() public embedded: boolean;
  @Output() public readonly ready = new EventEmitter<void>();
  @Output() public readonly loadFailed = new EventEmitter<PreviewLoadFailure>();
  @Output() public readonly formTypeChange = new EventEmitter<string>();
  @Output() public readonly completedChange = new EventEmitter<boolean>();
}

describe('FormPreviewModalComponent', () => {
  let component: FormPreviewModalComponent;
  let fixture: ComponentFixture<FormPreviewModalComponent>;
  let modalRef: jasmine.SpyObj<BsModalRef>;
  let previewForm: jasmine.SpyObj<FormPreviewFormComponent>;

  const BACK_TITLE = 'Back to Focus Study Form';
  const RDE_BACK_TITLE = 'Back to Remote Data Entry Form';
  const USER_FIELDS_BACK_TITLE = 'Back to User Fields Form';

  const failure: PreviewLoadFailure = {
    stage: 'basicInfo',
    message: 'Cannot open preview',
    detail: 'No form definition was identified for the preview.',
  } as PreviewLoadFailure;

  /** @returns the element carrying the given `data-testid` */
  const byTestId = (testId: string): HTMLElement | null =>
    fixture.nativeElement.querySelector(`[data-testid="${testId}"]`);

  /** @returns the stubbed renderer instance in the modal's body */
  const renderer = (): FormPreviewFormStubComponent =>
    fixture.debugElement.query(By.directive(FormPreviewFormStubComponent)).componentInstance;

  /**
   * Re-renders the OnPush modal after a direct field write from the test. Its own `cdRef` has to be
   * marked: the fixture's host ref sits above the component's view and would leave it unchecked.
   */
  const render = (): void => {
    component['cdRef'].markForCheck();
    fixture.detectChanges();
  };

  beforeEach(async () => {
    modalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
    previewForm = jasmine.createSpyObj('FormPreviewFormComponent', ['saveForm', 'setCompleted', 'refresh']);

    await TestBed.configureTestingModule({
      imports: [FormPreviewModalComponent],
      providers: [{ provide: BsModalRef, useValue: modalRef }],
    })
      .overrideComponent(FormPreviewModalComponent, {
        set: {
          imports: [CommonModule, FormPreviewFormStubComponent, NgxSpinnerModule],
          schemas: [CUSTOM_ELEMENTS_SCHEMA],
        },
      })
      .compileComponents();

    fixture = TestBed.createComponent(FormPreviewModalComponent);
    component = fixture.componentInstance;
    component.formOID = 2911;
    component.studyName = '11014';
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('defaults', () => {
    it('should expose the modal testIds', () => {
      expect(component.testIds).toBe(FormPreviewModalTestIds);
    });

    it('should start with rules evaluated, trial save allowed, not a Focus, not completed, not ready', () => {
      const fresh = TestBed.createComponent(FormPreviewModalComponent).componentInstance;
      expect(fresh.blockRules).toBeFalse();
      expect(fresh.allowTrialSave).toBeTrue();
      expect(fresh.isFocusForm).toBeFalse();
      expect(fresh.completed).toBeFalse();
      expect(fresh.previewReady).toBeFalse();
      expect(fresh.isRDE).toBeFalse();
      expect(fresh.isUserFields).toBeFalse();
      expect(fresh.studyName).toBe('');
    });

    it('should hold the injected modal ref', () => {
      expect(component.modalRef).toBe(modalRef);
    });
  });

  /** The header is a back affordance (Figma 17639:126851), not a record label. */
  describe('headerText', () => {
    it('should read as the way back to the definition', () => {
      expect(component.headerText).toBe(BACK_TITLE);
    });

    /** The study name is shown by the renderer's own title strip, so it is not repeated here. */
    it('should not depend on the study name', () => {
      component.studyName = '';
      expect(component.headerText).toBe(BACK_TITLE);
    });

    it('should render the title in the header band', () => {
      expect(byTestId(FormPreviewModalTestIds.title)?.textContent?.trim()).toBe(BACK_TITLE);
    });

    it('should read as the way back to the RDE definition for an RDE host', () => {
      component.isRDE = true;
      expect(component.headerText).toBe(RDE_BACK_TITLE);
    });

    it('should render the RDE title in the header band', () => {
      component.isRDE = true;
      render();
      expect(byTestId(FormPreviewModalTestIds.title)?.textContent?.trim()).toBe(RDE_BACK_TITLE);
    });

    it('should read as the way back to the User Fields definition for a User Fields host', () => {
      component.isUserFields = true;
      expect(component.headerText).toBe(USER_FIELDS_BACK_TITLE);
    });

    it('should render the User Fields title in the header band', () => {
      component.isUserFields = true;
      render();
      expect(byTestId(FormPreviewModalTestIds.title)?.textContent?.trim()).toBe(USER_FIELDS_BACK_TITLE);
    });
  });

  describe('back button', () => {
    it('should dismiss the modal like X and Cancel', () => {
      spyOn(component, 'cancel');
      byTestId(FormPreviewModalTestIds.backBtn).click();
      expect(component.cancel).toHaveBeenCalled();
    });

    /** Distinct from the title beside it, or a screen reader announces the same text twice. */
    it('should have a concise accessible name distinct from the title', () => {
      const label = byTestId(FormPreviewModalTestIds.backBtn).getAttribute('aria-label');
      expect(label).toBe('Back');
      expect(label).not.toBe(byTestId(FormPreviewModalTestIds.title)?.textContent?.trim());
    });
  });

  describe('save', () => {
    it('should run the renderer trial save', () => {
      component.previewForm = previewForm;
      component.save();
      expect(previewForm.saveForm).toHaveBeenCalledTimes(1);
    });

    /** The trial save persists nothing, so the modal stays open and announces nothing (CF-008). */
    it('should neither close the modal nor emit cancelled', () => {
      component.previewForm = previewForm;
      const cancelledSpy = jasmine.createSpy('cancelled');
      component.cancelled.subscribe(cancelledSpy);

      component.save();

      expect(modalRef.hide).not.toHaveBeenCalled();
      expect(cancelledSpy).not.toHaveBeenCalled();
    });

    it('should be a no-op before the renderer exists', () => {
      component.previewForm = undefined;
      expect(() => component.save()).not.toThrow();
    });

    it('should be triggered by the footer Save button', () => {
      spyOn(component, 'save');
      byTestId(FormPreviewModalTestIds.saveBtn).click();
      expect(component.save).toHaveBeenCalled();
    });
  });

  describe('onFormType', () => {
    it('should flag a Focus form', () => {
      component.onFormType('Focus');
      expect(component.isFocusForm).toBeTrue();
    });

    ['RDE', 'ExtendedScreen', 'Other', ''].forEach((formType) => {
      it(`should not flag '${formType}' as a Focus form`, () => {
        component.isFocusForm = true;
        component.onFormType(formType);
        expect(component.isFocusForm).toBeFalse();
      });
    });

    it('should render the Completed toggle only for a Focus form', () => {
      expect(byTestId(FormPreviewModalTestIds.completedToggle)).toBeNull();

      component.onFormType('Focus');
      fixture.detectChanges();
      expect(byTestId(FormPreviewModalTestIds.completedToggle)).not.toBeNull();

      component.onFormType('RDE');
      fixture.detectChanges();
      expect(byTestId(FormPreviewModalTestIds.completedToggle)).toBeNull();
    });
  });

  describe('onCompletedToggle', () => {
    beforeEach(() => {
      component.previewForm = previewForm;
    });

    it('should push a checked toggle to the renderer', () => {
      component.onCompletedToggle(new CustomEvent<boolean>('symplvalue', { detail: true }));
      expect(component.completed).toBeTrue();
      expect(previewForm.setCompleted).toHaveBeenCalledWith(true);
    });

    it('should push an unchecked toggle to the renderer', () => {
      component.completed = true;
      component.onCompletedToggle(new CustomEvent<boolean>('symplvalue', { detail: false }));
      expect(component.completed).toBeFalse();
      expect(previewForm.setCompleted).toHaveBeenCalledWith(false);
    });

    it('should treat a missing event as unchecked', () => {
      component.completed = true;
      component.onCompletedToggle(undefined);
      expect(component.completed).toBeFalse();
      expect(previewForm.setCompleted).toHaveBeenCalledWith(false);
    });

    it('should still track the state before the renderer exists', () => {
      component.previewForm = undefined;
      component.onCompletedToggle(new CustomEvent<boolean>('symplvalue', { detail: true }));
      expect(component.completed).toBeTrue();
    });

    it('should be wired to the footer toggle symplvalue event', () => {
      component.onFormType('Focus');
      fixture.detectChanges();
      spyOn(component, 'onCompletedToggle');
      const event = new CustomEvent<boolean>('symplvalue', { detail: true });

      byTestId(FormPreviewModalTestIds.completedToggle).dispatchEvent(event);

      expect(component.onCompletedToggle).toHaveBeenCalledWith(event);
    });
  });

  describe('onCompletedChange', () => {
    it('should follow the renderer when it sets Completed itself', () => {
      component.onCompletedChange(true);
      expect(component.completed).toBeTrue();
      component.onCompletedChange(false);
      expect(component.completed).toBeFalse();
    });

    it('should not echo the change back to the renderer', () => {
      component.previewForm = previewForm;
      component.onCompletedChange(true);
      expect(previewForm.setCompleted).not.toHaveBeenCalled();
    });
  });

  describe('cancel', () => {
    it('should hide the modal and emit cancelled', () => {
      const cancelledSpy = jasmine.createSpy('cancelled');
      component.cancelled.subscribe(cancelledSpy);

      component.cancel();

      expect(modalRef.hide).toHaveBeenCalledTimes(1);
      expect(cancelledSpy).toHaveBeenCalledTimes(1);
    });

    /** A backdrop dismiss after an explicit Cancel must not emit a second time. */
    it('should settle only once', () => {
      const cancelledSpy = jasmine.createSpy('cancelled');
      component.cancelled.subscribe(cancelledSpy);

      component.cancel();
      component.cancel();

      expect(modalRef.hide).toHaveBeenCalledTimes(1);
      expect(cancelledSpy).toHaveBeenCalledTimes(1);
    });

    it('should be triggered by the header close (X) button', () => {
      spyOn(component, 'cancel');
      byTestId(FormPreviewModalTestIds.closeBtn).click();
      expect(component.cancel).toHaveBeenCalled();
    });

    it('should give the close (X) button an accessible label', () => {
      expect(byTestId(FormPreviewModalTestIds.closeBtn).getAttribute('aria-label')).toBe('Close preview');
    });

    it('should be triggered by the footer Cancel button', () => {
      spyOn(component, 'cancel');
      byTestId(FormPreviewModalTestIds.cancelBtn).click();
      expect(component.cancel).toHaveBeenCalled();
    });
  });

  describe('refresh', () => {
    beforeEach(() => {
      component.previewForm = previewForm;
      component.previewReady = true;
    });

    it('should re-point the modal at the new definition', () => {
      component.refresh(42, 'Other study', true, false);

      expect(component.formOID).toBe(42);
      expect(component.studyName).toBe('Other study');
      expect(component.blockRules).toBeTrue();
      expect(component.allowTrialSave).toBeFalse();
    });

    it('should go back to the spinner for the reload', () => {
      component.refresh(42, 'Other study', true, false);
      expect(component.previewReady).toBeFalse();
    });

    it('should reload the renderer with the new OID and rules flag', () => {
      component.refresh(42, 'Other study', true, false);
      expect(previewForm.refresh).toHaveBeenCalledOnceWith(42, true);
    });

    it('should push the new state into the rendered renderer inputs', () => {
      component.previewForm = undefined;
      component.refresh(42, 'Other study', true, false);
      fixture.detectChanges();

      expect(renderer().formOID).toBe(42);
      expect(renderer().blockRules).toBeTrue();
      expect(renderer().allowTrialSave).toBeFalse();
    });

    it('should not throw before the renderer exists', () => {
      component.previewForm = undefined;
      expect(() => component.refresh(42, 'Other study', false, true)).not.toThrow();
      expect(component.formOID).toBe(42);
    });
  });

  describe('onReady', () => {
    it('should mark the preview ready', () => {
      component.onReady();
      expect(component.previewReady).toBeTrue();
    });
  });

  describe('onLoadFailed', () => {
    it('should report the failure and close the modal', () => {
      const loadFailedSpy = jasmine.createSpy('loadFailed');
      const cancelledSpy = jasmine.createSpy('cancelled');
      component.loadFailed.subscribe(loadFailedSpy);
      component.cancelled.subscribe(cancelledSpy);

      component.onLoadFailed(failure);

      expect(loadFailedSpy).toHaveBeenCalledOnceWith(failure);
      expect(modalRef.hide).toHaveBeenCalledTimes(1);
      expect(cancelledSpy).toHaveBeenCalledTimes(1);
    });

    /** The host listens to both; the `settled` guard keeps the close itself from repeating. */
    it('should emit the failure first, then cancelled', () => {
      const order: string[] = [];
      component.loadFailed.subscribe(() => order.push('loadFailed'));
      component.cancelled.subscribe(() => order.push('cancelled'));

      component.onLoadFailed(failure);

      expect(order).toEqual(['loadFailed', 'cancelled']);
    });

    it('should not close again after the modal was already cancelled', () => {
      component.cancel();
      modalRef.hide.calls.reset();

      component.onLoadFailed(failure);

      expect(modalRef.hide).not.toHaveBeenCalled();
    });
  });

  describe('renderer wiring', () => {
    it('should pass the initial state through to the renderer', () => {
      component.blockRules = true;
      component.allowTrialSave = false;
      render();

      expect(renderer().formOID).toBe(2911);
      expect(renderer().blockRules).toBeTrue();
      expect(renderer().allowTrialSave).toBeFalse();
    });

    /** The designer behind the modal holds the definition's lock; the preview must not drop it (CF-024). */
    it('should tell the renderer not to release the lock', () => {
      expect(renderer().releaseLockOnInit).toBeFalse();
    });

    it('should tag the renderer slot', () => {
      expect(byTestId(FormPreviewModalTestIds.renderer)?.tagName.toLowerCase()).toBe('cm-form-preview-form');
    });

    it('should use unique test ids', () => {
      const ids = Object.values(FormPreviewModalTestIds);
      expect(new Set(ids).size).toBe(ids.length);
    });

    it('should render the renderer in embedded mode', () => {
      expect(renderer().embedded).toBeTrue();
    });

    it('should handle the renderer ready event', () => {
      renderer().ready.emit();
      expect(component.previewReady).toBeTrue();
    });

    it('should handle the renderer loadFailed event', () => {
      spyOn(component, 'onLoadFailed');
      renderer().loadFailed.emit(failure);
      expect(component.onLoadFailed).toHaveBeenCalledWith(failure);
    });

    it('should handle the renderer formTypeChange event', () => {
      renderer().formTypeChange.emit('Focus');
      expect(component.isFocusForm).toBeTrue();
    });

    it('should handle the renderer completedChange event', () => {
      renderer().completedChange.emit(true);
      expect(component.completed).toBeTrue();
    });
  });

  describe('footer layout', () => {
    it('should render Cancel and Save for every form type', () => {
      expect(byTestId(FormPreviewModalTestIds.cancelBtn)).not.toBeNull();
      expect(byTestId(FormPreviewModalTestIds.saveBtn)).not.toBeNull();
    });

    it('should add iOS bottom padding on an iOS device', () => {
      (component as { isIOSDevice: () => boolean }).isIOSDevice = () => true;
      render();
      expect(fixture.nativeElement.querySelector('.form-preview-modal-actions').classList).toContain('pb-sm-3');
    });

    it('should not add iOS bottom padding elsewhere', () => {
      (component as { isIOSDevice: () => boolean }).isIOSDevice = () => false;
      render();
      expect(fixture.nativeElement.querySelector('.form-preview-modal-actions').classList).not.toContain(
        'pb-sm-3'
      );
    });
  });
});
