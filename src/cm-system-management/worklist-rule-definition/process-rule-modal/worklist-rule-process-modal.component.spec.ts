import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { of, throwError } from 'rxjs';

import { WorklistRuleProcessModalComponent, normalizeMonth } from './worklist-rule-process-modal.component';
import { WorklistRuleDefinitionApiService } from 'src/cm-services/system-management/worklist-rule-definition-api.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

describe('WorklistRuleProcessModalComponent', () => {
  let component: WorklistRuleProcessModalComponent;
  let fixture: ComponentFixture<WorklistRuleProcessModalComponent>;
  let apiSpy: jasmine.SpyObj<WorklistRuleDefinitionApiService>;
  let toastSpy: jasmine.SpyObj<ToastNotificationService>;
  let modalServiceSpy: jasmine.SpyObj<BsModalService>;
  let modalRefSpy: jasmine.SpyObj<BsModalRef>;

  beforeEach(async () => {
    apiSpy = jasmine.createSpyObj('WorklistRuleDefinitionApiService', ['processRule']);
    toastSpy = jasmine.createSpyObj('ToastNotificationService', ['genericToast']);
    modalServiceSpy = jasmine.createSpyObj('BsModalService', ['show']);
    modalRefSpy = jasmine.createSpyObj('BsModalRef', ['hide']);

    await TestBed.configureTestingModule({
      imports: [WorklistRuleProcessModalComponent],
      providers: [
        { provide: WorklistRuleDefinitionApiService, useValue: apiSpy },
        { provide: ToastNotificationService, useValue: toastSpy },
        { provide: BsModalService, useValue: modalServiceSpy },
        { provide: BsModalRef, useValue: modalRefSpy },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(WorklistRuleProcessModalComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('normalizeMonth', () => {
    it('pads a single-digit month', () => {
      expect(normalizeMonth('1/2026')).toBe('01/2026');
    });

    it('accepts an already-padded MM/YYYY', () => {
      expect(normalizeMonth('12/2026')).toBe('12/2026');
    });

    it('accepts dot/dash/space separators', () => {
      expect(normalizeMonth('1.2026')).toBe('01/2026');
      expect(normalizeMonth('1-2026')).toBe('01/2026');
      expect(normalizeMonth('1 2026')).toBe('01/2026');
    });

    it('returns empty for an unparseable value', () => {
      expect(normalizeMonth('not-a-month')).toBe('');
      expect(normalizeMonth(undefined)).toBe('');
      expect(normalizeMonth('')).toBe('');
    });
  });

  // AB#1804925: StartMonth/EndMonth use monthYearSyntaxValidator(), which no longer carries
  // yearTooLow/yearTooHigh — every rejection (bad format, year < 1800, year >= 2700) is now the
  // single generic `invalidDate` key.
  describe('form validators', () => {
    it('StartMonth/EndMonth are required', () => {
      expect(component['form'].controls.StartMonth.hasError('required')).toBeTrue();
      expect(component['form'].controls.EndMonth.hasError('required')).toBeTrue();
    });

    it('accepts a month/year within the legacy 1800-2699 range', () => {
      component['form'].controls.StartMonth.setValue('01/2026');
      expect(component['form'].controls.StartMonth.errors).toBeNull();
    });

    it('rejects a year below 1800 as the generic invalidDate (no yearTooLow)', () => {
      component['form'].controls.StartMonth.setValue('01/1700');
      expect(component['form'].controls.StartMonth.errors).toEqual(
        jasmine.objectContaining({ invalidDate: true })
      );
      expect(component['form'].controls.StartMonth.hasError('yearTooLow')).toBeFalse();
    });

    it('rejects a year at/above 2700 as the generic invalidDate (no yearTooHigh)', () => {
      component['form'].controls.EndMonth.setValue('01/2700');
      expect(component['form'].controls.EndMonth.errors).toEqual(
        jasmine.objectContaining({ invalidDate: true })
      );
      expect(component['form'].controls.EndMonth.hasError('yearTooHigh')).toBeFalse();
    });

    it('rejects a month outside 1-12 as invalidDate', () => {
      component['form'].controls.StartMonth.setValue('13/2026');
      expect(component['form'].controls.StartMonth.hasError('invalidDate')).toBeTrue();
    });
  });

  describe('startNotAfterEndMonth (group validator)', () => {
    it('flags the group when Start is after End', () => {
      component['form'].controls.StartMonth.setValue('06/2026');
      component['form'].controls.EndMonth.setValue('01/2026');
      expect(component['form'].hasError('dateRangeInvalid')).toBeTrue();
    });

    it('does not flag the group when Start is before or equal to End', () => {
      component['form'].controls.StartMonth.setValue('01/2026');
      component['form'].controls.EndMonth.setValue('06/2026');
      expect(component['form'].hasError('dateRangeInvalid')).toBeFalse();
    });

    it('does not flag the group when either month is blank/unparseable', () => {
      component['form'].controls.StartMonth.setValue('');
      component['form'].controls.EndMonth.setValue('01/2026');
      expect(component['form'].hasError('dateRangeInvalid')).toBeFalse();
    });
  });

  describe('hasError / validationError passthrough', () => {
    it('hasError defers to Utilities.hasError with the submitted() flag', () => {
      component['form'].controls.StartMonth.setValue('01/1700');
      expect(component['hasError'](component['form'].controls.StartMonth)).toBeTrue();
    });

    it('hasError is false for a null control', () => {
      expect(component['hasError'](null)).toBeFalse();
    });

    // `monthYearSyntaxValidator()`'s `invalidDate` key has no message registered in
    // `Utilities.validationError()` (by design — see report-selection-criteria.component.ts's
    // `dateSyntaxMessage()` comment), so it surfaces only as the red `cmclass` border, no text here.
    it('validationError returns empty string for invalidDate (no message registered for that key)', () => {
      component['form'].controls.StartMonth.setValue('01/1700');
      expect(component['validationError'](component['form'].controls.StartMonth, 'Start Month')).toBe('');
    });

    it('validationError returns empty string for a valid control', () => {
      component['form'].controls.StartMonth.setValue('01/2026');
      expect(component['validationError'](component['form'].controls.StartMonth, 'Start Month')).toBe('');
    });
  });

  describe('onProcess', () => {
    it('does nothing while already processing', async () => {
      component['processing'].set(true);
      await component['onProcess']();
      expect(apiSpy.processRule).not.toHaveBeenCalled();
    });

    it('marks the form touched and stops when invalid', async () => {
      await component['onProcess']();
      expect(component['submitted']()).toBeTrue();
      expect(component['form'].controls.StartMonth.touched).toBeTrue();
      expect(apiSpy.processRule).not.toHaveBeenCalled();
    });

    it('processes the rule and hides the modal on success', async () => {
      component['form'].controls.StartMonth.setValue('01/2026');
      component['form'].controls.EndMonth.setValue('06/2026');
      apiSpy.processRule.and.returnValue(of(true));

      await component['onProcess']();

      expect(apiSpy.processRule).toHaveBeenCalledWith(component.ruleOid, '01/2026', '06/2026', false);
      expect(component.processed).toBeTrue();
      expect(toastSpy.genericToast).toHaveBeenCalledWith('Rule processed', '', 'success');
      expect(modalRefSpy.hide).toHaveBeenCalled();
    });

    it('shows an error toast and stays open when the API call fails', fakeAsync(() => {
      component['form'].controls.StartMonth.setValue('01/2026');
      component['form'].controls.EndMonth.setValue('06/2026');
      apiSpy.processRule.and.returnValue(throwError(() => new Error('boom')));

      component['onProcess']();
      tick();

      expect(toastSpy.genericToast).toHaveBeenCalledWith('Rule could not be processed', 'Try again.', 'error');
      expect(component['processing']()).toBeFalse();
      expect(modalRefSpy.hide).not.toHaveBeenCalled();
    }));

    it('asks for confirmation and skips processing when removal is declined', async () => {
      component.showRemove = true;
      component['form'].controls.StartMonth.setValue('01/2026');
      component['form'].controls.EndMonth.setValue('06/2026');
      component['form'].controls.RemoveExistingEntries.setValue(true);
      spyOn(component as unknown as { askRemove: () => Promise<string> }, 'askRemove').and.resolveTo('no');

      await component['onProcess']();

      expect(apiSpy.processRule).not.toHaveBeenCalled();
    });

    it('proceeds with removal when confirmed', async () => {
      component.showRemove = true;
      component['form'].controls.StartMonth.setValue('01/2026');
      component['form'].controls.EndMonth.setValue('06/2026');
      component['form'].controls.RemoveExistingEntries.setValue(true);
      spyOn(component as unknown as { askRemove: () => Promise<string> }, 'askRemove').and.resolveTo('yes');
      apiSpy.processRule.and.returnValue(of(true));

      await component['onProcess']();

      expect(apiSpy.processRule).toHaveBeenCalledWith(component.ruleOid, '01/2026', '06/2026', true);
    });
  });

  describe('close', () => {
    it('hides the modal', () => {
      component['close']();
      expect(modalRefSpy.hide).toHaveBeenCalled();
    });

    it('does nothing while processing', () => {
      component['processing'].set(true);
      component['close']();
      expect(modalRefSpy.hide).not.toHaveBeenCalled();
    });

    it('does nothing while a remove confirmation is open', () => {
      component['confirming'] = true;
      component['close']();
      expect(modalRefSpy.hide).not.toHaveBeenCalled();
    });
  });
});
