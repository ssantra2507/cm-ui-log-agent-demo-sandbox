import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import {
  ReactiveFormsModule,
  UntypedFormArray,
  UntypedFormGroup,
  UntypedFormControl,
  Validators,
} from '@angular/forms';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { of, Subject } from 'rxjs';
import { ManualEntryTabComponent } from './manual-entry-tab.component';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { CoreService, DictionaryService } from 'src/cm-services/public-api';
import { IndicatorProfileService } from 'projects/cm-midas-api';

fdescribe('ManualEntryTabComponent', () => {
  let component: ManualEntryTabComponent;
  let fixture: ComponentFixture<ManualEntryTabComponent>;
  let modalServiceMock: jasmine.SpyObj<BsModalService>;
  let onHiddenSubject: Subject<void>;

  function createForm(): UntypedFormGroup {
    return new UntypedFormGroup({
      indicator: new UntypedFormControl('', Validators.required),
      startMonth: new UntypedFormControl('1/2026', Validators.required),
      facility: new UntypedFormControl(''),
      selectAllFacilitiesCheckBox: new UntypedFormControl(false),
    });
  }

  function setValidForm(): void {
    component.theForm.patchValue({
      indicator: { OID: 1, Name: 'Test Indicator', Code: 'TI' },
      startMonth: '1/2026',
      facility: { OID: 10, Name: 'Test Facility', Code: 'TF' },
      selectAllFacilitiesCheckBox: false,
    });
  }

  beforeEach(async () => {
    onHiddenSubject = new Subject<void>();
    modalServiceMock = jasmine.createSpyObj('BsModalService', ['show']);
    modalServiceMock.show.and.returnValue({
      onHidden: onHiddenSubject.asObservable(),
      content: { value: '' },
    } as unknown as BsModalRef);

    const indicatorProfileServiceMock = {
      getIndicatorIsEmpHealthWorkCompRule: jasmine
        .createSpy('getIndicatorIsEmpHealthWorkCompRule')
        .and.returnValue(of(false)),
    };

    await TestBed.configureTestingModule({
      imports: [ManualEntryTabComponent, ReactiveFormsModule],
      providers: [
        { provide: AuthenticationService, useValue: { getUser: () => ({ OID: 1 }) } },
        { provide: BsModalService, useValue: modalServiceMock },
        { provide: DictionaryService, useValue: { getDictionary: () => of({}) } },
        { provide: CoreService, useValue: {} },
        { provide: IndicatorProfileService, useValue: indicatorProfileServiceMock },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideProvider(BsModalService, { useValue: modalServiceMock })
      .compileComponents();

    fixture = TestBed.createComponent(ManualEntryTabComponent);
    component = fixture.componentInstance;
    component.theForm = createForm();
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // ---------------------------
  // isFormValid
  // ---------------------------

  describe('isFormValid', () => {
    it('should return false when indicator is missing', () => {
      component.theForm.patchValue({
        indicator: null,
        startMonth: '1/2026',
        selectAllFacilitiesCheckBox: true,
      });
      expect(component.isFormValid()).toBeFalse();
    });

    it('should return false when startMonth is empty', () => {
      component.theForm.patchValue({
        indicator: { OID: 1, Name: 'Test', Code: 'T' },
        startMonth: '',
        selectAllFacilitiesCheckBox: true,
      });
      expect(component.isFormValid()).toBeFalse();
    });

    it('should return false when facility missing and allFacilities unchecked', () => {
      component.theForm.patchValue({
        indicator: { OID: 1, Name: 'Test', Code: 'T' },
        startMonth: '1/2026',
        facility: null,
        selectAllFacilitiesCheckBox: false,
      });
      expect(component.isFormValid()).toBeFalse();
    });

    it('should return true when allFacilities is checked', () => {
      component.theForm.patchValue({
        indicator: { OID: 1, Name: 'Test', Code: 'T' },
        startMonth: '1/2026',
        selectAllFacilitiesCheckBox: true,
      });
      expect(component.isFormValid()).toBeTrue();
    });

    it('should return true when facility is selected', () => {
      setValidForm();
      expect(component.isFormValid()).toBeTrue();
    });
  });

  // ---------------------------
  // onEnterValues
  // ---------------------------

  describe('onEnterValues', () => {
    it('should set submitted to true', () => {
      component.onEnterValues();
      expect(component.submitted).toBeTrue();
    });

    it('should not show data entry when form is invalid', () => {
      component.theForm.patchValue({ indicator: null, startMonth: '' });
      component.onEnterValues();
      expect(component.showDataEntry).toBeFalse();
    });

    it('should show data entry when form is valid', () => {
      setValidForm();
      component.onEnterValues();
      expect(component.showDataEntry).toBeTrue();
    });

    it('should set activeDataTab to Totals', () => {
      setValidForm();
      component.onEnterValues();
      expect(component.activeDataTab).toBe('Totals');
    });

    it('should generate 12 months for totalMonths', () => {
      setValidForm();
      component.onEnterValues();
      expect(component.totalMonths.length).toBe(12);
    });

    it('should generate months starting from startMonth value', () => {
      setValidForm();
      component.theForm.patchValue({ startMonth: '6/2025' });
      component.onEnterValues();
      expect(component.totalMonths[0].Month).toBe('6/2025');
      expect(component.totalMonths[11].Month).toBe('5/2026');
    });

    it('should emit enterValues event', () => {
      setValidForm();
      spyOn(component.enterValues, 'emit');
      component.onEnterValues();
      expect(component.enterValues.emit).toHaveBeenCalled();
    });

    it('should emit facility as null when allFacilities is checked', () => {
      component.theForm.patchValue({
        indicator: { OID: 1, Name: 'Test', Code: 'T' },
        startMonth: '1/2026',
        facility: { OID: 10, Name: 'Fac', Code: 'F' },
        selectAllFacilitiesCheckBox: true,
      });
      spyOn(component.enterValues, 'emit');
      component.onEnterValues();
      const emitted = (component.enterValues.emit as jasmine.Spy).calls.mostRecent().args[0];
      expect(emitted.facility).toBeNull();
      expect(emitted.allFacilities).toBeTrue();
    });
  });

  // ---------------------------
  // selectDataTab
  // ---------------------------

  describe('selectDataTab', () => {
    it('should change activeDataTab', () => {
      component.selectDataTab('Service');
      expect(component.activeDataTab).toBe('Service');
    });

    it('should switch to Specialty tab', () => {
      component.selectDataTab('Specialty');
      expect(component.activeDataTab).toBe('Specialty');
    });

    it('should switch to Provider tab', () => {
      component.selectDataTab('Provider');
      expect(component.activeDataTab).toBe('Provider');
    });
  });

  // ---------------------------
  // onFacilityChange
  // ---------------------------

  describe('onFacilityChange', () => {
    it('should uncheck allFacilities when facility has OID', () => {
      component.theForm.patchValue({ selectAllFacilitiesCheckBox: true });
      component.onFacilityChange({ OID: 5, Name: 'Fac', Code: 'F' });
      expect(component.theForm.get('selectAllFacilitiesCheckBox')?.value).toBeFalse();
    });

    it('should not uncheck allFacilities when event has no OID', () => {
      component.theForm.patchValue({ selectAllFacilitiesCheckBox: true });
      component.onFacilityChange({ OID: 0, Name: '', Code: '' });
      expect(component.theForm.get('selectAllFacilitiesCheckBox')?.value).toBeTrue();
    });

    it('should show confirmation when data entry is active', () => {
      setValidForm();
      component.onEnterValues();
      modalServiceMock.show.calls.reset();
      component.onFacilityChange({ OID: 5, Name: 'New', Code: 'N' });
      expect(modalServiceMock.show).toHaveBeenCalled();
    });
  });

  // ---------------------------
  // onSelectAllFacilitiesChange
  // ---------------------------

  describe('onSelectAllFacilitiesChange', () => {
    it('should clear facility when checked', () => {
      component.theForm.get('facility')?.setValue({ OID: 5, Name: 'F', Code: 'F' }, { emitEvent: false });
      const event = { target: { checked: true } } as unknown as Event;
      component.onSelectAllFacilitiesChange(event);
      const facilityValue = component.theForm.get('facility')?.value;
      const isCleared = facilityValue === null || (facilityValue?.OID === 0 && facilityValue?.Name === '');
      expect(isCleared).toBeTrue();
    });

    it('should set checkbox to false when unchecked', () => {
      component.theForm.patchValue({ selectAllFacilitiesCheckBox: true });
      const event = { target: { checked: false } } as unknown as Event;
      component.onSelectAllFacilitiesChange(event);
      expect(component.theForm.get('selectAllFacilitiesCheckBox')?.value).toBeFalse();
    });

    it('should show confirmation when data entry is active', () => {
      setValidForm();
      component.onEnterValues();
      modalServiceMock.show.calls.reset();
      const event = { target: { checked: true } } as unknown as Event;
      component.onSelectAllFacilitiesChange(event);
      expect(modalServiceMock.show).toHaveBeenCalled();
    });
  });

  // ---------------------------
  // ngOnChanges - disableAllFacilityCheck (indicatorsMaintSingleFac)
  // ---------------------------

  describe('ngOnChanges - disableAllFacilityCheck', () => {
    it('should disable selectAllFacilitiesCheckBox when disableAllFacilityCheck becomes true', () => {
      component.ngOnChanges({
        disableAllFacilityCheck: {
          currentValue: true,
          previousValue: false,
          firstChange: false,
          isFirstChange: () => false,
        },
      });
      expect(component.theForm.get('selectAllFacilitiesCheckBox')?.disabled).toBeTrue();
    });

    it('should enable selectAllFacilitiesCheckBox when disableAllFacilityCheck becomes false', () => {
      component.theForm.get('selectAllFacilitiesCheckBox')?.disable();
      component.ngOnChanges({
        disableAllFacilityCheck: {
          currentValue: false,
          previousValue: true,
          firstChange: false,
          isFirstChange: () => false,
        },
      });
      expect(component.theForm.get('selectAllFacilitiesCheckBox')?.enabled).toBeTrue();
    });

    it('should do nothing when disableAllFacilityCheck is not in changes', () => {
      const control = component.theForm.get('selectAllFacilitiesCheckBox');
      const initial = control?.disabled;
      component.ngOnChanges({});
      expect(control?.disabled).toBe(initial);
    });
  });

  // ---------------------------
  // onIndicatorChange
  // ---------------------------

  describe('onIndicatorChange', () => {
    it('should not show confirmation when data entry is not active', () => {
      component.onIndicatorChange();
      expect(modalServiceMock.show).not.toHaveBeenCalled();
    });

    it('should show confirmation when data entry is active', () => {
      setValidForm();
      component.onEnterValues();
      component.onIndicatorChange();
      expect(modalServiceMock.show).toHaveBeenCalled();
    });
  });

  // ---------------------------
  // confirmClearDataEntry (via field change)
  // ---------------------------

  describe('confirmClearDataEntry', () => {
    beforeEach(() => {
      setValidForm();
      component.onEnterValues();
      modalServiceMock.show.calls.reset();
    });

    it('should reset data entry when user clicks OK', () => {
      component.onIndicatorChange();
      (modalServiceMock.show.calls.mostRecent().returnValue as any).content.value = 'OK';
      onHiddenSubject.next();
      expect(component.showDataEntry).toBeFalse();
      expect(component.totalMonths.length).toBe(0);
    });

    it('should restore form values when user clicks Cancel', () => {
      const savedIndicator = component.theForm.get('indicator')?.value;
      component.theForm.patchValue({ indicator: { OID: 99, Name: 'Changed', Code: 'C' } }, { emitEvent: false });
      component.onIndicatorChange();
      (modalServiceMock.show.calls.mostRecent().returnValue as any).content.value = 'Cancel';
      onHiddenSubject.next();
      expect(component.showDataEntry).toBeTrue();
      expect(component.theForm.get('indicator')?.value).toEqual(savedIndicator);
    });

    it('should not open multiple dialogs', () => {
      component.onIndicatorChange();
      component.onIndicatorChange();
      expect(modalServiceMock.show).toHaveBeenCalledTimes(1);
    });
  });

  // ---------------------------
  // startMonth valueChanges triggers confirmation
  // ---------------------------

  describe('startMonth valueChanges', () => {
    it('should show confirmation when startMonth changes while data entry is active', () => {
      setValidForm();
      component.onEnterValues();
      modalServiceMock.show.calls.reset();
      component.theForm.get('startMonth')?.setValue('3/2026');
      expect(modalServiceMock.show).toHaveBeenCalled();
    });
  });

  // ---------------------------
  // resetDataEntry
  // ---------------------------

  describe('resetDataEntry', () => {
    beforeEach(() => {
      setValidForm();
      component.onEnterValues();
      component.serviceEntries = [{ item: { OID: 1, Name: 'S', Code: 'S' } as any, values: [] }];
      component.selectedServiceIndex = 0;
    });

    it('should hide data entry section', () => {
      component.resetDataEntry();
      expect(component.showDataEntry).toBeFalse();
    });

    it('should clear all entries', () => {
      component.resetDataEntry();
      expect(component.totalMonths.length).toBe(0);
      expect(component.serviceEntries.length).toBe(0);
      expect(component.specialtyEntries.length).toBe(0);
      expect(component.providerEntries.length).toBe(0);
    });

    it('should reset selection indices', () => {
      component.resetDataEntry();
      expect(component.selectedServiceIndex).toBe(-1);
      expect(component.selectedSpecialtyIndex).toBe(-1);
      expect(component.selectedProviderIndex).toBe(-1);
    });

    it('should reset submitted flag', () => {
      component.submitted = true;
      component.resetDataEntry();
      expect(component.submitted).toBeFalse();
    });

    it('should suppress warning when suppress param is true', fakeAsync(() => {
      component.resetDataEntry(true);
      component.showDataEntry = true;
      component.theForm.get('startMonth')?.setValue('9/2025');
      expect(modalServiceMock.show).not.toHaveBeenCalled();
      tick();
    }));

    it('should re-enable warning after suppress timeout', fakeAsync(() => {
      component.resetDataEntry(true);
      tick();
      component.showDataEntry = true;
      component.theForm.get('startMonth')?.setValue('9/2025');
      expect(modalServiceMock.show).toHaveBeenCalled();
    }));
  });

  // ---------------------------
  // onCategoryChanged (cm-dictionarymultr driven)
  // ---------------------------

  /** Builds the form-array style value emitted by cm-dictionarymultr for a category. */
  function multrValue(kind: 'Service' | 'Specialty' | 'Provider', items: any[]): any[] {
    return items.map((item) => ({ [kind]: item, [`${kind}Name`]: item?.Name ?? '' }));
  }

  describe('onCategoryChanged - Service', () => {
    beforeEach(() => {
      setValidForm();
      component.onEnterValues();
    });

    it('should add service entry', () => {
      component.onCategoryChanged('Service', multrValue('Service', [{ OID: 1, Name: 'Cardiology', Code: 'CAR' }]));
      expect(component.serviceEntries.length).toBe(1);
      expect(component.serviceEntries[0].item.Name).toBe('Cardiology');
    });

    it('should generate 12 months for added service', () => {
      component.onCategoryChanged('Service', multrValue('Service', [{ OID: 1, Name: 'S', Code: 'S' }]));
      expect(component.serviceEntries[0].values.length).toBe(12);
    });

    it('should select the last added entry', () => {
      component.onCategoryChanged('Service', multrValue('Service', [{ OID: 1, Name: 'S', Code: 'S' }]));
      expect(component.selectedServiceIndex).toBe(0);
    });

    it('should not add duplicate service', () => {
      const items = [
        { OID: 1, Name: 'S', Code: 'S' },
        { OID: 1, Name: 'S', Code: 'S' },
      ];
      component.onCategoryChanged('Service', multrValue('Service', items));
      expect(component.serviceEntries.length).toBe(1);
    });

    it('should ignore rows without an OID', () => {
      component.onCategoryChanged('Service', multrValue('Service', [{ OID: 0, Name: '', Code: '' }]));
      expect(component.serviceEntries.length).toBe(0);
    });

    it('should preserve existing values when the same item remains', () => {
      component.onCategoryChanged('Service', multrValue('Service', [{ OID: 1, Name: 'S', Code: 'S' }]));
      component.serviceEntries[0].values[0].Value = '42';
      component.onCategoryChanged(
        'Service',
        multrValue('Service', [
          { OID: 1, Name: 'S', Code: 'S' },
          { OID: 2, Name: 'S2', Code: 'S2' },
        ])
      );
      expect(component.serviceEntries.length).toBe(2);
      expect(component.serviceEntries[0].values[0].Value).toBe('42');
    });

    it('should drop grid data for a removed service row', () => {
      component.onCategoryChanged(
        'Service',
        multrValue('Service', [
          { OID: 1, Name: 'S', Code: 'S' },
          { OID: 2, Name: 'S2', Code: 'S2' },
        ])
      );
      expect(component.serviceEntries.length).toBe(2);
      component.onCategoryChanged('Service', multrValue('Service', [{ OID: 2, Name: 'S2', Code: 'S2' }]));
      expect(component.serviceEntries.length).toBe(1);
      expect(component.serviceEntries[0].item.OID).toBe(2);
    });
  });

  describe('onCategoryChanged - Provider', () => {
    beforeEach(() => {
      setValidForm();
      component.onEnterValues();
    });

    it('should add provider entry', () => {
      component.onCategoryChanged('Provider', multrValue('Provider', [{ OID: 3, Name: 'Dr Smith', Code: 'DS' }]));
      expect(component.providerEntries.length).toBe(1);
    });

    it('should flag provider value changes when a provider row is removed', () => {
      component.onCategoryChanged(
        'Provider',
        multrValue('Provider', [
          { OID: 3, Name: 'P', Code: 'P' },
          { OID: 4, Name: 'P2', Code: 'P2' },
        ])
      );
      expect(component.hasProviderValueChanges()).toBeFalse();
      component.onCategoryChanged('Provider', multrValue('Provider', [{ OID: 3, Name: 'P', Code: 'P' }]));
      expect(component.hasProviderValueChanges()).toBeTrue();
    });
  });

  // ---------------------------
  // onCategoryRowSelect (per-row grid switching)
  // ---------------------------

  describe('onCategoryRowSelect', () => {
    /** Builds a DOM structure mirroring the multr rows and registers a matching FormArray. */
    function setupRows(kind: 'Service' | 'Specialty' | 'Provider', items: any[]): HTMLElement[] {
      const arrayName = kind === 'Service' ? 'Services' : kind === 'Specialty' ? 'Specialties' : 'Providers';
      component.onCategoryChanged(kind, multrValue(kind, items));
      // Register the FormArray value the handler reads from.
      const fa = new UntypedFormArray(items.map((item) => new UntypedFormControl({ [kind]: item })));
      component.theForm.setControl(arrayName, fa);

      const parent = document.createElement('div');
      const rows = items.map(() => {
        const row = document.createElement('div');
        row.className = 'multi-dict-item';
        const input = document.createElement('input');
        row.appendChild(input);
        parent.appendChild(row);
        return row;
      });
      return rows;
    }

    it('should select the entry for the clicked service row', () => {
      const rows = setupRows('Service', [
        { OID: 1, Name: 'S1', Code: 'S1' },
        { OID: 2, Name: 'S2', Code: 'S2' },
      ]);
      const input = rows[1].querySelector('input') as HTMLInputElement;
      component.onCategoryRowSelect('Service', { target: input } as unknown as Event);
      expect(component.selectedServiceIndex).toBe(1);
      expect(component.selectedServiceName).toBe('S2');
    });

    it('should populate the grid values for the selected row', () => {
      const rows = setupRows('Provider', [
        { OID: 3, Name: 'P1', Code: 'P1' },
        { OID: 4, Name: 'P2', Code: 'P2' },
      ]);
      component.providerEntries[0].values[0].Value = '11';
      component.providerEntries[1].values[0].Value = '22';
      const input = rows[0].querySelector('input') as HTMLInputElement;
      component.onCategoryRowSelect('Provider', { target: input } as unknown as Event);
      expect(component.selectedProviderValues[0].Value).toBe('11');
    });

    it('should clear the grid when an empty row is clicked', () => {
      // Two real rows, then simulate clicking a trailing empty row.
      const rows = setupRows('Service', [
        { OID: 1, Name: 'S1', Code: 'S1' },
        { OID: 2, Name: 'S2', Code: 'S2' },
      ]);
      component.selectedServiceIndex = 1;
      // Append an empty row to the DOM and the backing FormArray.
      const parent = rows[0].parentElement as HTMLElement;
      const emptyRow = document.createElement('div');
      emptyRow.className = 'multi-dict-item';
      const emptyInput = document.createElement('input');
      emptyRow.appendChild(emptyInput);
      parent.appendChild(emptyRow);
      (component.theForm.get('Services') as UntypedFormArray).push(new UntypedFormControl({ Service: '' }));

      component.onCategoryRowSelect('Service', { target: emptyInput } as unknown as Event);
      expect(component.selectedServiceIndex).toBe(-1);
      expect(component.selectedServiceValues).toEqual([]);
    });
  });

  // ---------------------------
  // Value input sanitization
  // ---------------------------

  describe('onValueInput', () => {
    it('should preserve all characters except forbidden ones', () => {
      const row = { Month: '1/2026', Value: '' };
      component.onValueInput(row, '12a3b');
      expect(row.Value).toBe('12a3b');
    });

    it('should preserve negative numbers', () => {
      const row = { Month: '1/2026', Value: '' };
      component.onValueInput(row, '-45');
      expect(row.Value).toBe('-45');
    });

    it('should preserve minus in middle of text', () => {
      const row = { Month: '1/2026', Value: '' };
      component.onValueInput(row, '4-5');
      expect(row.Value).toBe('4-5');
    });

    it('should preserve decimal numbers', () => {
      const row = { Month: '1/2026', Value: '' };
      component.onValueInput(row, '12.5');
      expect(row.Value).toBe('12.5');
    });

    it('should preserve multiple decimal points', () => {
      const row = { Month: '1/2026', Value: '' };
      component.onValueInput(row, '1.2.3');
      expect(row.Value).toBe('1.2.3');
    });

    it('should preserve negative decimals', () => {
      const row = { Month: '1/2026', Value: '' };
      component.onValueInput(row, '-3.75');
      expect(row.Value).toBe('-3.75');
    });

    it('should flag provider value changes when kind is Provider', () => {
      const row = { Month: '1/2026', Value: '' };
      component.onValueInput(row, '5', 'Provider');
      expect(component.hasProviderValueChanges()).toBeTrue();
    });

    it('should strip forbidden character: tilde (~)', () => {
      const row = { Month: '1/2026', Value: '' };
      component.onValueInput(row, '12~34');
      expect(row.Value).toBe('1234');
    });

    it('should strip forbidden character: caret (^)', () => {
      const row = { Month: '1/2026', Value: '' };
      component.onValueInput(row, '12^34');
      expect(row.Value).toBe('1234');
    });

    it('should strip forbidden character: backslash (\\)', () => {
      const row = { Month: '1/2026', Value: '' };
      component.onValueInput(row, '12\\34');
      expect(row.Value).toBe('1234');
    });

    it('should strip only forbidden characters, keep all others', () => {
      const row = { Month: '1/2026', Value: '' };
      component.onValueInput(row, 'A&B~C^D\\E#F');
      expect(row.Value).toBe('A&BCDE#F');
    });

    it('should preserve special characters: comma, ampersand, hash, etc.', () => {
      const row = { Month: '1/2026', Value: '' };
      component.onValueInput(row, 'Test-123:Value,Price=$45.99&More!');
      expect(row.Value).toBe('Test-123:Value,Price=$45.99&More!');
    });

    it('should handle mixed forbidden and allowed special characters', () => {
      const row = { Month: '1/2026', Value: '' };
      component.onValueInput(row, 'A&B~C^D\\E@F#G%H!I');
      expect(row.Value).toBe('A&BCDE@F#G%H!I');
    });
  });

  // ---------------------------
  // onValueKeydown (block non-numeric keys)
  // ---------------------------

  describe('onValueKeydown', () => {
    function keyEvent(init: {
      key: string;
      ctrlKey?: boolean;
      metaKey?: boolean;
      altKey?: boolean;
      target?: { value: string; selectionStart: number };
    }): KeyboardEvent {
      const event = { preventDefault: jasmine.createSpy('preventDefault'), ...init } as unknown as KeyboardEvent;
      return event;
    }

    it('should allow digit keys', () => {
      const event = keyEvent({ key: '7' });
      component.onValueKeydown(event);
      expect(event.preventDefault).not.toHaveBeenCalled();
    });

    it('should allow alphabetic keys', () => {
      const event = keyEvent({ key: 'a' });
      component.onValueKeydown(event);
      expect(event.preventDefault).not.toHaveBeenCalled();
    });

    it('should allow most special characters', () => {
      const event = keyEvent({ key: '$' });
      component.onValueKeydown(event);
      expect(event.preventDefault).not.toHaveBeenCalled();
    });

    it('should block forbidden character: tilde (~)', () => {
      const event = keyEvent({ key: '~' });
      component.onValueKeydown(event);
      expect(event.preventDefault).toHaveBeenCalled();
    });

    it('should allow comma (,) - NOT forbidden', () => {
      const event = keyEvent({ key: ',' });
      component.onValueKeydown(event);
      expect(event.preventDefault).not.toHaveBeenCalled();
    });

    it('should block forbidden character: caret (^)', () => {
      const event = keyEvent({ key: '^' });
      component.onValueKeydown(event);
      expect(event.preventDefault).toHaveBeenCalled();
    });

    it('should block forbidden character: backslash (\\)', () => {
      const event = keyEvent({ key: '\\' });
      component.onValueKeydown(event);
      expect(event.preventDefault).toHaveBeenCalled();
    });

    it('should allow minus sign', () => {
      const event = keyEvent({ key: '-' });
      component.onValueKeydown(event);
      expect(event.preventDefault).not.toHaveBeenCalled();
    });

    it('should allow decimal point', () => {
      const event = keyEvent({ key: '.' });
      component.onValueKeydown(event);
      expect(event.preventDefault).not.toHaveBeenCalled();
    });

    it('should allow ampersand (&)', () => {
      const event = keyEvent({ key: '&' });
      component.onValueKeydown(event);
      expect(event.preventDefault).not.toHaveBeenCalled();
    });

    it('should allow hash (#)', () => {
      const event = keyEvent({ key: '#' });
      component.onValueKeydown(event);
      expect(event.preventDefault).not.toHaveBeenCalled();
    });

    it('should allow at sign (@)', () => {
      const event = keyEvent({ key: '@' });
      component.onValueKeydown(event);
      expect(event.preventDefault).not.toHaveBeenCalled();
    });

    it('should allow navigation/editing keys', () => {
      const event = keyEvent({ key: 'Backspace' });
      component.onValueKeydown(event);
      expect(event.preventDefault).not.toHaveBeenCalled();
    });

    it('should allow keyboard shortcuts (Ctrl/Cmd)', () => {
      const event = keyEvent({ key: 'v', ctrlKey: true });
      component.onValueKeydown(event);
      expect(event.preventDefault).not.toHaveBeenCalled();
    });
  });

  // ---------------------------
  // onValuePaste (clipboard paste handling)
  // ---------------------------

  describe('onValuePaste', () => {
    function createPasteEvent(
      pastedText: string,
      inputValue = '',
      selectionStart = 0,
      selectionEnd = 0
    ): {
      event: ClipboardEvent;
      input: HTMLInputElement;
    } {
      const input = document.createElement('input');
      input.value = inputValue;
      input.selectionStart = selectionStart;
      input.selectionEnd = selectionEnd;

      const event = new ClipboardEvent('paste', {
        clipboardData: new DataTransfer(),
        bubbles: true,
      });
      Object.defineProperty(event, 'clipboardData', {
        value: {
          getData: jasmine.createSpy('getData').and.returnValue(pastedText),
        },
      });
      spyOn(event, 'preventDefault');
      Object.defineProperty(event, 'target', { value: input, writable: false });

      return { event, input };
    }

    it('should prevent default paste behavior', () => {
      const { event } = createPasteEvent('test');
      component.onValuePaste(event);
      expect(event.preventDefault).toHaveBeenCalled();
    });

    it('should strip tilde from pasted text', () => {
      const { event, input } = createPasteEvent('A~B', '', 0, 0);
      component.onValuePaste(event);
      expect(input.value).toBe('AB');
    });

    it('should strip caret from pasted text', () => {
      const { event, input } = createPasteEvent('A^B', '', 0, 0);
      component.onValuePaste(event);
      expect(input.value).toBe('AB');
    });

    it('should strip backslash from pasted text', () => {
      const { event, input } = createPasteEvent('A\\B', '', 0, 0);
      component.onValuePaste(event);
      expect(input.value).toBe('AB');
    });

    it('should strip all three forbidden characters from pasted text', () => {
      const { event, input } = createPasteEvent('A&B~C^D\\E#F', '', 0, 0);
      component.onValuePaste(event);
      expect(input.value).toBe('A&BCDE#F');
    });

    it('should preserve all non-forbidden characters', () => {
      const { event, input } = createPasteEvent('Test-123:Value,Price=$45.99&More!', '', 0, 0);
      component.onValuePaste(event);
      expect(input.value).toBe('Test-123:Value,Price=$45.99&More!');
    });

    it('should insert pasted text at cursor position', () => {
      const { event, input } = createPasteEvent('BBB', 'AAA', 3, 3);
      component.onValuePaste(event);
      expect(input.value).toBe('AAABBB');
    });

    it('should replace selected text when pasting', () => {
      const { event, input } = createPasteEvent('NEW', 'ABCDEF', 1, 4);
      component.onValuePaste(event);
      expect(input.value).toBe('ANEWEF');
    });

    it('should set cursor position after pasted content', () => {
      const { event, input } = createPasteEvent('TEST', 'Hello', 5, 5);
      component.onValuePaste(event);
      expect(input.selectionStart).toBe(9); // 5 (original) + 4 (length of 'TEST')
      expect(input.selectionEnd).toBe(9);
    });

    it('should handle empty paste', () => {
      const { event, input } = createPasteEvent('', 'Test', 2, 2);
      component.onValuePaste(event);
      expect(input.value).toBe('Test');
    });
  });

  // ---------------------------
  // selected value getters
  // ---------------------------

  describe('selected value getters', () => {
    beforeEach(() => {
      setValidForm();
      component.onEnterValues();
    });

    it('should return empty array when no service selected', () => {
      expect(component.selectedServiceValues).toEqual([]);
    });

    it('should return values for the selected service', () => {
      component.onCategoryChanged('Service', multrValue('Service', [{ OID: 1, Name: 'S', Code: 'S' }]));
      expect(component.selectedServiceValues.length).toBe(12);
    });

    it('should return the selected service name', () => {
      component.onCategoryChanged('Service', multrValue('Service', [{ OID: 1, Name: 'Cardiology', Code: 'C' }]));
      expect(component.selectedServiceName).toBe('Cardiology');
    });
  });

  // ---------------------------
  // Load / Save mapping
  // ---------------------------

  describe('applyLoadedData / getModel', () => {
    beforeEach(() => {
      setValidForm();
      component.onEnterValues();
    });

    it('should populate grids from an IndicatorManual payload', () => {
      component.applyLoadedData({
        Totals: [{ Month: '1/2026', Value: '10' }],
        Services: [{ Service: { OID: 1, Name: 'S', Code: 'S' }, Values: [{ Month: '1/2026', Value: '5' }] }],
        Specialties: [],
        Providers: [{ Provider: { OID: 3, Name: 'P', Code: 'P' }, Values: [{ Month: '1/2026', Value: '7' }] }],
      });
      expect(component.totalMonths.length).toBe(1);
      expect(component.serviceEntries.length).toBe(1);
      expect(component.serviceEntries[0].values[0].Value).toBe('5');
      expect(component.providerEntries.length).toBe(1);
    });

    it('should preserve all loaded values except forbidden characters', () => {
      component.applyLoadedData({
        Totals: [
          { Month: '1/2026', Value: 'A&B~C' },
          { Month: '2/2026', Value: 'Test^Data' },
          { Month: '3/2026', Value: '' },
          { Month: '4/2026', Value: '-8' },
          { Month: '5/2026', Value: 'Price:$45.99' },
        ],
        Services: [{ Service: { OID: 1, Name: 'S', Code: 'S' }, Values: [{ Month: '1/2026', Value: 'Val\\ue#1' }] }],
        Specialties: [],
        Providers: [],
      });
      // Only forbidden chars removed, everything else preserved
      expect(component.totalMonths[0].Value).toBe('A&BC');
      expect(component.totalMonths[1].Value).toBe('TestData');
      expect(component.totalMonths[2].Value).toBe('');
      expect(component.totalMonths[3].Value).toBe('-8');
      expect(component.totalMonths[4].Value).toBe('Price:$45.99');
      expect(component.serviceEntries[0].values[0].Value).toBe('Value#1');
    });

    it('should build an IndicatorManual model from the grids', () => {
      component.applyLoadedData({
        Totals: [{ Month: '1/2026', Value: '10' }],
        Services: [{ Service: { OID: 1, Name: 'S', Code: 'S' }, Values: [{ Month: '1/2026', Value: '5' }] }],
        Specialties: [],
        Providers: [],
      });
      const model = component.getModel(true);
      expect(model.Totals?.length).toBe(1);
      expect(model.Services?.length).toBe(1);
      expect(model.Services?.[0].Service?.OID).toBe(1);
      expect(model.UpdateFromProviders).toBeTrue();
    });
  });

  // ---------------------------
  // Month generation edge cases
  // ---------------------------

  describe('month generation', () => {
    it('should wrap year correctly when starting from month 10', () => {
      component.theForm.patchValue({
        indicator: { OID: 1, Name: 'T', Code: 'T' },
        startMonth: '10/2025',
        selectAllFacilitiesCheckBox: true,
      });
      component.onEnterValues();
      expect(component.totalMonths[0].Month).toBe('10/2025');
      expect(component.totalMonths[3].Month).toBe('1/2026');
      expect(component.totalMonths[11].Month).toBe('9/2026');
    });

    it('should return empty months when startMonth is empty', () => {
      setValidForm();
      component.theForm.patchValue({ startMonth: '' });
      component.onCategoryChanged('Service', multrValue('Service', [{ OID: 1, Name: 'S', Code: 'S' }]));
      expect(component.serviceEntries[0]?.values.length ?? 0).toBe(0);
    });
  });

  // ---------------------------
  // State persistence (getStateForStorage / applyStoredState)
  // ---------------------------

  describe('state persistence', () => {
    beforeEach(() => {
      setValidForm();
      component.onEnterValues();
      component.onCategoryChanged('Service', multrValue('Service', [{ OID: 1, Name: 'Cardiology', Code: 'CAR' }]));
      component.selectedServiceIndex = 0;
      component.selectedServiceValues[0].Value = '9';
      component.selectDataTab('Service');
    });

    it('should capture the full manual-entry state', () => {
      const state = component.getStateForStorage();
      expect(state.showDataEntry).toBeTrue();
      expect(state.activeDataTab).toBe('Service');
      expect(state.totalMonths?.length).toBe(12);
      expect(state.serviceEntries?.length).toBe(1);
      expect(state.serviceEntries?.[0].item.Name).toBe('Cardiology');
      expect(state.serviceEntries?.[0].values[0].Value).toBe('9');
    });

    it('should not share references between captured state and live grids', () => {
      const state = component.getStateForStorage();
      state.serviceEntries[0].values[0].Value = 'mutated';
      expect(component.serviceEntries[0].values[0].Value).toBe('9');
    });

    it('should restore state onto a fresh component', () => {
      const state = component.getStateForStorage();

      // Simulate recreation: reset everything, then restore.
      component.resetDataEntry();
      expect(component.showDataEntry).toBeFalse();
      expect(component.serviceEntries.length).toBe(0);

      component.applyStoredState(state);
      expect(component.showDataEntry).toBeTrue();
      expect(component.activeDataTab).toBe('Service');
      expect(component.serviceEntries.length).toBe(1);
      expect(component.serviceEntries[0].item.Name).toBe('Cardiology');
      expect(component.selectedServiceValues[0].Value).toBe('9');
      expect(component.serviceParentArray.length).toBe(1);
    });

    it('should restore header criteria into the form', () => {
      const state = component.getStateForStorage();
      component.theForm.reset();
      component.applyStoredState(state);
      expect(component.theForm.get('indicator')?.value?.OID).toBe(1);
      expect(component.theForm.get('startMonth')?.value).toBe('1/2026');
    });

    it('should no-op when restoring null/undefined state', () => {
      component.applyStoredState(null);
      component.applyStoredState(undefined);
      expect(component.showDataEntry).toBeTrue();
    });

    it('should clamp an out-of-range selected index on restore', () => {
      const state = component.getStateForStorage();
      state.selectedServiceIndex = 99;
      component.applyStoredState(state);
      expect(component.selectedServiceIndex).toBe(0);
    });

    it('should reset selection to -1 when a category has no entries', () => {
      const state = component.getStateForStorage();
      state.serviceEntries = [];
      state.selectedServiceIndex = 5;
      component.applyStoredState(state);
      expect(component.selectedServiceIndex).toBe(-1);
    });

    it('should capture the savedFormValues header snapshot', () => {
      const state = component.getStateForStorage();
      expect(state.savedFormValues).toBeTruthy();
      expect((state.savedFormValues?.indicator as { OID: number })?.OID).toBe(1);
      expect(state.savedFormValues?.startMonth).toBe('1/2026');
      expect((state.savedFormValues?.facility as { OID: number })?.OID).toBe(10);
      expect(state.savedFormValues?.selectAllFacilitiesCheckBox).toBeFalse();
    });

    it('should not share references between the captured savedFormValues and the live form', () => {
      const state = component.getStateForStorage();
      (state.savedFormValues?.indicator as { Name: string }).Name = 'mutated';
      expect(component.theForm.get('indicator')?.value?.Name).toBe('Test Indicator');
    });

    it('should revert to the restored savedFormValues when the clear prompt is cancelled', () => {
      const state = component.getStateForStorage();

      // Simulate leaving and returning to the module.
      component.resetDataEntry();
      component.applyStoredState(state);

      // Change the indicator, then cancel the resulting confirmation.
      component.theForm.patchValue({ indicator: { OID: 99, Name: 'Changed', Code: 'C' } }, { emitEvent: false });
      component.onIndicatorChange();
      (modalServiceMock.show.calls.mostRecent().returnValue as any).content.value = 'Cancel';
      onHiddenSubject.next();

      expect(component.showDataEntry).toBeTrue();
      expect(component.theForm.get('indicator')?.value?.OID).toBe(1);
      expect(component.theForm.get('startMonth')?.value).toBe('1/2026');
    });

    it('should fall back to stored header criteria when savedFormValues is absent (legacy state)', () => {
      const state = component.getStateForStorage();
      delete state.savedFormValues;

      component.resetDataEntry();
      component.applyStoredState(state);

      component.theForm.patchValue({ indicator: { OID: 99, Name: 'Changed', Code: 'C' } }, { emitEvent: false });
      component.onIndicatorChange();
      (modalServiceMock.show.calls.mostRecent().returnValue as any).content.value = 'Cancel';
      onHiddenSubject.next();

      expect(component.theForm.get('indicator')?.value?.OID).toBe(1);
    });

    it('should not carry a savedFormValues snapshot when no data-entry session is open', () => {
      const state = component.getStateForStorage();
      state.showDataEntry = false;
      component.applyStoredState(state);

      // With no open session there is nothing to revert to, so cancelling leaves the form as-is.
      component.theForm.patchValue({ indicator: { OID: 99, Name: 'Changed', Code: 'C' } }, { emitEvent: false });
      component.onIndicatorChange();
      expect(component.theForm.get('indicator')?.value?.OID).toBe(99);
    });
  });

  // ---------------------------
  // Duplicate validation state persistence
  // ---------------------------

  describe('duplicate validation state persistence', () => {
    /** Registers a category FormArray with the duplicate validator (parity with the parent form). */
    function registerCategoryArray(name: string, key: string, items: any[]): UntypedFormArray {
      const fa = new UntypedFormArray(
        items.map((item) => new UntypedFormControl({ [key]: item })),
        noDuplicateValidator(key)
      );
      component.theForm.setControl(name, fa);
      return fa;
    }

    /** Minimal stand-in for CMValidators.noDuplicateValidator (duplicate OID => { duplicates: true }). */
    function noDuplicateValidator(key: string) {
      return (control: UntypedFormArray): { duplicates: boolean } | null => {
        const seen = new Set<number>();
        for (const row of control.value ?? []) {
          const oid = row?.[key]?.OID;
          if (oid === undefined || oid === '') continue;
          if (seen.has(oid)) return { duplicates: true };
          seen.add(oid);
        }
        return null;
      };
    }

    beforeEach(() => {
      setValidForm();
      component.onEnterValues();
    });

    it('should capture raw multr rows (including duplicates) in stored state', () => {
      registerCategoryArray('Services', 'Service', [
        { OID: 1, Name: 'S', Code: 'S' },
        { OID: 1, Name: 'S', Code: 'S' },
      ]);

      const state = component.getStateForStorage();

      expect(state.serviceRows?.length).toBe(2);
      expect((state.serviceRows?.[0].Service as any).OID).toBe(1);
      expect((state.serviceRows?.[1].Service as any).OID).toBe(1);
    });

    it('should restore duplicate rows so the validator re-fires and the error persists', () => {
      const fa = registerCategoryArray('Services', 'Service', [
        { OID: 1, Name: 'S', Code: 'S' },
        { OID: 1, Name: 'S', Code: 'S' },
      ]);
      expect(fa.hasError('duplicates')).toBeTrue();

      const state = component.getStateForStorage();
      component.resetDataEntry();
      component.applyStoredState(state);

      // The seed array fed back to the multr keeps both duplicate rows.
      expect(component.serviceParentArray.length).toBe(2);
      expect((component.serviceParentArray[0].Service as any).OID).toBe(1);
      expect((component.serviceParentArray[1].Service as any).OID).toBe(1);
    });

    it('should fall back to deduped entries when no raw rows are stored (legacy state)', () => {
      component.onCategoryChanged('Service', multrValue('Service', [{ OID: 1, Name: 'S', Code: 'S' }]));
      const state = component.getStateForStorage();
      // Legacy snapshot without raw rows.
      delete state.serviceRows;

      component.resetDataEntry();
      component.applyStoredState(state);

      expect(component.serviceParentArray.length).toBe(1);
      expect((component.serviceParentArray[0].Service as any).OID).toBe(1);
    });
  });

  // ---------------------------
  // validationError / categoryControl
  // ---------------------------

  describe('validationError / categoryControl', () => {
    it('should return the backing category FormArray control', () => {
      const fa = new UntypedFormArray([]);
      component.theForm.setControl('Services', fa);
      expect(component.categoryControl('Services')).toBe(fa);
    });

    it('should return null when the category control is absent', () => {
      expect(component.categoryControl('Missing')).toBeNull();
    });

    it('should return an empty string for a null field', () => {
      expect(component.validationError(null)).toBe('');
    });

    it('should surface the duplicate error message from a control', () => {
      const control = new UntypedFormControl('');
      control.setErrors({ duplicates: true });
      expect(component.validationError(control)).toBe('Duplicate entries found');
    });
  });

  // ---------------------------
  // focusFirstDuplicateTab
  // ---------------------------

  describe('focusFirstDuplicateTab', () => {
    /** Registers a category FormArray carrying the duplicates error (parity with the parent form). */
    function setCategoryDuplicate(name: string): void {
      const fa = new UntypedFormArray([new UntypedFormControl({}), new UntypedFormControl({})], () => ({
        duplicates: true,
      }));
      component.theForm.setControl(name, fa);
      fa.updateValueAndValidity();
    }

    beforeEach(() => {
      setValidForm();
      component.onEnterValues();
      // Start on a different sub-tab than the duplicate to prove it switches.
      component.selectDataTab('Totals');
    });

    it('should activate the Service tab when Services has a duplicate', () => {
      setCategoryDuplicate('Services');
      const focused = component.focusFirstDuplicateTab();
      expect(focused).toBe('Service');
      expect(component.activeDataTab).toBe('Service');
    });

    it('should activate the first duplicate tab in Service→Specialty→Provider order', () => {
      setCategoryDuplicate('Specialties');
      setCategoryDuplicate('Providers');
      const focused = component.focusFirstDuplicateTab();
      expect(focused).toBe('Specialty');
      expect(component.activeDataTab).toBe('Specialty');
    });

    it('should activate the Provider tab when only Providers has a duplicate', () => {
      setCategoryDuplicate('Providers');
      const focused = component.focusFirstDuplicateTab();
      expect(focused).toBe('Provider');
      expect(component.activeDataTab).toBe('Provider');
    });

    it('should return null and not change the tab when there are no duplicates', () => {
      const focused = component.focusFirstDuplicateTab();
      expect(focused).toBeNull();
      expect(component.activeDataTab).toBe('Totals');
    });
  });

  // ---------------------------
  // isDataEntryDirty (snapshot-based dirty tracking)
  // ---------------------------

  describe('isDataEntryDirty', () => {
    it('should be false when no data-entry session is open', () => {
      expect(component.showDataEntry).toBeFalse();
      expect(component.isDataEntryDirty()).toBeFalse();
    });

    it('should be false for a freshly opened session with no values entered', () => {
      setValidForm();
      component.onEnterValues();
      expect(component.showDataEntry).toBeTrue();
      expect(component.isDataEntryDirty()).toBeFalse();
    });

    it('should be true after a total value is entered', () => {
      setValidForm();
      component.onEnterValues();
      component.onValueInput(component.totalMonths[0], '5');
      expect(component.isDataEntryDirty()).toBeTrue();
    });

    it('should be true after adding a category item', () => {
      setValidForm();
      component.onEnterValues();
      component.onCategoryChanged('Service', multrValue('Service', [{ OID: 1, Name: 'S', Code: 'S' }]));
      expect(component.isDataEntryDirty()).toBeTrue();
    });

    it('should be clean again after data is (re)loaded', () => {
      setValidForm();
      component.onEnterValues();
      component.onValueInput(component.totalMonths[0], '5');
      expect(component.isDataEntryDirty()).toBeTrue();

      // Simulate a save-reload with the same data returned by the API.
      component.applyLoadedData({
        Totals: component.totalMonths.map((v) => ({ ...v })),
        Services: [],
        Specialties: [],
        Providers: [],
      });
      expect(component.isDataEntryDirty()).toBeFalse();
    });

    it('should be dirty again if edited after a reload', () => {
      setValidForm();
      component.onEnterValues();
      component.applyLoadedData({
        Totals: component.totalMonths.map((v) => ({ ...v })),
        Services: [],
        Specialties: [],
        Providers: [],
      });
      expect(component.isDataEntryDirty()).toBeFalse();

      component.onValueInput(component.totalMonths[0], '9');
      expect(component.isDataEntryDirty()).toBeTrue();
    });

    it('should round-trip dirtiness across persistence when dirty', () => {
      setValidForm();
      component.onEnterValues();
      component.onValueInput(component.totalMonths[0], '7');
      const state = component.getStateForStorage();

      component.resetDataEntry();
      expect(component.isDataEntryDirty()).toBeFalse();

      component.applyStoredState(state);
      expect(component.isDataEntryDirty()).toBeTrue();
    });

    it('should round-trip cleanliness across persistence when untouched', () => {
      setValidForm();
      component.onEnterValues();
      const state = component.getStateForStorage();

      component.resetDataEntry();
      component.applyStoredState(state);
      expect(component.isDataEntryDirty()).toBeFalse();
    });
  });

  // ---------------------------
  // Provider value change tracking
  // ---------------------------

  describe('hasProviderValueChanges', () => {
    beforeEach(() => {
      setValidForm();
      component.onEnterValues();
    });

    it('should be false initially', () => {
      expect(component.hasProviderValueChanges()).toBeFalse();
    });

    it('should be true after provider value is edited', () => {
      component.onCategoryChanged('Provider', multrValue('Provider', [{ OID: 3, Name: 'P', Code: 'P' }]));
      component.onValueInput(component.providerEntries[0].values[0], '5', 'Provider');
      expect(component.hasProviderValueChanges()).toBeTrue();
    });

    it('should NOT be flagged during applyLoadedData (data loading)', fakeAsync(() => {
      component.applyLoadedData({
        Totals: [],
        Services: [],
        Specialties: [],
        Providers: [{ Provider: { OID: 3, Name: 'P', Code: 'P' }, Values: [{ Month: '1/2026', Value: '7' }] }],
      });
      tick();
      expect(component.hasProviderValueChanges()).toBeFalse();
    }));

    it('should be true after genuine provider edit following data load', fakeAsync(() => {
      component.applyLoadedData({
        Totals: [],
        Services: [],
        Specialties: [],
        Providers: [{ Provider: { OID: 3, Name: 'P', Code: 'P' }, Values: [{ Month: '1/2026', Value: '' }] }],
      });
      tick();
      expect(component.hasProviderValueChanges()).toBeFalse();

      component.onValueInput(component.providerEntries[0].values[0], '10', 'Provider');
      expect(component.hasProviderValueChanges()).toBeTrue();
    }));

    it('should NOT be flagged during applyStoredState (state restoration)', fakeAsync(() => {
      component.onCategoryChanged('Provider', multrValue('Provider', [{ OID: 3, Name: 'P', Code: 'P' }]));
      component.onValueInput(component.providerEntries[0].values[0], '8', 'Provider');
      expect(component.hasProviderValueChanges()).toBeTrue();

      const state = component.getStateForStorage();
      component.resetDataEntry();
      expect(component.hasProviderValueChanges()).toBeFalse();

      component.applyStoredState(state);
      tick();
      // Should restore the flag from stored state, not set it via tracking
      expect(component.hasProviderValueChanges()).toBeTrue();
    }));

    it('should NOT be flagged when provider row is removed during data load', fakeAsync(() => {
      // Initial load with 2 providers
      component.applyLoadedData({
        Totals: [],
        Services: [],
        Specialties: [],
        Providers: [
          { Provider: { OID: 3, Name: 'P1', Code: 'P1' }, Values: [{ Month: '1/2026', Value: '1' }] },
          { Provider: { OID: 4, Name: 'P2', Code: 'P2' }, Values: [{ Month: '1/2026', Value: '2' }] },
        ],
      });
      tick();
      expect(component.hasProviderValueChanges()).toBeFalse();

      // Reload with only 1 provider (simulating server-side removal)
      component.applyLoadedData({
        Totals: [],
        Services: [],
        Specialties: [],
        Providers: [{ Provider: { OID: 3, Name: 'P1', Code: 'P1' }, Values: [{ Month: '1/2026', Value: '1' }] }],
      });
      tick();
      expect(component.hasProviderValueChanges()).toBeFalse();
    }));

    it('should be true when user removes a provider row', () => {
      component.onCategoryChanged(
        'Provider',
        multrValue('Provider', [
          { OID: 3, Name: 'P1', Code: 'P1' },
          { OID: 4, Name: 'P2', Code: 'P2' },
        ])
      );
      expect(component.hasProviderValueChanges()).toBeFalse();

      component.onCategoryChanged('Provider', multrValue('Provider', [{ OID: 3, Name: 'P1', Code: 'P1' }]));
      expect(component.hasProviderValueChanges()).toBeTrue();
    });

    it('should NOT be flagged when switching to Provider tab (multr rebuild)', fakeAsync(() => {
      // Load data with providers
      component.applyLoadedData({
        Totals: [],
        Services: [],
        Specialties: [],
        Providers: [{ Provider: { OID: 3, Name: 'P', Code: 'P' }, Values: [{ Month: '1/2026', Value: '5' }] }],
      });
      tick();
      expect(component.hasProviderValueChanges()).toBeFalse();

      // Switch to Provider tab (triggers multr rebuild)
      component.selectDataTab('Provider');
      tick();

      // Simulate multr (changed) event after tab switch
      component.onCategoryChanged('Provider', multrValue('Provider', [{ OID: 3, Name: 'P', Code: 'P' }]));

      expect(component.hasProviderValueChanges()).toBeFalse();
    }));
  });

  // ---------------------------
  // Tab navigation dirty suppression (Service/Specialty/Provider)
  // ---------------------------

  describe('tab navigation dirty suppression', () => {
    beforeEach(() => {
      setValidForm();
      component.onEnterValues();
    });

    it('should NOT emit dirty when switching to Totals tab', fakeAsync(() => {
      // Start on Service tab
      component.selectDataTab('Service');
      component.onCategoryChanged('Service', multrValue('Service', [{ OID: 1, Name: 'S', Code: 'S' }]));
      tick();

      const dirtySpy = jasmine.createSpy('dirty');
      component.dirty.subscribe(dirtySpy);

      // Switch to Totals tab (triggers cm-text rebuilds)
      component.selectDataTab('Totals');
      tick();

      // Totals tab cm-text components initialize, but should not emit dirty
      expect(dirtySpy).not.toHaveBeenCalled();
    }));

    it('should NOT emit dirty when switching to Service tab', fakeAsync(() => {
      component.onCategoryChanged('Service', multrValue('Service', [{ OID: 1, Name: 'S', Code: 'S' }]));

      const dirtySpy = jasmine.createSpy('dirty');
      component.dirty.subscribe(dirtySpy);

      // Switch to Service tab (triggers multr rebuild)
      component.selectDataTab('Service');
      tick();

      // Simulate multr (changed) event after tab switch
      component.onCategoryChanged('Service', multrValue('Service', [{ OID: 1, Name: 'S', Code: 'S' }]));

      expect(dirtySpy).not.toHaveBeenCalled();
    }));

    it('should NOT emit dirty when switching to Specialty tab', fakeAsync(() => {
      component.onCategoryChanged('Specialty', multrValue('Specialty', [{ OID: 2, Name: 'Sp', Code: 'Sp' }]));

      const dirtySpy = jasmine.createSpy('dirty');
      component.dirty.subscribe(dirtySpy);

      // Switch to Specialty tab (triggers multr rebuild)
      component.selectDataTab('Specialty');
      tick();

      // Simulate multr (changed) event after tab switch
      component.onCategoryChanged('Specialty', multrValue('Specialty', [{ OID: 2, Name: 'Sp', Code: 'Sp' }]));

      expect(dirtySpy).not.toHaveBeenCalled();
    }));

    it('should NOT emit dirty when switching to Provider tab', fakeAsync(() => {
      component.onCategoryChanged('Provider', multrValue('Provider', [{ OID: 3, Name: 'P', Code: 'P' }]));

      const dirtySpy = jasmine.createSpy('dirty');
      component.dirty.subscribe(dirtySpy);

      // Switch to Provider tab (triggers multr rebuild)
      component.selectDataTab('Provider');
      tick();

      // Simulate multr (changed) event after tab switch
      component.onCategoryChanged('Provider', multrValue('Provider', [{ OID: 3, Name: 'P', Code: 'P' }]));

      expect(dirtySpy).not.toHaveBeenCalled();
    }));

    it('should emit dirty for genuine edit after tab switch', fakeAsync(() => {
      component.onCategoryChanged('Service', multrValue('Service', [{ OID: 1, Name: 'S', Code: 'S' }]));

      // Switch to Service tab
      component.selectDataTab('Service');
      tick();

      const dirtySpy = jasmine.createSpy('dirty');
      component.dirty.subscribe(dirtySpy);

      // Make a genuine edit (add a new service)
      component.onCategoryChanged(
        'Service',
        multrValue('Service', [
          { OID: 1, Name: 'S', Code: 'S' },
          { OID: 2, Name: 'S2', Code: 'S2' },
        ])
      );

      expect(dirtySpy).toHaveBeenCalled();
    }));
  });

  // ---------------------------
  // dirty suppression during load
  // ---------------------------

  describe('dirty emission around applyLoadedData', () => {
    it('should not emit dirty while loading data', fakeAsync(() => {
      const dirtySpy = jasmine.createSpy('dirty');
      component.dirty.subscribe(dirtySpy);

      component.applyLoadedData({
        Totals: [{ Month: '1/2026', Value: '3' }],
        Services: [{ Service: { OID: 1, Name: 'S', Code: 'S' }, Values: [{ Month: '1/2026', Value: '2' }] }],
        Specialties: [],
        Providers: [],
      });
      tick();

      expect(dirtySpy).not.toHaveBeenCalled();
    }));

    it('should NOT emit dirty when the multr re-emits the same items (tab switch)', () => {
      setValidForm();
      component.onEnterValues();
      component.onCategoryChanged('Service', multrValue('Service', [{ OID: 1, Name: 'S', Code: 'S' }]));

      const dirtySpy = jasmine.createSpy('dirty');
      component.dirty.subscribe(dirtySpy);

      // Simulate the multr being recreated on tab switch: it re-emits the same items.
      component.onCategoryChanged('Service', multrValue('Service', [{ OID: 1, Name: 'S', Code: 'S' }]));

      expect(dirtySpy).not.toHaveBeenCalled();
    });

    it('should emit dirty when an item is added', () => {
      setValidForm();
      component.onEnterValues();
      component.onCategoryChanged('Service', multrValue('Service', [{ OID: 1, Name: 'S', Code: 'S' }]));

      const dirtySpy = jasmine.createSpy('dirty');
      component.dirty.subscribe(dirtySpy);
      component.onCategoryChanged(
        'Service',
        multrValue('Service', [
          { OID: 1, Name: 'S', Code: 'S' },
          { OID: 2, Name: 'S2', Code: 'S2' },
        ])
      );

      expect(dirtySpy).toHaveBeenCalled();
    });

    it('should emit dirty when an item is removed', () => {
      setValidForm();
      component.onEnterValues();
      component.onCategoryChanged(
        'Service',
        multrValue('Service', [
          { OID: 1, Name: 'S', Code: 'S' },
          { OID: 2, Name: 'S2', Code: 'S2' },
        ])
      );

      const dirtySpy = jasmine.createSpy('dirty');
      component.dirty.subscribe(dirtySpy);
      component.onCategoryChanged('Service', multrValue('Service', [{ OID: 1, Name: 'S', Code: 'S' }]));

      expect(dirtySpy).toHaveBeenCalled();
    });
  });
});
