import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { ReactiveFormsModule, UntypedFormGroup, UntypedFormControl, Validators } from '@angular/forms';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { of, Subject } from 'rxjs';
import { ManualEntryTabComponent } from './manual-entry-tab.component';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { CoreService, DictionaryService } from 'src/cm-services/public-api';

describe('ManualEntryTabComponent', () => {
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

    await TestBed.configureTestingModule({
      imports: [ManualEntryTabComponent, ReactiveFormsModule],
      providers: [
        { provide: AuthenticationService, useValue: { getUser: () => ({ OID: 1 }) } },
        { provide: BsModalService, useValue: modalServiceMock },
        { provide: DictionaryService, useValue: { getDictionary: () => of({}) } },
        { provide: CoreService, useValue: {} },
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
      expect(component.totalMonths[0].month).toBe('6/2025');
      expect(component.totalMonths[11].month).toBe('5/2026');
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

    it('should not show confirmation when suppressWarning is true', fakeAsync(() => {
      setValidForm();
      component.onEnterValues();
      modalServiceMock.show.calls.reset();
      component.resetDataEntry(true);
      component.showDataEntry = true;
      component.theForm.get('startMonth')?.setValue('5/2026');
      expect(modalServiceMock.show).not.toHaveBeenCalled();
      tick();
    }));
  });

  // ---------------------------
  // resetDataEntry
  // ---------------------------

  describe('resetDataEntry', () => {
    beforeEach(() => {
      setValidForm();
      component.onEnterValues();
      component.serviceEntries = [{ item: { OID: 1, Name: 'S', Code: 'S' } as any, months: [] }];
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
  // Category add methods
  // ---------------------------

  describe('onServiceAdded', () => {
    beforeEach(() => {
      setValidForm();
      component.onEnterValues();
    });

    it('should add service entry', () => {
      component.onServiceAdded({ OID: 1, Name: 'Cardiology', Code: 'CAR' });
      expect(component.serviceEntries.length).toBe(1);
      expect(component.serviceEntries[0].item.Name).toBe('Cardiology');
    });

    it('should generate 12 months for added service', () => {
      component.onServiceAdded({ OID: 1, Name: 'S', Code: 'S' });
      expect(component.serviceEntries[0].months.length).toBe(12);
    });

    it('should set selectedServiceIndex to new entry', () => {
      component.onServiceAdded({ OID: 1, Name: 'S', Code: 'S' });
      expect(component.selectedServiceIndex).toBe(0);
    });

    it('should not add duplicate service', () => {
      component.onServiceAdded({ OID: 1, Name: 'S', Code: 'S' });
      component.onServiceAdded({ OID: 1, Name: 'S', Code: 'S' });
      expect(component.serviceEntries.length).toBe(1);
    });

    it('should ignore null OID', () => {
      component.onServiceAdded({ OID: 0, Name: '', Code: '' });
      expect(component.serviceEntries.length).toBe(0);
    });

    it('should ignore null event', () => {
      component.onServiceAdded(null);
      expect(component.serviceEntries.length).toBe(0);
    });
  });

  describe('onSpecialtyAdded', () => {
    beforeEach(() => {
      setValidForm();
      component.onEnterValues();
    });

    it('should add specialty entry', () => {
      component.onSpecialtyAdded({ OID: 2, Name: 'Orthopedics', Code: 'ORT' });
      expect(component.specialtyEntries.length).toBe(1);
    });

    it('should set selectedSpecialtyIndex', () => {
      component.onSpecialtyAdded({ OID: 2, Name: 'O', Code: 'O' });
      expect(component.selectedSpecialtyIndex).toBe(0);
    });

    it('should not add duplicate specialty', () => {
      component.onSpecialtyAdded({ OID: 2, Name: 'O', Code: 'O' });
      component.onSpecialtyAdded({ OID: 2, Name: 'O', Code: 'O' });
      expect(component.specialtyEntries.length).toBe(1);
    });
  });

  describe('onProviderAdded', () => {
    beforeEach(() => {
      setValidForm();
      component.onEnterValues();
    });

    it('should add provider entry', () => {
      component.onProviderAdded({ OID: 3, Name: 'Dr Smith', Code: 'DS' });
      expect(component.providerEntries.length).toBe(1);
    });

    it('should set selectedProviderIndex', () => {
      component.onProviderAdded({ OID: 3, Name: 'D', Code: 'D' });
      expect(component.selectedProviderIndex).toBe(0);
    });

    it('should not add duplicate provider', () => {
      component.onProviderAdded({ OID: 3, Name: 'D', Code: 'D' });
      component.onProviderAdded({ OID: 3, Name: 'D', Code: 'D' });
      expect(component.providerEntries.length).toBe(1);
    });
  });

  // ---------------------------
  // selectService / selectSpecialty / selectProvider
  // ---------------------------

  describe('selection methods', () => {
    it('should set selectedServiceIndex', () => {
      component.selectService(2);
      expect(component.selectedServiceIndex).toBe(2);
    });

    it('should set selectedSpecialtyIndex', () => {
      component.selectSpecialty(3);
      expect(component.selectedSpecialtyIndex).toBe(3);
    });

    it('should set selectedProviderIndex', () => {
      component.selectProvider(1);
      expect(component.selectedProviderIndex).toBe(1);
    });
  });

  // ---------------------------
  // selectedMonths getters
  // ---------------------------

  describe('selectedMonths getters', () => {
    beforeEach(() => {
      setValidForm();
      component.onEnterValues();
    });

    it('should return empty array when no service selected', () => {
      expect(component.selectedServiceMonths).toEqual([]);
    });

    it('should return months for selected service', () => {
      component.onServiceAdded({ OID: 1, Name: 'S', Code: 'S' });
      expect(component.selectedServiceMonths.length).toBe(12);
    });

    it('should return empty array when no specialty selected', () => {
      expect(component.selectedSpecialtyMonths).toEqual([]);
    });

    it('should return months for selected specialty', () => {
      component.onSpecialtyAdded({ OID: 2, Name: 'Sp', Code: 'SP' });
      expect(component.selectedSpecialtyMonths.length).toBe(12);
    });

    it('should return empty array when no provider selected', () => {
      expect(component.selectedProviderMonths).toEqual([]);
    });

    it('should return months for selected provider', () => {
      component.onProviderAdded({ OID: 3, Name: 'P', Code: 'P' });
      expect(component.selectedProviderMonths.length).toBe(12);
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
      expect(component.totalMonths[0].month).toBe('10/2025');
      expect(component.totalMonths[3].month).toBe('1/2026');
      expect(component.totalMonths[11].month).toBe('9/2026');
    });

    it('should return empty months when startMonth is empty', () => {
      component.theForm.patchValue({ startMonth: '' });
      setValidForm();
      component.theForm.patchValue({ startMonth: '' });
      component.onServiceAdded({ OID: 1, Name: 'S', Code: 'S' });
      expect(component.serviceEntries[0]?.months.length ?? 0).toBe(0);
    });
  });
});
