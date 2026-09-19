import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DatePipe } from '@angular/common';
import { EventEmitter, NO_ERRORS_SCHEMA } from '@angular/core';
import { ReactiveFormsModule, UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { InfectionControl, InfectionControlResult, MidasFunctions } from 'projects/cm-midas-api';
import { AuthenticationService } from 'src/cm-services/public-api';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

import { InfectionMicrobiologyResultsComponent, MicroResultRowVM } from './microbiology-results.component';

describe('InfectionMicrobiologyResultsComponent', () => {
  let component: InfectionMicrobiologyResultsComponent;
  let fixture: ComponentFixture<InfectionMicrobiologyResultsComponent>;
  let mockModalService: jasmine.SpyObj<BsModalService> & { onHide: EventEmitter<void> };
  let mockRouter: jasmine.SpyObj<Router>;
  let mockAuthService: jasmine.SpyObj<AuthenticationService>;
  let mockToastService: jasmine.SpyObj<ToastNotificationService>;
  let fb: UntypedFormBuilder;

  /** Builds an association row; only the fields the component reads are populated. */
  const makeResult = (overrides: Partial<InfectionControlResult> = {}): InfectionControlResult =>
    ({
      OID: 1,
      Attached: false,
      LastImportDate: '',
      LastImportTime: '',
      LastImportUser: null,
      Result: {
        OID: 100,
        ResultID: 'R-1',
        LastUpdateDate: '01/10/2026',
        LastUpdateTime: '10:00 AM',
      },
      ...overrides,
    }) as InfectionControlResult;

  const makeModel = (results: InfectionControlResult[], OID = 55): InfectionControl =>
    ({ OID, Results: results }) as InfectionControl;

  beforeEach(async () => {
    mockModalService = jasmine.createSpyObj<BsModalService>('BsModalService', [
      'show',
      'hide',
    ]) as jasmine.SpyObj<BsModalService> & { onHide: EventEmitter<void> };
    mockModalService.onHide = new EventEmitter<void>();
    mockModalService.show.and.returnValue({ content: { value: 'Yes' } } as never);

    mockRouter = jasmine.createSpyObj<Router>('Router', ['navigate']);
    mockAuthService = jasmine.createSpyObj<AuthenticationService>('AuthenticationService', [
      'getUser',
      'hasFunctionOrWorklistFunctionSecurity',
    ]);
    mockAuthService.getUser.and.returnValue({ OID: 7, Code: 'U7', Name: 'Test User' } as never);
    mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);

    mockToastService = jasmine.createSpyObj<ToastNotificationService>('ToastNotificationService', ['genericToast']);

    await TestBed.configureTestingModule({
      imports: [InfectionMicrobiologyResultsComponent, ReactiveFormsModule],
      providers: [
        { provide: BsModalService, useValue: mockModalService },
        { provide: Router, useValue: mockRouter },
        { provide: AuthenticationService, useValue: mockAuthService },
        { provide: ToastNotificationService, useValue: mockToastService },
        UntypedFormBuilder,
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(InfectionMicrobiologyResultsComponent, {
        set: {
          template: '',
          // The component imports CmCoreModule, which calls ModalModule.forRoot() and therefore
          // provides its own BsModalService in the component's injector — that shadows the TestBed-root
          // provider above. Registering the mock as a component-level provider puts it in the node
          // injector, which resolves first, so `inject(BsModalService)` picks up the spy. DatePipe is
          // restored here because `set` replaces the component's own providers array wholesale.
          providers: [DatePipe, { provide: BsModalService, useValue: mockModalService }],
        },
      })
      .compileComponents();

    fixture = TestBed.createComponent(InfectionMicrobiologyResultsComponent);
    component = fixture.componentInstance;
    fb = TestBed.inject(UntypedFormBuilder);
  });

  describe('component creation', () => {
    it('should create the component', () => {
      expect(component).toBeTruthy();
    });

    it('should start with no rows', () => {
      expect(component.rows()).toEqual([]);
    });

    it('should start with no selected row', () => {
      expect(component.selectedRow()).toBeNull();
    });

    it('should expose the empty grid message', () => {
      expect(component.emptyMessage).toBe('No reports have been added.');
    });

    it('should default encounterOID to zero', () => {
      expect(component.encounterOID()).toBe(0);
    });

    it('should default patientOID to zero', () => {
      expect(component.patientOID()).toBe(0);
    });

    it('should expose the importResult output', () => {
      expect(component.importResult).toBeDefined();
    });

    it('should expose the unattachResult output', () => {
      expect(component.unattachResult).toBeDefined();
    });
  });

  describe('input signals', () => {
    it('should update encounterOID', () => {
      fixture.componentRef.setInput('encounterOID', 900);

      expect(component.encounterOID()).toBe(900);
    });

    it('should update patientOID', () => {
      fixture.componentRef.setInput('patientOID', 800);

      expect(component.patientOID()).toBe(800);
    });
  });

  describe('ngOnInit / buildRows', () => {
    it('should build one row per result', () => {
      component.theModel = makeModel([makeResult({ OID: 1 }), makeResult({ OID: 2 })]);

      component.ngOnInit();

      expect(component.rows().length).toBe(2);
    });

    it('should keep the source result object on each row', () => {
      const result = makeResult();

      component.theModel = makeModel([result]);
      component.ngOnInit();

      expect(component.rows()[0].result).toBe(result);
    });

    it('should build an Attached control per row', () => {
      component.theModel = makeModel([makeResult()]);

      component.ngOnInit();

      expect(component.rows()[0].group).toBeInstanceOf(UntypedFormGroup);
      expect(component.rows()[0].group.controls.Attached).toBeDefined();
    });

    it('should seed Attached from the result', () => {
      component.theModel = makeModel([makeResult({ Attached: true })]);

      component.ngOnInit();

      expect(component.rows()[0].group.controls.Attached.value).toBeTrue();
    });

    it('should coerce a missing Attached to false', () => {
      component.theModel = makeModel([makeResult({ Attached: undefined })]);

      component.ngOnInit();

      expect(component.rows()[0].group.controls.Attached.value).toBeFalse();
    });

    it('should build no rows when theModel is undefined', () => {
      component.ngOnInit();

      expect(component.rows()).toEqual([]);
    });

    it('should build no rows when Results is undefined', () => {
      component.theModel = makeModel(undefined);

      component.ngOnInit();

      expect(component.rows()).toEqual([]);
    });

    it('should build no rows when Results is empty', () => {
      component.theModel = makeModel([]);

      component.ngOnInit();

      expect(component.rows()).toEqual([]);
    });

    it('should clear the selected row when rebuilding', () => {
      component.theModel = makeModel([makeResult()]);
      component.ngOnInit();
      component.onRowSelect(component.rows()[0]);

      expect(component.selectedRow()).not.toBeNull();

      component.ngOnInit();

      expect(component.selectedRow()).toBeNull();
    });

    it('should register each row subscription for teardown', () => {
      component.theModel = makeModel([makeResult(), makeResult({ OID: 2 })]);

      component.ngOnInit();

      expect(() => component['subSink'].unsubscribe()).not.toThrow();
    });
  });

  describe('ngOnChanges', () => {
    it('should rebuild rows when theModel changes after the first change', () => {
      component.theModel = makeModel([makeResult()]);
      component.ngOnInit();

      component.theModel = makeModel([makeResult({ OID: 1 }), makeResult({ OID: 2 })]);
      component.ngOnChanges({
        theModel: { firstChange: false, currentValue: component.theModel, previousValue: null, isFirstChange: () => false },
      });

      expect(component.rows().length).toBe(2);
    });

    it('should not rebuild rows on the first change', () => {
      component.theModel = makeModel([makeResult(), makeResult({ OID: 2 })]);

      component.ngOnChanges({
        theModel: { firstChange: true, currentValue: component.theModel, previousValue: null, isFirstChange: () => true },
      });

      expect(component.rows()).toEqual([]);
    });

    it('should rebuild rows when isInquiry changes', () => {
      component.theModel = makeModel([makeResult()]);

      component.ngOnChanges({
        isInquiry: { firstChange: false, currentValue: true, previousValue: false, isFirstChange: () => false },
      });

      expect(component.rows().length).toBe(1);
    });

    it('should handle an empty changes object', () => {
      expect(() => component.ngOnChanges({})).not.toThrow();
      expect(component.rows()).toEqual([]);
    });
  });

  /** The host mutates `theModel.Results` in place when Microbiology's "Create Infection Episode" action
   *  auto-attaches and imports the source result (`applyMicrobiologyPrefill()`), so the `theModel`
   *  reference is unchanged and `resultsRevision` is the only signal this tab gets. */
  describe('ngOnChanges — resultsRevision (host mutated Results in place)', () => {
    const bumpRevision = () =>
      component.ngOnChanges({
        resultsRevision: { firstChange: false, currentValue: 1, previousValue: 0, isFirstChange: () => false },
      });

    it('should rebuild rows when resultsRevision changes after the first change', () => {
      component.theModel = makeModel([makeResult({ OID: 1 })]);
      component.ngOnInit();

      component.theModel.Results.push(makeResult({ OID: 2 }));
      bumpRevision();

      expect(component.rows().length).toBe(2);
    });

    it('should not rebuild rows on the first change', () => {
      component.theModel = makeModel([makeResult()]);

      component.ngOnChanges({
        resultsRevision: { firstChange: true, currentValue: 0, previousValue: undefined, isFirstChange: () => true },
      });

      expect(component.rows()).toEqual([]);
    });

    it('should re-seed the Attach checkbox from a result the host attached in place', () => {
      const result = makeResult({ OID: 1, Attached: false });

      component.theModel = makeModel([result]);
      component.ngOnInit();
      expect(component.rows()[0].group.controls.Attached.value).toBeFalse();

      // What applyMicrobiologyPrefill() does: mutate the SAME record the row is already holding.
      result.Attached = true;
      result.LastImportDate = '9/1/2026';
      bumpRevision();

      expect(component.rows()[0].group.controls.Attached.value).toBeTrue();
    });

    it('should re-sort so the host-attached result leads the grid', () => {
      const older = makeResult({ OID: 1, Result: { OID: 100, LastUpdateDate: '01/01/2026' } as never });
      const attached = makeResult({ OID: 2, Result: { OID: 200, LastUpdateDate: '12/01/2025' } as never });

      component.theModel = makeModel([older, attached]);
      component.ngOnInit();
      expect(component.rows()[0].result.OID).toBe(1);

      attached.Attached = true;
      bumpRevision();

      expect(component.rows()[0].result.OID).toBe(2);
    });

    it('should not re-confirm or clear the import when re-seeding an attached row', () => {
      const result = makeResult({ OID: 1, Attached: true, LastImportDate: '9/1/2026' });
      const openMessageSpy = spyOn(component, 'openMessage').and.callThrough();

      component.theModel = makeModel([result]);
      component.ngOnInit();
      bumpRevision();

      // Seeding uses the control's initial value, not setValue(), so no valueChanges fires and the
      // un-attach confirmation cannot be triggered by a rebuild.
      expect(openMessageSpy).not.toHaveBeenCalled();
      expect(result.Attached).toBeTrue();
      expect(result.LastImportDate).toBe('9/1/2026');
    });
  });

  describe('ngOnDestroy', () => {
    it('should unsubscribe row subscriptions', () => {
      component.theModel = makeModel([makeResult()]);
      component.ngOnInit();

      const unsubscribeSpy = spyOn(component['subSink'], 'unsubscribe');

      component.ngOnDestroy();

      expect(unsubscribeSpy).toHaveBeenCalled();
    });

    it('should not throw when destroyed before init', () => {
      expect(() => component.ngOnDestroy()).not.toThrow();
    });

    it('should stop reacting to Attach changes after destroy', () => {
      const result = makeResult({ Attached: false });

      component.theModel = makeModel([result]);
      component.ngOnInit();

      const row = component.rows()[0];

      component.ngOnDestroy();
      row.group.controls.Attached.setValue(true);

      expect(result.Attached).toBeFalse();
    });
  });

  describe('sortRows', () => {
    it('should list attached rows before unattached rows', () => {
      component.theModel = makeModel([
        makeResult({ OID: 1, Attached: false }),
        makeResult({ OID: 2, Attached: true }),
      ]);

      component.ngOnInit();

      expect(component.rows().map((r) => r.result.OID)).toEqual([2, 1]);
    });

    it('should order unattached rows by last update descending', () => {
      component.theModel = makeModel([
        makeResult({ OID: 1, Result: { LastUpdateDate: '01/10/2026', LastUpdateTime: '10:00 AM' } as never }),
        makeResult({ OID: 2, Result: { LastUpdateDate: '01/20/2026', LastUpdateTime: '10:00 AM' } as never }),
      ]);

      component.ngOnInit();

      expect(component.rows().map((r) => r.result.OID)).toEqual([2, 1]);
    });

    it('should combine the date and time when ordering', () => {
      component.theModel = makeModel([
        makeResult({ OID: 1, Result: { LastUpdateDate: '01/10/2026', LastUpdateTime: '9:00 AM' } as never }),
        makeResult({ OID: 2, Result: { LastUpdateDate: '01/10/2026', LastUpdateTime: '5:00 PM' } as never }),
      ]);

      component.ngOnInit();

      expect(component.rows().map((r) => r.result.OID)).toEqual([2, 1]);
    });

    it('should order on the date alone when no time is present', () => {
      component.theModel = makeModel([
        makeResult({ OID: 1, Result: { LastUpdateDate: '01/10/2026' } as never }),
        makeResult({ OID: 2, Result: { LastUpdateDate: '01/20/2026' } as never }),
      ]);

      component.ngOnInit();

      expect(component.rows().map((r) => r.result.OID)).toEqual([2, 1]);
    });

    it('should sink rows with no last update date to the bottom', () => {
      component.theModel = makeModel([
        makeResult({ OID: 1, Result: {} as never }),
        makeResult({ OID: 2, Result: { LastUpdateDate: '01/20/2026' } as never }),
      ]);

      component.ngOnInit();

      expect(component.rows().map((r) => r.result.OID)).toEqual([2, 1]);
    });

    it('should sink rows with no Result at all to the bottom', () => {
      component.theModel = makeModel([
        makeResult({ OID: 1, Result: undefined }),
        makeResult({ OID: 2, Result: { LastUpdateDate: '01/20/2026' } as never }),
      ]);

      component.ngOnInit();

      expect(component.rows().map((r) => r.result.OID)).toEqual([2, 1]);
    });

    it('should sink rows with an unparseable last update date to the bottom', () => {
      component.theModel = makeModel([
        makeResult({ OID: 1, Result: { LastUpdateDate: 'garbage' } as never }),
        makeResult({ OID: 2, Result: { LastUpdateDate: '01/20/2026' } as never }),
      ]);

      component.ngOnInit();

      expect(component.rows().map((r) => r.result.OID)).toEqual([2, 1]);
    });

    it('should keep attachment ahead of recency', () => {
      component.theModel = makeModel([
        makeResult({ OID: 1, Attached: false, Result: { LastUpdateDate: '12/31/2026' } as never }),
        makeResult({ OID: 2, Attached: true, Result: { LastUpdateDate: '01/01/2020' } as never }),
      ]);

      component.ngOnInit();

      expect(component.rows().map((r) => r.result.OID)).toEqual([2, 1]);
    });

    it('should re-sort when a row is attached', () => {
      component.theModel = makeModel([
        makeResult({ OID: 1, Attached: false }),
        makeResult({ OID: 2, Attached: false }),
      ]);
      component.ngOnInit();

      const second = component.rows().find((r) => r.result.OID === 2);

      second.group.controls.Attached.setValue(true);

      expect(component.rows()[0].result.OID).toBe(2);
    });
  });

  describe('onAttachChange — checking the box', () => {
    let result: InfectionControlResult;
    let row: MicroResultRowVM;

    beforeEach(() => {
      result = makeResult({ Attached: false });
      component.theModel = makeModel([result]);
      component.ngOnInit();
      row = component.rows()[0];
    });

    it('should mark the result attached', () => {
      row.group.controls.Attached.setValue(true);

      expect(result.Attached).toBeTrue();
    });

    it('should not open a confirmation when checking', () => {
      row.group.controls.Attached.setValue(true);

      expect(mockModalService.show).not.toHaveBeenCalled();
    });

    it('should not emit unattachResult when checking', () => {
      const emitted: InfectionControlResult[] = [];

      component.unattachResult.subscribe((r) => emitted.push(r));
      row.group.controls.Attached.setValue(true);

      expect(emitted).toEqual([]);
    });

    it('should select the row when attaching', () => {
      // The Attach `<td>` stops its click from reaching `p-table`'s row-selection handler (so a
      // re-check of an already-selected row can no longer bounce PrimeNG's single-selection toggle
      // off), so `onAttachChange` now selects the row itself rather than relying on that click bubble.
      row.group.controls.Attached.setValue(true);

      expect(component.selectedRow()).toBe(row);
    });
  });

  describe('onAttachChange — unchecking the box', () => {
    let result: InfectionControlResult;
    let row: MicroResultRowVM;

    beforeEach(() => {
      result = makeResult({
        Attached: true,
        LastImportDate: '01/01/2026',
        LastImportTime: '9:00 AM',
        LastImportUser: { OID: 3, Code: '', Name: 'Prior' } as never,
      });
      component.theModel = makeModel([result]);
      component.ngOnInit();
      row = component.rows()[0];
    });

    it('should open a confirmation modal', () => {
      row.group.controls.Attached.setValue(false);

      expect(mockModalService.show).toHaveBeenCalledTimes(1);
    });

    it('should not change the result before the modal is answered', () => {
      row.group.controls.Attached.setValue(false);

      expect(result.Attached).toBeTrue();
    });

    it('should detach the result when the user confirms', () => {
      mockModalService.show.and.returnValue({ content: { value: 'Yes' } } as never);

      row.group.controls.Attached.setValue(false);
      mockModalService.onHide.emit();

      expect(result.Attached).toBeFalse();
    });

    it('should clear the last import stamp when the user confirms', () => {
      mockModalService.show.and.returnValue({ content: { value: 'Yes' } } as never);

      row.group.controls.Attached.setValue(false);
      mockModalService.onHide.emit();

      expect(result.LastImportDate).toBe('');
      expect(result.LastImportTime).toBe('');
      expect(result.LastImportUser).toBeNull();
    });

    it('should emit unattachResult when the user confirms', () => {
      const emitted: InfectionControlResult[] = [];

      component.unattachResult.subscribe((r) => emitted.push(r));
      mockModalService.show.and.returnValue({ content: { value: 'Yes' } } as never);

      row.group.controls.Attached.setValue(false);
      mockModalService.onHide.emit();

      expect(emitted).toEqual([result]);
    });

    it('should leave the checkbox unchecked when the user confirms', () => {
      mockModalService.show.and.returnValue({ content: { value: 'Yes' } } as never);

      row.group.controls.Attached.setValue(false);
      mockModalService.onHide.emit();

      expect(row.group.controls.Attached.value).toBeFalse();
    });

    it('should re-check the box when the user declines', () => {
      mockModalService.show.and.returnValue({ content: { value: 'No' } } as never);

      row.group.controls.Attached.setValue(false);
      mockModalService.onHide.emit();

      expect(row.group.controls.Attached.value).toBeTrue();
    });

    it('should keep the result attached when the user declines', () => {
      mockModalService.show.and.returnValue({ content: { value: 'No' } } as never);

      row.group.controls.Attached.setValue(false);
      mockModalService.onHide.emit();

      expect(result.Attached).toBeTrue();
    });

    it('should keep the row selected when the user declines', () => {
      // The re-check uses emitEvent: false, so onAttachChange's checked-branch never re-runs — the
      // decline branch has to select the row itself instead.
      mockModalService.show.and.returnValue({ content: { value: 'No' } } as never);

      row.group.controls.Attached.setValue(false);
      mockModalService.onHide.emit();

      expect(component.selectedRow()).toBe(row);
    });

    it('should not emit unattachResult when the user declines', () => {
      const emitted: InfectionControlResult[] = [];

      component.unattachResult.subscribe((r) => emitted.push(r));
      mockModalService.show.and.returnValue({ content: { value: 'No' } } as never);

      row.group.controls.Attached.setValue(false);
      mockModalService.onHide.emit();

      expect(emitted).toEqual([]);
    });

    it('should re-check the box without re-triggering the confirmation', () => {
      // The re-check uses emitEvent: false, so declining must not open a second modal.
      mockModalService.show.and.returnValue({ content: { value: 'No' } } as never);

      row.group.controls.Attached.setValue(false);
      mockModalService.onHide.emit();

      expect(mockModalService.show).toHaveBeenCalledTimes(1);
    });

    it('should treat a missing modal content as a decline', () => {
      mockModalService.show.and.returnValue({} as never);

      row.group.controls.Attached.setValue(false);
      mockModalService.onHide.emit();

      expect(result.Attached).toBeTrue();
      expect(row.group.controls.Attached.value).toBeTrue();
    });

    it('should treat a missing modal reference as a decline', () => {
      mockModalService.show.and.returnValue(undefined as never);

      row.group.controls.Attached.setValue(false);
      mockModalService.onHide.emit();

      expect(result.Attached).toBeTrue();
      expect(row.group.controls.Attached.value).toBeTrue();
    });

    it('should only act on the first hide event', () => {
      const emitted: InfectionControlResult[] = [];

      component.unattachResult.subscribe((r) => emitted.push(r));
      mockModalService.show.and.returnValue({ content: { value: 'Yes' } } as never);

      row.group.controls.Attached.setValue(false);
      mockModalService.onHide.emit();
      mockModalService.onHide.emit();

      expect(emitted.length).toBe(1);
    });

    it('should re-sort after a confirmed detach', () => {
      const other = makeResult({ OID: 2, Attached: false, Result: { LastUpdateDate: '01/01/2020' } as never });

      component.theModel = makeModel([result, other]);
      component.ngOnInit();

      const attachedRow = component.rows().find((r) => r.result.OID === 1);

      mockModalService.show.and.returnValue({ content: { value: 'Yes' } } as never);
      attachedRow.group.controls.Attached.setValue(false);
      mockModalService.onHide.emit();

      expect(component.rows().every((r) => !r.result.Attached)).toBeTrue();
    });
  });

  describe('onAttachChange — unchecking a result that was never imported', () => {
    let result: InfectionControlResult;
    let row: MicroResultRowVM;

    beforeEach(() => {
      // Attached but never imported: no LastImportDate stamp, so there is no imported data to warn about.
      result = makeResult({ Attached: true });
      component.theModel = makeModel([result]);
      component.ngOnInit();
      row = component.rows()[0];
    });

    it('should not open a confirmation modal', () => {
      row.group.controls.Attached.setValue(false);

      expect(mockModalService.show).not.toHaveBeenCalled();
    });

    it('should detach the result immediately', () => {
      row.group.controls.Attached.setValue(false);

      expect(result.Attached).toBeFalse();
    });

    it('should leave the checkbox unchecked', () => {
      row.group.controls.Attached.setValue(false);

      expect(row.group.controls.Attached.value).toBeFalse();
    });

    it('should not emit unattachResult', () => {
      const emitted: InfectionControlResult[] = [];

      component.unattachResult.subscribe((r) => emitted.push(r));
      row.group.controls.Attached.setValue(false);

      expect(emitted).toEqual([]);
    });

    it('should not confirm when attaching and then un-attaching without importing', () => {
      const unimported = makeResult({ OID: 2, Attached: false });

      component.theModel = makeModel([unimported]);
      component.ngOnInit();

      const target = component.rows()[0];

      target.group.controls.Attached.setValue(true);
      target.group.controls.Attached.setValue(false);

      expect(mockModalService.show).not.toHaveBeenCalled();
      expect(unimported.Attached).toBeFalse();
    });

    it('should re-sort after the silent detach', () => {
      const other = makeResult({ OID: 2, Attached: false, Result: { LastUpdateDate: '12/31/2026' } as never });

      component.theModel = makeModel([result, other]);
      component.ngOnInit();

      const attachedRow = component.rows().find((r) => r.result.OID === 1);

      attachedRow.group.controls.Attached.setValue(false);

      expect(component.rows().map((r) => r.result.OID)).toEqual([2, 1]);
    });

    it('should still confirm once the result has been imported', () => {
      result.LastImportDate = '01/01/2026';

      row.group.controls.Attached.setValue(false);

      expect(mockModalService.show).toHaveBeenCalledTimes(1);
    });
  });

  describe('onAttachChange — unsaved-changes tracking', () => {
    // `Attached` lives on theModel, not on a form control, so the tab has to mark theForm dirty itself:
    // the host's unsaved-changes prompt and pill isDirty state both read theForm.dirty.
    let result: InfectionControlResult;
    let row: MicroResultRowVM;

    const initRow = (overrides: Partial<InfectionControlResult> = {}) => {
      result = makeResult(overrides);
      component.theForm = fb.group({});
      component.theModel = makeModel([result]);
      component.ngOnInit();
      row = component.rows()[0];
    };

    it('should start with a pristine form', () => {
      initRow();

      expect(component.theForm.dirty).toBeFalse();
    });

    it('should mark the form dirty when a result is attached', () => {
      initRow({ Attached: false });

      row.group.controls.Attached.setValue(true);

      expect(component.theForm.dirty).toBeTrue();
    });

    it('should mark the form dirty when an un-imported result is un-attached', () => {
      initRow({ Attached: true });

      row.group.controls.Attached.setValue(false);

      expect(component.theForm.dirty).toBeTrue();
    });

    it('should mark the form dirty when an imported result is un-attached', () => {
      initRow({ Attached: true, LastImportDate: '01/01/2026' });
      mockModalService.show.and.returnValue({ content: { value: 'Yes' } } as never);

      row.group.controls.Attached.setValue(false);
      mockModalService.onHide.emit();

      expect(component.theForm.dirty).toBeTrue();
    });

    it('should leave the form pristine when the user declines the un-attach', () => {
      initRow({ Attached: true, LastImportDate: '01/01/2026' });
      mockModalService.show.and.returnValue({ content: { value: 'No' } } as never);

      row.group.controls.Attached.setValue(false);
      mockModalService.onHide.emit();

      expect(component.theForm.dirty).toBeFalse();
    });
  });

  describe('followRow — keeping the toggled row in view', () => {
    // The template is stubbed out in this suite, so a minimal table stands in for the rendered p-table.
    let rowEls: HTMLTableRowElement[];

    const renderTable = (rowCount: number, headerHeight = 32) => {
      const table = document.createElement('table');
      const thead = document.createElement('thead');
      const tbody = document.createElement('tbody');

      Object.defineProperty(thead, 'offsetHeight', { value: headerHeight, configurable: true });
      rowEls = Array.from({ length: rowCount }, () => document.createElement('tr'));
      rowEls.forEach((tr) => {
        tr.scrollIntoView = jasmine.createSpy('scrollIntoView');
        tbody.appendChild(tr);
      });
      table.append(thead, tbody);
      (component as never as { host: { nativeElement: HTMLElement } }).host.nativeElement.appendChild(table);
    };

    const followRow = (row: MicroResultRowVM) =>
      (component as never as { followRow: (r: MicroResultRowVM) => void }).followRow(row);

    beforeEach(() => {
      component.theModel = makeModel([
        makeResult({ OID: 1, Attached: false, Result: { LastUpdateDate: '01/20/2026' } as never }),
        makeResult({ OID: 2, Attached: false, Result: { LastUpdateDate: '01/10/2026' } as never }),
      ]);
      component.ngOnInit();
    });

    it('should scroll the row at its post-sort index', () => {
      // Attaching OID 2 lifts it from index 1 to index 0, so the FIRST <tr> is the one to follow.
      const row = component.rows().find((r) => r.result.OID === 2);

      row.result.Attached = true;
      component.theModel.Results[1].Attached = true;
      renderTable(2);
      // Re-sort so rows() order matches what the DOM would render.
      component.ngOnChanges({ theModel: { firstChange: false } as never });
      const attached = component.rows().find((r) => r.result.OID === 2);

      followRow(attached);

      expect(component.rows().indexOf(attached)).toBe(0);
      expect(rowEls[0].scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' });
      expect(rowEls[1].scrollIntoView).not.toHaveBeenCalled();
    });

    it('should offset the scroll by the sticky header height', () => {
      renderTable(2, 41);

      followRow(component.rows()[0]);

      expect(rowEls[0].style.scrollMarginTop).toBe('41px');
    });

    it('should not throw when the row is no longer in the grid', () => {
      const orphan = component.rows()[0];

      renderTable(2);
      component.theModel = makeModel([]);
      component.ngOnChanges({ theModel: { firstChange: false } as never });

      expect(() => followRow(orphan)).not.toThrow();
      expect(rowEls[0].scrollIntoView).not.toHaveBeenCalled();
    });

    it('should not throw when the table has not rendered the row yet', () => {
      renderTable(0);

      expect(() => followRow(component.rows()[0])).not.toThrow();
    });

    it('should not throw when there is no table at all', () => {
      expect(() => followRow(component.rows()[0])).not.toThrow();
    });

    it('should fall back to a zero offset when the grid renders no header', () => {
      // `renderTable` always builds a <thead>; without one there is no sticky header to clear, and the
      // `?? 0` fallback is what keeps scroll-margin a valid length instead of `undefinedpx`.
      const table = document.createElement('table');
      const tbody = document.createElement('tbody');
      const tr = document.createElement('tr');

      tr.scrollIntoView = jasmine.createSpy('scrollIntoView');
      tbody.appendChild(tr);
      table.appendChild(tbody);
      (component as never as { host: { nativeElement: HTMLElement } }).host.nativeElement.appendChild(table);

      followRow(component.rows()[0]);

      expect(tr.style.scrollMarginTop).toBe('0px');
      expect(tr.scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' });
    });
  });

  /** `onAttachChange` cannot follow the row inline: `sortRows()` has only just updated the `rows()`
   *  signal, so the re-ordered <tr>s do not exist yet. The follow is handed to `afterNextRender`
   *  instead — the suites above drive `followRow` directly, so the deferred hop is exercised here. */
  describe('scrollRowIntoView — deferring the follow to the next render', () => {
    let followRowSpy: jasmine.Spy;

    const stubFollowRow = () =>
      spyOn(component as never as { followRow: (r: MicroResultRowVM) => void }, 'followRow');

    beforeEach(() => {
      component.theForm = fb.group({});
    });

    it('should not follow the row while the re-sort is still un-rendered', () => {
      component.theModel = makeModel([makeResult({ Attached: false })]);
      component.ngOnInit();
      followRowSpy = stubFollowRow();

      component.rows()[0].group.controls.Attached.setValue(true);

      expect(followRowSpy).not.toHaveBeenCalled();
    });

    it('should follow the row on the next render after an attach', () => {
      component.theModel = makeModel([makeResult({ Attached: false })]);
      component.ngOnInit();
      followRowSpy = stubFollowRow();

      const row = component.rows()[0];

      row.group.controls.Attached.setValue(true);
      TestBed.tick();

      expect(followRowSpy).toHaveBeenCalledOnceWith(row);
    });

    it('should follow the row on the next render after an un-imported un-attach', () => {
      component.theModel = makeModel([makeResult({ Attached: true })]);
      component.ngOnInit();
      followRowSpy = stubFollowRow();

      const row = component.rows()[0];

      row.group.controls.Attached.setValue(false);
      TestBed.tick();

      expect(followRowSpy).toHaveBeenCalledOnceWith(row);
    });

    it('should follow the row on the next render after a confirmed un-attach', () => {
      component.theModel = makeModel([makeResult({ Attached: true, LastImportDate: '01/01/2026' })]);
      component.ngOnInit();
      followRowSpy = stubFollowRow();
      mockModalService.show.and.returnValue({ content: { value: 'Yes' } } as never);

      const row = component.rows()[0];

      row.group.controls.Attached.setValue(false);
      mockModalService.onHide.emit();
      TestBed.tick();

      expect(followRowSpy).toHaveBeenCalledOnceWith(row);
    });

    it('should not follow the row when the un-attach is declined', () => {
      component.theModel = makeModel([makeResult({ Attached: true, LastImportDate: '01/01/2026' })]);
      component.ngOnInit();
      followRowSpy = stubFollowRow();
      mockModalService.show.and.returnValue({ content: { value: 'No' } } as never);

      component.rows()[0].group.controls.Attached.setValue(false);
      mockModalService.onHide.emit();
      TestBed.tick();

      expect(followRowSpy).not.toHaveBeenCalled();
    });
  });

  describe('canImportRow', () => {
    let row: MicroResultRowVM;

    beforeEach(() => {
      component.theModel = makeModel([makeResult({ Attached: true })]);
      component.ngOnInit();
      row = component.rows()[0];
    });

    it('should allow import for an attached row in entry mode', () => {
      component.isInquiry = false;

      expect(component.canImportRow(row)).toBeTrue();
    });

    it('should block import in inquiry mode', () => {
      component.isInquiry = true;

      expect(component.canImportRow(row)).toBeFalse();
    });

    it('should block import for an unattached row', () => {
      component.isInquiry = false;
      row.group.controls.Attached.setValue(false, { emitEvent: false });

      expect(component.canImportRow(row)).toBeFalse();
    });

    it('should block import when no row is supplied', () => {
      component.isInquiry = false;

      expect(component.canImportRow(null)).toBeFalse();
    });

    it('should block import for an undefined row', () => {
      component.isInquiry = false;

      expect(component.canImportRow(undefined)).toBeFalse();
    });
  });

  describe('canImportSelected', () => {
    beforeEach(() => {
      component.theModel = makeModel([makeResult({ Attached: true })]);
      component.ngOnInit();
      component.isInquiry = false;
    });

    it('should be false when nothing is selected', () => {
      expect(component.canImportSelected()).toBeFalse();
    });

    it('should be true for a selected attached row in entry mode', () => {
      component.onRowSelect(component.rows()[0]);

      expect(component.canImportSelected()).toBeTrue();
    });

    it('should be false for a selected unattached row', () => {
      const row = component.rows()[0];

      row.group.controls.Attached.setValue(false, { emitEvent: false });
      component.onRowSelect(row);

      expect(component.canImportSelected()).toBeFalse();
    });

    it('should be false in inquiry mode', () => {
      component.isInquiry = true;
      component.onRowSelect(component.rows()[0]);

      expect(component.canImportSelected()).toBeFalse();
    });

    it('should follow a live value change on the already-selected row with no fresh onRowSelect call', () => {
      // Regression for the stale-`computed()` defect: `canImportSelected` must re-evaluate fresh on
      // every read rather than memoizing on `selectedRow` alone, since `Attached` can change value
      // without `selectedRow`'s own reference ever changing.
      const row = component.rows()[0];

      component.onRowSelect(row);
      expect(component.canImportSelected()).toBeTrue();

      row.group.controls.Attached.setValue(false, { emitEvent: false });
      expect(component.canImportSelected()).toBeFalse();

      row.group.controls.Attached.setValue(true, { emitEvent: false });
      expect(component.canImportSelected()).toBeTrue();
    });
  });

  describe('regression — Import button after an unattach-with-confirmation', () => {
    it('should re-enable Import when the same row is re-attached, with no fresh row selection in between', () => {
      // Full repro: attach -> import -> uncheck (confirm Yes) -> re-check the SAME row. The user never
      // re-selects the row for the re-check, so this only passes if `onAttachChange` re-selects it
      // itself (the click-bubble selection removed by the Attach `<td>`'s `stopPropagation` fix) AND
      // `canImportSelected` re-evaluates fresh instead of returning a stale cached value.
      const result = makeResult({ Attached: true, LastImportDate: '01/01/2026', LastImportTime: '9:00 AM' });

      component.theModel = makeModel([result]);
      component.isInquiry = false;
      component.ngOnInit();

      const row = component.rows()[0];

      component.onRowSelect(row);
      expect(component.canImportSelected()).toBeTrue();

      mockModalService.show.and.returnValue({ content: { value: 'Yes' } } as never);
      row.group.controls.Attached.setValue(false);
      mockModalService.onHide.emit();
      expect(component.canImportSelected()).toBeFalse();

      row.group.controls.Attached.setValue(true);

      expect(component.canImportSelected()).toBeTrue();
    });
  });

  describe('onRowSelect', () => {
    it('should track the selected row', () => {
      component.theModel = makeModel([makeResult()]);
      component.ngOnInit();

      const row = component.rows()[0];

      component.onRowSelect(row);

      expect(component.selectedRow()).toBe(row);
    });

    it('should replace a previously selected row', () => {
      component.theModel = makeModel([makeResult({ OID: 1 }), makeResult({ OID: 2 })]);
      component.ngOnInit();

      component.onRowSelect(component.rows()[0]);
      component.onRowSelect(component.rows()[1]);

      expect(component.selectedRow()).toBe(component.rows()[1]);
    });
  });

  describe('onImportClick', () => {
    let result: InfectionControlResult;
    let row: MicroResultRowVM;

    beforeEach(() => {
      jasmine.clock().install();
      jasmine.clock().mockDate(new Date(2026, 7, 24, 14, 5, 0));

      result = makeResult({ Attached: true });
      component.theModel = makeModel([result]);
      component.isInquiry = false;
      component.ngOnInit();
      row = component.rows()[0];
    });

    afterEach(() => {
      jasmine.clock().uninstall();
    });

    it('should stamp the import date', () => {
      component.onImportClick(row);

      expect(result.LastImportDate).toBe('08/24/2026');
    });

    it('should stamp the import time', () => {
      component.onImportClick(row);

      expect(result.LastImportTime).toBe('2:05 PM');
    });

    it('should stamp the importing user', () => {
      component.onImportClick(row);

      expect(result.LastImportUser).toEqual({ OID: 7, Code: '', Name: 'Test User' } as never);
    });

    it('should fall back to a zero OID and blank name when there is no user', () => {
      mockAuthService.getUser.and.returnValue(null as never);

      component.onImportClick(row);

      expect(result.LastImportUser).toEqual({ OID: 0, Code: '', Name: '' } as never);
    });

    it('should fall back for a user missing OID and Name', () => {
      mockAuthService.getUser.and.returnValue({ Code: 'U' } as never);

      component.onImportClick(row);

      expect(result.LastImportUser).toEqual({ OID: 0, Code: '', Name: '' } as never);
    });

    it('should emit importResult with the stamped association', () => {
      const emitted: InfectionControlResult[] = [];

      component.importResult.subscribe((r) => emitted.push(r));
      component.onImportClick(row);

      expect(emitted).toEqual([result]);
    });

    it('should stamp the same object the host will save', () => {
      component.onImportClick(row);

      expect(component.theModel.Results[0].LastImportDate).toBe('08/24/2026');
    });

    it('should do nothing for a null row', () => {
      const emitted: InfectionControlResult[] = [];

      component.importResult.subscribe((r) => emitted.push(r));
      component.onImportClick(null);

      expect(emitted).toEqual([]);
      expect(result.LastImportDate).toBe('');
    });

    it('should do nothing in inquiry mode', () => {
      const emitted: InfectionControlResult[] = [];

      component.isInquiry = true;
      component.importResult.subscribe((r) => emitted.push(r));
      component.onImportClick(row);

      expect(emitted).toEqual([]);
      expect(result.LastImportDate).toBe('');
    });

    it('should do nothing for an unattached row', () => {
      const emitted: InfectionControlResult[] = [];

      row.group.controls.Attached.setValue(false, { emitEvent: false });
      component.importResult.subscribe((r) => emitted.push(r));
      component.onImportClick(row);

      expect(emitted).toEqual([]);
      expect(result.LastImportDate).toBe('');
    });

    it('should not read the user when the row cannot be imported', () => {
      component.onImportClick(null);

      expect(mockAuthService.getUser).not.toHaveBeenCalled();
    });
  });

  describe('onMoreClick', () => {
    let row: MicroResultRowVM;

    beforeEach(() => {
      component.theModel = makeModel([makeResult()]);
      component.theForm = fb.group({ AnyField: [''] });
      component.functionCode = MidasFunctions.IE;
      component.isInquiry = false;
      fixture.componentRef.setInput('encounterOID', 900);
      fixture.componentRef.setInput('patientOID', 800);
      component.ngOnInit();
      row = component.rows()[0];
    });

    it('should navigate to the microbiology result editor', () => {
      component.onMoreClick(row);

      expect(mockRouter.navigate).toHaveBeenCalledWith(
        ['/microbiology/microresult', MidasFunctions.MICE, 900, 800, 1],
        { queryParams: { host: MidasFunctions.IE } }
      );
    });

    it('should target MICE when the user has microbiology entry access', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);

      component.onMoreClick(row);

      expect(mockRouter.navigate.calls.mostRecent().args[0][1]).toBe(MidasFunctions.MICE);
    });

    it('should target MICI when the user lacks microbiology entry access', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);

      component.onMoreClick(row);

      expect(mockRouter.navigate.calls.mostRecent().args[0][1]).toBe(MidasFunctions.MICI);
    });

    it('should target MICI when the host tab is read-only', () => {
      component.isInquiry = true;

      component.onMoreClick(row);

      expect(mockRouter.navigate.calls.mostRecent().args[0][1]).toBe(MidasFunctions.MICI);
    });

    it('should check MICE access without the worklist fallback', () => {
      component.onMoreClick(row);

      expect(mockAuthService.hasFunctionOrWorklistFunctionSecurity).toHaveBeenCalledWith(
        MidasFunctions.MICE,
        true,
        false
      );
    });

    it('should navigate in inquiry mode even with a dirty form', () => {
      component.isInquiry = true;
      component.theForm.markAsDirty();

      component.onMoreClick(row);

      expect(mockRouter.navigate).toHaveBeenCalled();
      expect(mockToastService.genericToast).not.toHaveBeenCalled();
    });

    it('should block navigation when the form is dirty', () => {
      component.theForm.markAsDirty();

      component.onMoreClick(row);

      expect(mockRouter.navigate).not.toHaveBeenCalled();
    });

    it('should warn the user when the form is dirty', () => {
      component.theForm.markAsDirty();

      component.onMoreClick(row);

      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'Save Required',
        'Save the form before opening the microbiology result.',
        'warning'
      );
    });

    // User Fields edits never reach `theForm` — they live on the host's deferred UserFieldsComponent —
    // so the host passes its combined state down or this guard misses them entirely.
    it('should block navigation when only the User Fields tab is dirty', () => {
      fixture.componentRef.setInput('hasUnsavedChanges', true);

      component.onMoreClick(row);

      expect(component.theForm.dirty).toBeFalse();
      expect(mockRouter.navigate).not.toHaveBeenCalled();
    });

    it('should warn the user when only the User Fields tab is dirty', () => {
      fixture.componentRef.setInput('hasUnsavedChanges', true);

      component.onMoreClick(row);

      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'Save Required',
        'Save the form before opening the microbiology result.',
        'warning'
      );
    });

    it('should navigate in inquiry mode even when the host reports unsaved changes', () => {
      component.isInquiry = true;
      fixture.componentRef.setInput('hasUnsavedChanges', true);

      component.onMoreClick(row);

      expect(mockRouter.navigate).toHaveBeenCalled();
      expect(mockToastService.genericToast).not.toHaveBeenCalled();
    });

    it('should navigate when the host reports no unsaved changes', () => {
      fixture.componentRef.setInput('hasUnsavedChanges', false);

      component.onMoreClick(row);

      expect(mockRouter.navigate).toHaveBeenCalled();
    });

    it('should block navigation when the event has not been saved yet', () => {
      component.theModel = makeModel([makeResult()], 0);

      component.onMoreClick(row);

      expect(mockRouter.navigate).not.toHaveBeenCalled();
      expect(mockToastService.genericToast).toHaveBeenCalled();
    });

    it('should block navigation when theModel is missing', () => {
      component.theModel = undefined;

      component.onMoreClick(row);

      expect(mockRouter.navigate).not.toHaveBeenCalled();
    });

    it('should navigate when theForm is missing but the event is saved', () => {
      component.theForm = null;

      component.onMoreClick(row);

      expect(mockRouter.navigate).toHaveBeenCalled();
    });

    it('should carry the association OID', () => {
      component.onMoreClick(row);

      expect(mockRouter.navigate.calls.mostRecent().args[0][4]).toBe(1);
    });

    it('should fall back to the microbiology result OID when the association has none', () => {
      const orphan = makeResult({ OID: undefined, Result: { OID: 321 } as never });

      component.theModel = makeModel([orphan]);
      component.ngOnInit();

      component.onMoreClick(component.rows()[0]);

      expect(mockRouter.navigate.calls.mostRecent().args[0][4]).toBe(321);
    });

    it('should fall back to zero when neither OID is present', () => {
      const orphan = makeResult({ OID: undefined, Result: undefined });

      component.theModel = makeModel([orphan]);
      component.ngOnInit();

      component.onMoreClick(component.rows()[0]);

      expect(mockRouter.navigate.calls.mostRecent().args[0][4]).toBe(0);
    });

    it('should keep an association OID of zero rather than reading the result OID', () => {
      // `??` not `||` — 0 is a real OID, so it is kept instead of falling back to Result.OID.
      const zeroOID = makeResult({ OID: 0, Result: { OID: 654 } as never });

      component.theModel = makeModel([zeroOID]);
      component.ngOnInit();

      component.onMoreClick(component.rows()[0]);

      expect(mockRouter.navigate.calls.mostRecent().args[0][4]).toBe(0);
    });

    it('should pass the host function code as a query param', () => {
      component.functionCode = MidasFunctions.II;

      component.onMoreClick(row);

      expect(mockRouter.navigate.calls.mostRecent().args[1]).toEqual({
        queryParams: { host: MidasFunctions.II },
      });
    });

    it('should carry the current encounter and patient OIDs', () => {
      fixture.componentRef.setInput('encounterOID', 111);
      fixture.componentRef.setInput('patientOID', 222);

      component.onMoreClick(row);

      const args = mockRouter.navigate.calls.mostRecent().args[0];

      expect(args[2]).toBe(111);
      expect(args[3]).toBe(222);
    });
  });

  describe('displayValue', () => {
    const rowFor = (result: Partial<InfectionControlResult>): MicroResultRowVM =>
      ({ result, group: null }) as MicroResultRowVM;

    it('should render the diagnostic test name', () => {
      const row = rowFor({ Result: { DiagnosticTest: { OID: 1, Code: '', Name: 'Culture' } } as never });

      expect(component.displayValue(row, 'Test')).toBe('Culture');
    });

    it('should dash a missing diagnostic test', () => {
      expect(component.displayValue(rowFor({ Result: {} as never }), 'Test')).toBe('—');
    });

    it('should dash an empty diagnostic test name', () => {
      const row = rowFor({ Result: { DiagnosticTest: { OID: 1, Code: '', Name: '' } } as never });

      expect(component.displayValue(row, 'Test')).toBe('—');
    });

    it('should render the culture source name', () => {
      const row = rowFor({ Result: { CultureSource: { OID: 1, Code: '', Name: 'Blood' } } as never });

      expect(component.displayValue(row, 'Source')).toBe('Blood');
    });

    it('should dash a missing culture source', () => {
      expect(component.displayValue(rowFor({ Result: {} as never }), 'Source')).toBe('—');
    });

    it('should render the review status name', () => {
      const row = rowFor({ Result: { ResultReviewStatus: { OID: 1, Code: '', Name: 'Reviewed' } } as never });

      expect(component.displayValue(row, 'ReviewStatus')).toBe('Reviewed');
    });

    it('should dash a missing review status', () => {
      expect(component.displayValue(rowFor({ Result: {} as never }), 'ReviewStatus')).toBe('—');
    });

    it('should dash an unknown column', () => {
      const row = rowFor({ Result: { DiagnosticTest: { OID: 1, Code: '', Name: 'Culture' } } as never });

      expect(component.displayValue(row, 'Unknown' as never)).toBe('—');
    });

    it('should dash every column when Result is missing', () => {
      const row = rowFor({ Result: undefined });

      expect(component.displayValue(row, 'Test')).toBe('—');
      expect(component.displayValue(row, 'Source')).toBe('—');
      expect(component.displayValue(row, 'ReviewStatus')).toBe('—');
    });

    it('should dash every column when the row has no result', () => {
      const row = { result: undefined, group: null } as MicroResultRowVM;

      expect(component.displayValue(row, 'Test')).toBe('—');
      expect(component.displayValue(row, 'Source')).toBe('—');
      expect(component.displayValue(row, 'ReviewStatus')).toBe('—');
    });
  });
});
