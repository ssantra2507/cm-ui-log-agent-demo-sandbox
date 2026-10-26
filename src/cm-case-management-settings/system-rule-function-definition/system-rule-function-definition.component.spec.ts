import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CommonModule } from '@angular/common';
import { BsModalService } from 'ngx-bootstrap/modal';
import { Observable, of, throwError } from 'rxjs';
import { HCMService } from 'projects/cm-midas-api';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { LockingService } from 'src/cm-services/core/locking.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { SystemRuleFunctionDefinitionComponent } from './system-rule-function-definition.component';

describe('SystemRuleFunctionDefinitionComponent', () => {
  let fixture: ComponentFixture<SystemRuleFunctionDefinitionComponent>;
  let component: SystemRuleFunctionDefinitionComponent;
  let hcmService: { sysRuleFunctionsGet: jasmine.Spy; sysRuleFunctionsSet: jasmine.Spy };
  let dictionaryService: { getDictionary: jasmine.Spy };
  let modalService: { show: jasmine.Spy; onHidden: Observable<unknown> };
  let toastService: jasmine.SpyObj<ToastNotificationService>;
  let lockingService: { removeLock: jasmine.Spy };
  /** Value the confirmation modal reports once hidden. */
  let modalValue: string | undefined;
  let modalHasContent: boolean;

  /** Facility dictionary as the lookup returns it. */
  const dictResponse = (dict: unknown[]): unknown => ({ Results: { Dict: dict } });

  const defaultDict = [
    { OID: 2, DisplayValue: 'Beta Hospital', Code: 'B' },
    { OID: 1, DisplayValue: 'Alpha Clinic', Code: 'A' },
    { OID: 3, DisplayValue: 'Gamma Center', Code: 'G' },
  ];

  /** Configures the three reads ngOnInit performs. */
  const setupReads = (dict: unknown, ure: unknown, urse: unknown): void => {
    dictionaryService.getDictionary.and.returnValue(of(dict));
    hcmService.sysRuleFunctionsGet.and.callFake((rule: string) => of(rule === 'URE' ? ure : urse));
  };

  beforeEach(async () => {
    modalValue = 'Continue';
    modalHasContent = true;
    hcmService = {
      sysRuleFunctionsGet: jasmine.createSpy('sysRuleFunctionsGet'),
      sysRuleFunctionsSet: jasmine.createSpy('sysRuleFunctionsSet').and.returnValue(of({})),
    };
    dictionaryService = { getDictionary: jasmine.createSpy('getDictionary') };
    modalService = {
      show: jasmine
        .createSpy('show')
        .and.callFake(() => (modalHasContent ? { content: { value: modalValue } } : {})),
      // Hidden as soon as the confirmation subscribes, carrying whatever the modal content reports.
      onHidden: of(null),
    };
    toastService = jasmine.createSpyObj<ToastNotificationService>('ToastNotificationService', [
      'successToast',
      'ErrorToast',
    ]);
    lockingService = { removeLock: jasmine.createSpy('removeLock') };

    setupReads(dictResponse(defaultDict), { RuleFavorites: [] }, { RuleFavorites: [] });

    await TestBed.configureTestingModule({
      imports: [SystemRuleFunctionDefinitionComponent],
      providers: [
        { provide: HCMService, useValue: hcmService },
        { provide: DictionaryService, useValue: dictionaryService },
        { provide: BsModalService, useValue: modalService },
        { provide: ToastNotificationService, useValue: toastService },
        { provide: LockingService, useValue: lockingService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(SystemRuleFunctionDefinitionComponent, {
        set: { imports: [CommonModule], schemas: [NO_ERRORS_SCHEMA], template: '' },
      })
      .compileComponents();

    fixture = TestBed.createComponent(SystemRuleFunctionDefinitionComponent);
    component = fixture.componentInstance;
  });

  describe('loading facilities and rules', () => {
    it('should load facilities sorted by name with default empty state', () => {
      fixture.detectChanges();

      expect(component.facilities().map((f) => f.Name)).toEqual(['Alpha Clinic', 'Beta Hospital', 'Gamma Center']);
      expect(component.savedState()[1]).toEqual({ URE: false, URSE: false });
      expect(component.pendingState()[1]).toEqual({ URE: false, URSE: false });
      expect(component.currentPage()).toBe(1);
      expect(component.isDirty()).toBeFalse();
    });

    it('should drop dictionary items without an OID and default missing names and codes', () => {
      setupReads(dictResponse([null, { DisplayValue: 'No OID' }, { OID: 9 }]), null, null);

      fixture.detectChanges();

      expect(component.facilities()).toEqual([{ OID: 9, Name: '', Code: '' }]);
    });

    it('should handle a missing facility dictionary', () => {
      setupReads(null, null, null);

      fixture.detectChanges();

      expect(component.facilities()).toEqual([]);
      expect(component.totalCount()).toBe(0);
    });

    it('should handle a dictionary response without a Dict', () => {
      setupReads({ Results: {} }, { RuleFavorites: null }, {});

      fixture.detectChanges();

      expect(component.facilities()).toEqual([]);
    });

    it('should mark enrolled facilities and add enrolled facilities missing from the dictionary', () => {
      setupReads(
        dictResponse(defaultDict),
        {
          RuleFavorites: [
            { Facility: { OID: 1, Name: 'Alpha Clinic' }, Items: [{ FunctionOID: 116 }] },
            { Facility: { OID: 50, Name: 'Retired', Code: 'R' } },
            { Facility: { OID: 0 } },
            { Facility: null },
            null,
          ],
        },
        { RuleFavorites: [{ Facility: { OID: 1 } }, { Facility: { OID: 60 } }] }
      );

      fixture.detectChanges();

      expect(component.isEnabled(1, 'URE')).toBeTrue();
      expect(component.isEnabled(1, 'URSE')).toBeTrue();
      expect(component.isEnabled(50, 'URE')).toBeTrue();
      expect(component.isEnabled(50, 'URSE')).toBeFalse();
      expect(component.isEnabled(60, 'URSE')).toBeTrue();
      expect(component.isEnabled(60, 'URE')).toBeFalse();
      expect(component.facilities().find((f) => f.OID === 50)).toEqual({ OID: 50, Name: 'Retired', Code: 'R' });
      expect(component.facilities().find((f) => f.OID === 60)).toEqual({ OID: 60, Name: '', Code: '' });
      expect(component.isEnabled(999, 'URE')).toBeFalse();
    });

    it('should request the facility dictionary and both rules', () => {
      fixture.detectChanges();

      expect(dictionaryService.getDictionary).toHaveBeenCalled();
      expect(hcmService.sysRuleFunctionsGet).toHaveBeenCalledWith('URE', false);
      expect(hcmService.sysRuleFunctionsGet).toHaveBeenCalledWith('URSE', false);
    });
  });

  describe('locks', () => {
    it('should emit the first lock acquired and release all locks on destroy', () => {
      setupReads(dictResponse(defaultDict), { RuleFavorites: [], LockID: 0 }, { RuleFavorites: [], LockID: 7 });
      const emitted: number[] = [];
      component.lockAcquired.subscribe((id) => emitted.push(id));

      fixture.detectChanges();
      fixture.destroy();

      expect(emitted).toEqual([7]);
      expect(lockingService.removeLock).toHaveBeenCalledOnceWith(7);
    });

    it('should not emit when no lock was taken', () => {
      const emitted: number[] = [];
      component.lockAcquired.subscribe((id) => emitted.push(id));

      fixture.detectChanges();

      expect(emitted).toEqual([]);
      expect(toastService.ErrorToast).not.toHaveBeenCalled();
    });

    it('should toast the lock message when a record is locked', () => {
      setupReads(
        dictResponse(defaultDict),
        { RuleFavorites: [], LockMessage: '   ' },
        { RuleFavorites: [], LockMessage: 'Locked by someone' }
      );

      fixture.detectChanges();

      expect(toastService.ErrorToast).toHaveBeenCalledWith('Record is locked', 'Locked by someone');
    });

    it('should release previous locks when the rules are read again', () => {
      setupReads(dictResponse(defaultDict), { RuleFavorites: [], LockID: 3 }, { RuleFavorites: [], LockID: 4 });
      fixture.detectChanges();

      component.ngOnInit();

      expect(lockingService.removeLock).toHaveBeenCalledWith(3);
      expect(lockingService.removeLock).toHaveBeenCalledWith(4);
    });
  });

  describe('grid interactions', () => {
    beforeEach(() => fixture.detectChanges());

    it('should toggle a pending checkbox on and off', () => {
      component.toggle(1, 'URE');
      expect(component.isChecked(1, 'URE')).toBeTrue();
      expect(component.isDirty()).toBeTrue();

      component.toggle(1, 'URE');
      expect(component.isChecked(1, 'URE')).toBeFalse();
      expect(component.isDirty()).toBeFalse();
    });

    it('should toggle a facility with no pending row yet', () => {
      component.pendingState.set({});

      component.toggle(2, 'URSE');

      expect(component.isChecked(2, 'URSE')).toBeTrue();
    });

    it('should not toggle a rule already enabled on the server', () => {
      component.savedState.set({ 1: { URE: true, URSE: false } });
      component.pendingState.set({ 1: { URE: true, URSE: false } });

      component.toggle(1, 'URE');

      expect(component.isChecked(1, 'URE')).toBeTrue();
    });

    it('should report not dirty when state rows are missing on both sides', () => {
      component.savedState.set({});
      component.pendingState.set({});

      expect(component.isDirty()).toBeFalse();
    });

    it('should filter facilities by name and reset to the first page', () => {
      component.currentPage.set(3);

      component.onFilterChange('  BETA ');

      expect(component.filteredFacilities().map((f) => f.OID)).toEqual([2]);
      expect(component.totalCount()).toBe(1);
      expect(component.currentPage()).toBe(1);
    });

    it('should treat a null filter as empty', () => {
      component.onFilterChange(null);

      expect(component.filterText()).toBe('');
      expect(component.filteredFacilities().length).toBe(3);
    });

    it('should page facilities', () => {
      const many = Array.from({ length: 25 }, (_, i) => ({ OID: i + 1, Name: `F${String(i).padStart(2, '0')}`, Code: '' }));
      component.facilities.set(many);

      component.onPageChange({ detail: { page: 3 } } as CustomEvent);

      expect(component.pagedFacilities().length).toBe(5);
      expect(component.pagedFacilities()[0].OID).toBe(21);
    });

    it('should page using the current detail when page is absent', () => {
      component.onPageChange({ detail: { current: 2 } } as CustomEvent);

      expect(component.currentPage()).toBe(2);
    });

    it('should default to page 1 when the event has no page info', () => {
      component.currentPage.set(4);
      component.onPageChange({ detail: {} } as CustomEvent);
      expect(component.currentPage()).toBe(1);

      component.currentPage.set(4);
      component.onPageChange({} as CustomEvent);
      expect(component.currentPage()).toBe(1);

      component.currentPage.set(4);
      component.onPageChange(null);
      expect(component.currentPage()).toBe(1);
    });

    it('should discard pending edits on cancel', () => {
      component.toggle(1, 'URE');
      component.onFilterChange('alpha');
      component.currentPage.set(2);

      component.onCancel();

      expect(component.isDirty()).toBeFalse();
      expect(component.filterText()).toBe('');
      expect(component.currentPage()).toBe(1);
    });

    it('should return the grid state to store', () => {
      component.toggle(2, 'URSE');
      component.onFilterChange('a');

      const data = component.getDataToStore();

      expect(data.filterText).toBe('a');
      expect(data.currentPage).toBe(1);
      expect(data.pendingState[2].URSE).toBeTrue();
    });
  });

  describe('restoring stored state', () => {
    it('should ignore an undefined state', () => {
      fixture.detectChanges();

      component.assignDataFromStorage(undefined);

      expect(component['restoreState']).toBeNull();
    });

    it('should hold the state until the facilities load and then apply it', () => {
      component.assignDataFromStorage({
        filterText: 'Gamma',
        currentPage: 2,
        pendingState: { 3: { URE: true, URSE: false } },
      });
      expect(component.filterText()).toBe('');

      fixture.detectChanges();

      expect(component.filterText()).toBe('Gamma');
      expect(component.currentPage()).toBe(2);
      expect(component.isChecked(3, 'URE')).toBeTrue();
      expect(component['restoreState']).toBeNull();
    });

    it('should apply the state immediately once facilities are loaded, keeping saved enablements', () => {
      setupReads(dictResponse(defaultDict), { RuleFavorites: [{ Facility: { OID: 1 } }] }, { RuleFavorites: [] });
      fixture.detectChanges();

      component.assignDataFromStorage({
        pendingState: {
          1: { URE: false, URSE: true },
          99: { URE: true, URSE: true },
          2: null,
        } as never,
      });

      expect(component.isChecked(1, 'URE')).toBeTrue();
      expect(component.isChecked(1, 'URSE')).toBeTrue();
      expect(component.pendingState()[99]).toBeUndefined();
      expect(component.isChecked(2, 'URE')).toBeFalse();
      expect(component.filterText()).toBe('');
      expect(component.currentPage()).toBe(1);
    });

    it('should leave pending state alone when the stored state has none', () => {
      fixture.detectChanges();
      component.toggle(1, 'URE');

      component.assignDataFromStorage({ filterText: '', currentPage: 0 });

      expect(component.isChecked(1, 'URE')).toBeTrue();
    });

    it('should do nothing when applying without a held state', () => {
      fixture.detectChanges();

      component['applyRestoreState']();

      expect(component.filterText()).toBe('');
    });
  });

  describe('onSave', () => {
    const results = (obs: Observable<boolean>): boolean[] => {
      const values: boolean[] = [];
      obs.subscribe((v) => values.push(v));
      return values;
    };

    it('should resolve true without prompting when nothing changed', () => {
      fixture.detectChanges();

      expect(results(component.onSave())).toEqual([true]);
      expect(modalService.show).not.toHaveBeenCalled();
    });

    it('should resolve false when the user cancels the confirmation', () => {
      fixture.detectChanges();
      component.toggle(1, 'URE');
      modalValue = 'Cancel';

      expect(results(component.onSave())).toEqual([false]);
      expect(hcmService.sysRuleFunctionsSet).not.toHaveBeenCalled();
      expect(modalService.show.calls.mostRecent().args[1].ignoreBackdropClick).toBeTrue();
    });

    it('should resolve false when the modal has no content', () => {
      fixture.detectChanges();
      component.toggle(1, 'URE');
      modalHasContent = false;

      expect(results(component.onSave())).toEqual([false]);
    });

    it('should persist both rules with entry functions added for newly enabled facilities', () => {
      setupReads(
        dictResponse(defaultDict),
        {
          RuleFavorites: [
            { Facility: { OID: 1 }, Items: [{ Function: { OID: 116 }, ButtonText: 'kept' }] },
            { Facility: { OID: 2 }, Items: [{ FunctionOID: 116 }] },
          ],
        },
        { RuleFavorites: [{ Facility: { OID: 1 }, Items: [{ FunctionOID: 5 }] }] }
      );
      fixture.detectChanges();
      component.toggle(3, 'URE');
      component.toggle(3, 'URSE');

      expect(results(component.onSave())).toEqual([true]);

      const ureCall = hcmService.sysRuleFunctionsSet.calls.allArgs().find(([rule]) => rule === 'URE');
      const urseCall = hcmService.sysRuleFunctionsSet.calls.allArgs().find(([rule]) => rule === 'URSE');
      const ureFavs = ureCall[1].RuleFavorites;
      expect(ureFavs.map((f) => f.Facility.OID).sort()).toEqual([1, 2, 3]);
      expect(ureFavs.find((f) => f.Facility.OID === 1).Items).toEqual([{ Function: { OID: 116 }, ButtonText: 'kept' }]);
      expect(ureFavs.find((f) => f.Facility.OID === 2).Items).toEqual([{ FunctionOID: 116 }]);
      const newUre = ureFavs.find((f) => f.Facility.OID === 3);
      expect(newUre.WorklistRule).toBe('URE');
      expect(newUre.Facility).toEqual({ OID: 3, Name: 'Gamma Center', Code: 'G' });
      expect(newUre.Items).toEqual([
        jasmine.objectContaining({ FunctionOID: 116, FunctionCode: 'URE', ButtonText: 'Concurrent Review Entry' }),
      ]);

      const urseFavs = urseCall[1].RuleFavorites;
      expect(urseFavs.find((f) => f.Facility.OID === 1).Items).toEqual([
        { FunctionOID: 5 },
        jasmine.objectContaining({ FunctionOID: 464, FunctionCode: 'URSE' }),
      ]);
      expect(urseFavs.find((f) => f.Facility.OID === 3).Items[0].Function).toEqual({
        OID: 464,
        Name: 'Support Services Entry',
        Code: '',
      });

      expect(toastService.successToast).toHaveBeenCalled();
      expect(component.isEnabled(3, 'URE')).toBeTrue();
      expect(component.isDirty()).toBeFalse();
    });

    it('should keep the saved items for the next save', () => {
      fixture.detectChanges();
      component.toggle(1, 'URE');
      results(component.onSave());
      hcmService.sysRuleFunctionsSet.calls.reset();

      component.toggle(2, 'URE');
      results(component.onSave());

      const ureFavs = hcmService.sysRuleFunctionsSet.calls.allArgs().find(([rule]) => rule === 'URE')[1].RuleFavorites;
      expect(ureFavs.find((f) => f.Facility.OID === 1).Items.length).toBe(1);
    });

    it('should toast and resolve false when the save fails', () => {
      fixture.detectChanges();
      component.toggle(1, 'URE');
      hcmService.sysRuleFunctionsSet.and.returnValue(throwError(() => new Error('fail')));

      expect(results(component.onSave())).toEqual([false]);
      expect(toastService.ErrorToast).toHaveBeenCalledWith(
        'Save failed',
        'Unable to save the system rule definitions. Please try again.'
      );
      expect(component.isDirty()).toBeTrue();
    });
  });
});
