import { NO_ERRORS_SCHEMA, SimpleChange, SimpleChanges } from '@angular/core';
import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';
import {
  UntypedFormArray,
  UntypedFormBuilder,
  UntypedFormControl,
  UntypedFormGroup,
  FormsModule,
  ReactiveFormsModule,
} from '@angular/forms';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { Subject, Subscription } from 'rxjs';
import { Utilities } from 'src/cm-core/classes/utilities';
import { PatientService } from 'src/cm-services/public-api';
import { RGInsuranceComponent } from './insurance.component';

describe('RGInsuranceComponent', () => {
  let component: RGInsuranceComponent;
  let fixture: ComponentFixture<RGInsuranceComponent>;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();

  const mockPatientService = {
    getPatient: jasmine.createSpy('getPatient').and.returnValue({
      Info: { PatientOID: 123 },
    }),
  };

  const mockOnHidden = new Subject<void>();
  const mockModalService = {
    show: jasmine.createSpy('show').and.returnValue(new BsModalRef()),
    onHidden: mockOnHidden.asObservable(),
  };

  /** Helper to build a Payer form group matching the payerTemplate shape */
  function buildPayerGroup(overrides: any = {}): UntypedFormGroup {
    return formBuilder.group({
      CoverageOption: overrides.CoverageOption ?? { OID: 0, Name: '', Code: '' },
      DateEffective: overrides.DateEffective ?? '',
      DateOfTermination: overrides.DateOfTermination ?? '',
      GroupID: overrides.GroupID ?? { OID: 0, Name: '', Code: '' },
      Payer: overrides.Payer ?? { OID: 0, Name: '', Code: '' },
      PolicyNumber: overrides.PolicyNumber ?? '',
      ReimbursementType: overrides.ReimbursementType ?? { OID: 0, Name: '', Code: '' },
      RelationshipOfSubscriber: overrides.RelationshipOfSubscriber ?? { OID: 0, Name: '', Code: '' },
      Status: overrides.Status ?? { OID: 0, Name: '', Code: '' },
      Subscriber: overrides.Subscriber ?? '',
      SubscribersSSN: overrides.SubscribersSSN ?? '',
      HiddenSSN: overrides.HiddenSSN ?? '',
    });
  }

  /** Helper to build theForm with a Payer FormArray */
  function buildTheForm(payerGroups: UntypedFormGroup[] = [buildPayerGroup()]): UntypedFormGroup {
    return formBuilder.group({
      Payer: formBuilder.array(payerGroups),
    });
  }

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [RGInsuranceComponent],
      imports: [ReactiveFormsModule, FormsModule],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: PatientService, useValue: mockPatientService },
        { provide: BsModalService, useValue: mockModalService },
        Utilities,
      ],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(RGInsuranceComponent);
    component = fixture.componentInstance;
    component.theModel = {} as any;
    component.theForm = buildTheForm();

    mockPatientService.getPatient.calls.reset();
    mockModalService.show.calls.reset();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // ─── INITIAL STATE ───────────────────────────────────────────────
  describe('INITIAL STATE', () => {
    it('should have correct default property values', () => {
      expect(component.payerErrorMessage).toBe('');
      expect(component.intialNumofRows).toBe(2);
      expect(component.defaultInitialNumofRows).toBe(2);
      expect(component.currentFormGroup).toBeNull();
      expect(component.invalidSSN).toBeFalse();
      expect(component.filteredItems).toEqual([]);
      expect(component.payerTemplate).toBeDefined();
      expect(component.payerTemplate.Payer).toBeDefined();
      expect(component.payerTemplate.Status).toBeDefined();
    });

    it('should accept all @Input bindings', () => {
      const mockDict = { LookupKey: 'test', Results: { Dict: [] } } as any;

      component.relationship = mockDict;
      component.insPayer = mockDict;
      component.insStatus = mockDict;
      component.insGroupId = mockDict;
      component.insReimbType = mockDict;
      component.insCoverageOpt = mockDict;
      component.isInsuranceTabBtnClicked = true;
      component.isInsuranceDependentGridExpanded = true;

      expect(component.relationship).toEqual(mockDict);
      expect(component.insPayer).toEqual(mockDict);
      expect(component.insStatus).toEqual(mockDict);
      expect(component.insGroupId).toEqual(mockDict);
      expect(component.insReimbType).toEqual(mockDict);
      expect(component.insCoverageOpt).toEqual(mockDict);
      expect(component.isInsuranceTabBtnClicked).toBeTrue();
      expect(component.isInsuranceDependentGridExpanded).toBeTrue();
    });

    it('should have working @Output EventEmitters', () => {
      let toggleValue: any;
      let gridValue: any;
      component.toggleViewMoreLessBtn.subscribe((v) => (toggleValue = v));
      component.insuranceDependentGridClicked.subscribe((v) => (gridValue = v));

      component.toggleViewMoreLessBtn.emit(true);
      component.insuranceDependentGridClicked.emit(false);

      expect(toggleValue).toBeTrue();
      expect(gridValue).toBeFalse();
    });
  });

  // ─── ngOnInit ────────────────────────────────────────────────────
  describe('ngOnInit', () => {
    it('should call setCurrentRow(0) and updateFilteredList, setting currentFormGroup', () => {
      const setCurrentRowSpy = spyOn(component, 'setCurrentRow').and.callThrough();
      const updateFilteredListSpy = spyOn(component, 'updateFilteredList').and.callFake(() => {});

      component.ngOnInit();

      expect(setCurrentRowSpy).toHaveBeenCalledWith(0);
      expect(updateFilteredListSpy).toHaveBeenCalled();
      expect(component.currentFormGroup).toBeDefined();
    });
  });

  // ─── ngOnChanges ─────────────────────────────────────────────────
  describe('ngOnChanges', () => {
    let manageDisabledSpy: jasmine.Spy;

    beforeEach(() => {
      manageDisabledSpy = spyOn(component, 'manageDisabledDGridControls').and.callFake(() => {});
    });

    it('should call manageDisabledDGridControls when isInquiry changes', () => {
      const changes: SimpleChanges = {
        isInquiry: new SimpleChange(false, true, false),
      };
      component.ngOnChanges(changes);
      expect(manageDisabledSpy).toHaveBeenCalled();
    });

    it('should not call manageDisabledDGridControls when no relevant changes', () => {
      component.ngOnChanges({});
      expect(manageDisabledSpy).not.toHaveBeenCalled();
    });

    it('should call errorCheck when submittedInvalid changes and currentFormGroup exists', () => {
      component.currentFormGroup = buildPayerGroup();
      const errorCheckSpy = spyOn(component, 'errorCheck').and.callFake(() => {});

      component.ngOnChanges({
        submittedInvalid: new SimpleChange(false, true, false),
      });

      expect(errorCheckSpy).toHaveBeenCalledWith(component.currentFormGroup, component.payerTemplate);
    });

    it('should not call errorCheck when submittedInvalid changes but currentFormGroup is null', () => {
      component.currentFormGroup = null;
      const errorCheckSpy = spyOn(component, 'errorCheck').and.callFake(() => {});

      component.ngOnChanges({
        submittedInvalid: new SimpleChange(false, true, false),
      });

      expect(errorCheckSpy).not.toHaveBeenCalled();
    });

    it('should call manageDisabledDGridControls when isLoading changes from true to false', () => {
      component.ngOnChanges({
        isLoading: new SimpleChange(true, false, false),
      });
      expect(manageDisabledSpy).toHaveBeenCalled();
    });

    it('should not call manageDisabledDGridControls when isLoading changes from false to true', () => {
      component.ngOnChanges({
        isLoading: new SimpleChange(false, true, false),
      });
      expect(manageDisabledSpy).not.toHaveBeenCalled();
    });
  });

  // ─── ngOnDestroy ─────────────────────────────────────────────────
  describe('ngOnDestroy', () => {
    it('should unsubscribe changesSub and hide bsModalRef when both exist', () => {
      component.changesSub = new Subscription();
      component.bsModalRef = new BsModalRef();
      const unsubSpy = spyOn(component.changesSub, 'unsubscribe').and.callThrough();
      const hideSpy = spyOn(component.bsModalRef, 'hide').and.callFake(() => {});

      component.ngOnDestroy();

      expect(unsubSpy).toHaveBeenCalled();
      expect(hideSpy).toHaveBeenCalled();
    });

    it('should not throw when changesSub and bsModalRef are undefined', () => {
      component.changesSub = undefined;
      component.bsModalRef = undefined;
      expect(() => component.ngOnDestroy()).not.toThrow();
    });

    it('should unsubscribe changesSub only when bsModalRef is undefined', () => {
      component.changesSub = new Subscription();
      component.bsModalRef = undefined;
      const unsubSpy = spyOn(component.changesSub, 'unsubscribe').and.callThrough();

      component.ngOnDestroy();

      expect(unsubSpy).toHaveBeenCalled();
    });

    it('should hide bsModalRef only when changesSub is undefined', () => {
      component.changesSub = undefined;
      component.bsModalRef = new BsModalRef();
      const hideSpy = spyOn(component.bsModalRef, 'hide').and.callFake(() => {});

      component.ngOnDestroy();

      expect(hideSpy).toHaveBeenCalled();
    });
  });

  // ─── onPayerChanges ──────────────────────────────────────────────
  describe('onPayerChanges', () => {
    it('should subscribe to Payer valueChanges and call manageDisabledDGridControls on change', () => {
      const manageSpy = spyOn(component, 'manageDisabledDGridControls').and.callFake(() => {});

      component.onPayerChanges();

      expect(component.changesSub).toBeDefined();
      expect(component.changesSub instanceof Subscription).toBeTrue();

      // Trigger a value change on the Payer form array
      const payerArray = component.theForm.get('Payer') as UntypedFormArray;
      const firstGroup = payerArray.at(0) as UntypedFormGroup;
      firstGroup.get('PolicyNumber').setValue('test');

      expect(manageSpy).toHaveBeenCalled();
    });
  });

  // ─── manageDisabledDGridControls ─────────────────────────────────
  describe('manageDisabledDGridControls', () => {
    it('should call disableControl 6 times for all dependent fields when currentFormGroup exists', () => {
      component.currentFormGroup = buildPayerGroup();
      component.isInquiry = false;
      const disableSpy = spyOn(component, 'disableControl').and.callFake(() => {});

      component.manageDisabledDGridControls();

      expect(disableSpy).toHaveBeenCalledTimes(6);
    });

    it('should not call disableControl when currentFormGroup is null', () => {
      component.currentFormGroup = null;
      const disableSpy = spyOn(component, 'disableControl').and.callFake(() => {});

      component.manageDisabledDGridControls();

      expect(disableSpy).not.toHaveBeenCalled();
    });

    it('should pass false as dgridActive when isInquiry is true', () => {
      component.currentFormGroup = buildPayerGroup({ Payer: { OID: 1, Name: 'Test', Code: 'T' } });
      component.isInquiry = true;
      const disableSpy = spyOn(component, 'disableControl').and.callFake(() => {});

      component.manageDisabledDGridControls();

      expect(disableSpy).toHaveBeenCalledTimes(6);
      for (const call of disableSpy.calls.all()) {
        expect(call.args[1]).toBeFalse();
      }
    });
  });

  // ─── getRowDetailLabel ───────────────────────────────────────────
  describe('getRowDetailLabel', () => {
    it('should return "Details for ..." when Payer has no Name', () => {
      component.theForm = buildTheForm([buildPayerGroup()]);
      component.currentRow = 0;

      expect(component.getRowDetailLabel()).toBe('Details for ...');
    });

    it('should return "Details for <name>" when Payer has a Name', () => {
      component.theForm = buildTheForm([
        buildPayerGroup({ Payer: { OID: 1, Name: 'Aetna', Code: 'AET' } }),
      ]);
      component.currentRow = 0;

      expect(component.getRowDetailLabel()).toBe('Details for Aetna');
    });

    it('should return empty string when currentRow index is out of bounds', () => {
      component.theForm = buildTheForm([buildPayerGroup()]);
      component.currentRow = 5;

      expect(component.getRowDetailLabel()).toBe('');
    });
  });

  // ─── setCurrentRow ───────────────────────────────────────────────
  describe('setCurrentRow', () => {
    it('should set currentRow, currentFormGroup and call manageDisabledDGridControls', () => {
      component.theForm = buildTheForm([buildPayerGroup(), buildPayerGroup()]);
      const manageSpy = spyOn(component, 'manageDisabledDGridControls').and.callFake(() => {});

      component.setCurrentRow(1);

      expect(component.currentRow).toBe(1);
      expect(component.currentFormGroup).toBeDefined();
      expect(manageSpy).toHaveBeenCalled();
    });

    it('should set currentFormGroup to undefined when index is out of bounds', () => {
      component.theForm = buildTheForm([buildPayerGroup()]);
      spyOn(component, 'manageDisabledDGridControls').and.callFake(() => {});

      component.setCurrentRow(10);

      expect(component.currentFormGroup).toBeUndefined();
    });
  });

  // ─── errorCheck ──────────────────────────────────────────────────
  describe('errorCheck', () => {
    it('should call fillLastItem and set payerErrorMessage to empty when no errors', () => {
      const payerGroup = buildPayerGroup();
      component.theForm = buildTheForm([payerGroup]);
      component.submittedInvalid = false;
      const fillLastItemSpy = spyOn(component, 'fillLastItem').and.callFake(() => {});

      component.errorCheck(payerGroup, component.payerTemplate);

      expect(fillLastItemSpy).toHaveBeenCalledWith(payerGroup, component.payerTemplate);
      expect(component.payerErrorMessage).toBe('');
    });

    it('should set payerErrorMessage for conditionallyRequired Payer error', () => {
      const payerGroup = buildPayerGroup();
      component.theForm = buildTheForm([payerGroup]);
      component.submittedInvalid = true;
      spyOn(component, 'fillLastItem').and.callFake(() => {});

      const payerArray = component.theForm.get('Payer') as UntypedFormArray;
      // Set error after updateValueAndValidity would run - use setValidators approach
      spyOn(payerArray.at(0).get('Payer'), 'updateValueAndValidity').and.callFake(function () {
        this.setErrors({ conditionallyRequired: true });
      });

      component.errorCheck(payerGroup, component.payerTemplate);

      expect(component.payerErrorMessage).toBe('Payer is required when the row has data.');
    });

    it('should set payerErrorMessage for conditionallyRequired Status error', () => {
      const payerGroup = buildPayerGroup();
      component.theForm = buildTheForm([payerGroup]);
      component.submittedInvalid = true;
      spyOn(component, 'fillLastItem').and.callFake(() => {});

      const payerArray = component.theForm.get('Payer') as UntypedFormArray;
      spyOn(payerArray.at(0).get('Status'), 'updateValueAndValidity').and.callFake(function () {
        this.setErrors({ conditionallyRequired: true });
      });

      component.errorCheck(payerGroup, component.payerTemplate);

      expect(component.payerErrorMessage).toBe('Status is required when the row has data.');
    });

    it('should set payerErrorMessage for conditionalGridFieldValueRequired error', () => {
      const payerGroup = buildPayerGroup();
      component.theForm = buildTheForm([payerGroup]);
      component.submittedInvalid = true;
      spyOn(component, 'fillLastItem').and.callFake(() => {});

      const payerArray = component.theForm.get('Payer') as UntypedFormArray;
      payerArray.setValidators(() => ({ conditionalGridFieldValueRequired: true }));
      payerArray.updateValueAndValidity();

      component.errorCheck(payerGroup, component.payerTemplate);

      expect(component.payerErrorMessage).toBe('Select a Principal Payer.');
    });

    it('should set payerErrorMessage for duplicate PRINCIPAL payer', () => {
      const payerGroup = buildPayerGroup();
      component.theForm = buildTheForm([payerGroup]);
      component.submittedInvalid = false;
      spyOn(component, 'fillLastItem').and.callFake(() => {});

      const payerArray = component.theForm.get('Payer') as UntypedFormArray;
      payerArray.setValidators(() => ({ noGridFieldValueDuplicate: true, value: 'PRINCIPAL' }));
      payerArray.updateValueAndValidity();

      component.errorCheck(payerGroup, component.payerTemplate);

      expect(component.payerErrorMessage).toBe('Only one principal payer permitted.');
    });

    it('should set payerErrorMessage for duplicate SECONDARY payer', () => {
      const payerGroup = buildPayerGroup();
      component.theForm = buildTheForm([payerGroup]);
      component.submittedInvalid = false;
      spyOn(component, 'fillLastItem').and.callFake(() => {});

      const payerArray = component.theForm.get('Payer') as UntypedFormArray;
      payerArray.setValidators(() => ({ noGridFieldValueDuplicate: true, value: 'SECONDARY' }));
      payerArray.updateValueAndValidity();

      component.errorCheck(payerGroup, component.payerTemplate);

      expect(component.payerErrorMessage).toBe('Only one secondary payer permitted.');
    });

    it('should set payerErrorMessage for dateBeforeEvent on DateOfTermination', () => {
      const payerGroup = buildPayerGroup();
      component.theForm = buildTheForm([payerGroup]);
      component.submittedInvalid = false;
      spyOn(component, 'fillLastItem').and.callFake(() => {});

      const payerArray = component.theForm.get('Payer') as UntypedFormArray;
      payerArray.at(0).get('DateOfTermination').setValidators(() => ({ dateBeforeEvent: true }));
      payerArray.at(0).get('DateOfTermination').updateValueAndValidity();

      component.errorCheck(payerGroup, component.payerTemplate);

      expect(component.payerErrorMessage).toBe('Termination Date must be after Effective Date.');
    });

    it('should set payerErrorMessage when DateEffective has a hasError match', () => {
      const payerGroup = buildPayerGroup();
      component.theForm = buildTheForm([payerGroup]);
      component.submittedInvalid = true;
      spyOn(component, 'fillLastItem').and.callFake(() => {});

      const payerArray = component.theForm.get('Payer') as UntypedFormArray;
      const dateEffective = payerArray.at(0).get('DateEffective');

      spyOn(component, 'hasError').and.callFake((control) => control === dateEffective);
      spyOn(component, 'validationError').and.returnValue('Invalid date');

      component.errorCheck(payerGroup, component.payerTemplate);

      expect(component.payerErrorMessage).toBe('Invalid date');
    });

    it('should set payerErrorMessage when DateOfTermination has a hasError match', () => {
      const payerGroup = buildPayerGroup();
      component.theForm = buildTheForm([payerGroup]);
      component.submittedInvalid = true;
      spyOn(component, 'fillLastItem').and.callFake(() => {});

      const payerArray = component.theForm.get('Payer') as UntypedFormArray;
      const dateOfTermination = payerArray.at(0).get('DateOfTermination');

      let callCount = 0;
      spyOn(component, 'hasError').and.callFake((control) => {
        callCount++;
        return callCount === 2 && control === dateOfTermination;
      });
      spyOn(component, 'validationError').and.returnValue('Termination date invalid');

      component.errorCheck(payerGroup, component.payerTemplate);

      expect(component.payerErrorMessage).toBe('Termination date invalid');
    });
  });

  // ─── setInsuranceTabGridLength ───────────────────────────────────
  describe('setInsuranceTabGridLength', () => {
    it('should set insuranceGridLength from Payer array length', () => {
      component.theForm = buildTheForm([buildPayerGroup(), buildPayerGroup(), buildPayerGroup()]);

      component.setInsuranceTabGridLength();

      expect(component.insuranceGridLength).toBe(3);
    });

    it('should emit toggleViewMoreLessBtn and reset isInsuranceTabBtnClicked when btn clicked and grid equals intialNumofRows', () => {
      component.theForm = buildTheForm([buildPayerGroup(), buildPayerGroup()]);
      component.isInsuranceTabBtnClicked = true;
      component.intialNumofRows = 2;
      const emitSpy = spyOn(component.toggleViewMoreLessBtn, 'emit');

      component.setInsuranceTabGridLength();

      expect(component.isInsuranceTabBtnClicked).toBeFalse();
      expect(emitSpy).toHaveBeenCalledWith(false);
    });

    it('should not emit when isInsuranceTabBtnClicked is false', () => {
      component.theForm = buildTheForm([buildPayerGroup(), buildPayerGroup()]);
      component.isInsuranceTabBtnClicked = false;
      component.intialNumofRows = 2;
      const emitSpy = spyOn(component.toggleViewMoreLessBtn, 'emit');

      component.setInsuranceTabGridLength();

      expect(emitSpy).not.toHaveBeenCalled();
    });

    it('should not emit when insuranceGridLength does not equal intialNumofRows', () => {
      component.theForm = buildTheForm([buildPayerGroup(), buildPayerGroup(), buildPayerGroup()]);
      component.isInsuranceTabBtnClicked = true;
      component.intialNumofRows = 2;
      const emitSpy = spyOn(component.toggleViewMoreLessBtn, 'emit');

      component.setInsuranceTabGridLength();

      expect(emitSpy).not.toHaveBeenCalled();
    });

    it('should update intialNumofRows via getResizeInitialRows', () => {
      component.theForm = buildTheForm([buildPayerGroup(), buildPayerGroup(), buildPayerGroup()]);
      component.isInsuranceDependentGridExpanded = true;
      component.defaultInitialNumofRows = 2;
      component['getResizeInitialRows'] = jasmine.createSpy('getResizeInitialRows').and.returnValue(5);

      component.setInsuranceTabGridLength();

      expect(component['getResizeInitialRows']).toHaveBeenCalledWith(true, 2, 3);
      expect(component.intialNumofRows).toBe(5);
    });
  });

  // ─── checkForValidDate ───────────────────────────────────────────
  describe('checkForValidDate', () => {
    it('should update validity on both date controls and call errorCheck', () => {
      const item = buildPayerGroup();
      const errorCheckSpy = spyOn(component, 'errorCheck').and.callFake(() => {});
      const updateTermSpy = spyOn(item.get('DateOfTermination'), 'updateValueAndValidity').and.callThrough();
      const updateEffSpy = spyOn(item.get('DateEffective'), 'updateValueAndValidity').and.callThrough();

      component.checkForValidDate(item);

      expect(updateTermSpy).toHaveBeenCalled();
      expect(updateEffSpy).toHaveBeenCalled();
      expect(errorCheckSpy).toHaveBeenCalledWith(item, component.payerTemplate);
    });
  });

  // ─── checkForValidSSN ────────────────────────────────────────────
  describe('checkForValidSSN', () => {
    it('should set invalidSSN to true when SubscribersSSN is invalid', () => {
      const payerGroup = buildPayerGroup();
      component.theForm = buildTheForm([payerGroup]);
      component.currentRow = 0;
      payerGroup.get('SubscribersSSN').setErrors({ ssnInvalid: true });

      component.checkForValidSSN();

      expect(component.invalidSSN).toBeTrue();
    });

    it('should set invalidSSN to false when SubscribersSSN is valid', () => {
      const payerGroup = buildPayerGroup();
      component.theForm = buildTheForm([payerGroup]);
      component.currentRow = 0;
      payerGroup.get('SubscribersSSN').setErrors(null);

      component.checkForValidSSN();

      expect(component.invalidSSN).toBeFalse();
    });
  });

  // ─── ShowPayerInfo ───────────────────────────────────────────────
  describe('ShowPayerInfo', () => {
    it('should call modalService.show with correct options and set bsModalRef', () => {
      const control = new UntypedFormControl({ OID: 1, Name: 'Test Payer', Code: 'TP' });
      const getModalOptionsSpy = spyOn(Utilities, 'getModalOptions').and.returnValue({ class: 'payer-info' } as any);
      const modalRef = new BsModalRef();
      (modalRef as any).content = { formclosed: true };
      mockModalService.show.and.returnValue(modalRef);

      component.ShowPayerInfo(control);

      expect(mockPatientService.getPatient).toHaveBeenCalled();
      expect(getModalOptionsSpy).toHaveBeenCalledWith(
        {
          dictionaryEntry: control.value,
          purpose: 'Payer',
          patientOID: 123,
        },
        'payer-info'
      );
      expect(mockModalService.show).toHaveBeenCalled();
      expect(component.bsModalRef).toBeDefined();
    });
  });

  // ─── updateFilteredList ──────────────────────────────────────────
  describe('updateFilteredList', () => {
    it('should reset filteredItems to empty when no principal/secondary statuses', () => {
      component.filteredItems = [{ OID: 1, Name: 'Old', Code: 'O' } as any];
      component.theForm = buildTheForm([buildPayerGroup()]);

      component.updateFilteredList();

      expect(component.filteredItems).toEqual([]);
    });

    it('should add principal and secondary statuses to filteredItems', () => {
      const group1 = buildPayerGroup({
        Payer: { OID: 1, Name: 'Payer1', Code: 'P1' },
        Status: { OID: 1, Name: 'Principal', Code: 'PR' },
      });
      const group2 = buildPayerGroup({
        Payer: { OID: 2, Name: 'Payer2', Code: 'P2' },
        Status: { OID: 2, Name: 'Secondary', Code: 'SC' },
      });
      component.theForm = buildTheForm([group1, group2]);

      component.updateFilteredList();

      expect(component.filteredItems.length).toBe(2);
      expect(component.filteredItems[0].Name).toBe('Principal');
      expect(component.filteredItems[1].Name).toBe('Secondary');
    });

    it('should not add non-principal/secondary statuses to filteredItems', () => {
      const payerGroup = buildPayerGroup({
        Payer: { OID: 1, Name: 'TestPayer', Code: 'TP' },
        Status: { OID: 3, Name: 'Tertiary', Code: 'T' },
      });
      component.theForm = buildTheForm([payerGroup]);

      component.updateFilteredList();

      expect(component.filteredItems.length).toBe(0);
    });

    it('should handle empty Payer form array', () => {
      component.theForm = formBuilder.group({
        Payer: formBuilder.array([]),
      });

      component.updateFilteredList();

      expect(component.filteredItems).toEqual([]);
    });
  });

  // ─── toggleViewMoreLessButton ────────────────────────────────────
  describe('toggleViewMoreLessButton', () => {
    it('should toggle isInsuranceTabBtnClicked from false to true and emit', () => {
      component.isInsuranceTabBtnClicked = false;
      const emitSpy = spyOn(component.toggleViewMoreLessBtn, 'emit');

      component.toggleViewMoreLessButton();

      expect(component.isInsuranceTabBtnClicked).toBeTrue();
      expect(emitSpy).toHaveBeenCalledWith(true);
    });

    it('should toggle isInsuranceTabBtnClicked from true to false and emit', () => {
      component.isInsuranceTabBtnClicked = true;
      const emitSpy = spyOn(component.toggleViewMoreLessBtn, 'emit');

      component.toggleViewMoreLessButton();

      expect(component.isInsuranceTabBtnClicked).toBeFalse();
      expect(emitSpy).toHaveBeenCalledWith(false);
    });
  });

  // ─── toggleExpandCollapseBtn ─────────────────────────────────────
  describe('toggleExpandCollapseBtn', () => {
    it('should toggle isInsuranceDependentGridExpanded, emit, and update intialNumofRows', () => {
      component.isInsuranceDependentGridExpanded = false;
      component.defaultInitialNumofRows = 2;
      component.insuranceGridLength = 5;
      const emitSpy = spyOn(component.insuranceDependentGridClicked, 'emit');
      component['getResizeInitialRows'] = jasmine.createSpy('getResizeInitialRows').and.returnValue(5);

      component.toggleExpandCollapseBtn();

      expect(component.isInsuranceDependentGridExpanded).toBeTrue();
      expect(emitSpy).toHaveBeenCalledWith(true);
      expect(component['getResizeInitialRows']).toHaveBeenCalledWith(true, 2, 5);
      expect(component.intialNumofRows).toBe(5);
    });

    it('should toggle from true to false', () => {
      component.isInsuranceDependentGridExpanded = true;
      component.insuranceGridLength = 5;
      const emitSpy = spyOn(component.insuranceDependentGridClicked, 'emit');
      component['getResizeInitialRows'] = jasmine.createSpy('getResizeInitialRows').and.returnValue(2);

      component.toggleExpandCollapseBtn();

      expect(component.isInsuranceDependentGridExpanded).toBeFalse();
      expect(emitSpy).toHaveBeenCalledWith(false);
    });
  });

  // ─── getReimbursementFieldData ───────────────────────────────────
  describe('getReimbursementFieldData', () => {
    it('should return ReimbursementType Name when it has a value', () => {
      component.currentFormGroup = buildPayerGroup({
        ReimbursementType: { OID: 1, Name: 'HMO', Code: 'H' },
      });

      expect(component.getReimbursementFieldData()).toBe('HMO');
    });

    it('should return empty string when ReimbursementType Name is empty', () => {
      component.currentFormGroup = buildPayerGroup({
        ReimbursementType: { OID: 0, Name: '', Code: '' },
      });

      expect(component.getReimbursementFieldData()).toBe('');
    });

    it('should return undefined when ReimbursementType value is null', () => {
      component.currentFormGroup = buildPayerGroup();
      component.currentFormGroup.get('ReimbursementType').setValue(null);

      expect(component.getReimbursementFieldData()).toBeUndefined();
    });
  });
});
