import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { UntypedFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { of } from 'rxjs';
import { BsModalService } from 'ngx-bootstrap/modal';
import { DictionaryService } from 'src/cm-services/public-api';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { ClaimsGeneralComponent } from './general.component';

describe('ClaimsGeneralComponent', () => {
  let component: ClaimsGeneralComponent;
  let fixture: ComponentFixture<ClaimsGeneralComponent>;
  let fb: UntypedFormBuilder;

  const modalServiceMock = jasmine.createSpyObj('BsModalService', ['show']);
  const uiControlComponentServiceMock = jasmine.createSpyObj('UIControlComponentService', [
    'addUIControlNameToList',
    'clearUIControlList',
    'onUIControlValueChange',
  ]);

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ClaimsGeneralComponent, ReactiveFormsModule],
      providers: [
        { provide: BsModalService, useValue: modalServiceMock },
        { provide: UIControlComponentService, useValue: uiControlComponentServiceMock },
        {
          provide: DictionaryService,
          useValue: jasmine.createSpyObj('DictionaryService', {
            getDictLookup: of({ DictLookupResults: [] }),
            getDictionaries: of([]),
          }),
        },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fb = TestBed.inject(UntypedFormBuilder);
    fixture = TestBed.createComponent(ClaimsGeneralComponent);
    component = fixture.componentInstance;
    component.theForm = fb.group({
      DateEntered: [''],
      Service: [{ OID: 0, Code: '', Name: '' }],
      Department: [{ OID: 0, Code: '', Name: '' }],
      Facility: [{ OID: 0, Code: '', Name: '' }],
      ClaimNo: [''],
      ClaimType: [{ OID: 0, Code: '', Name: '' }],
      InjuryType: [{ OID: 0, Code: '', Name: '' }],
      LegalType: [{ OID: 0, Code: '', Name: '' }],
      DateOfEvent: [''],
      EventNo: [''],
      QMNo: [''],
      Manager: [{ OID: 0, Code: '', Name: '' }],
      Plaintiff: [''],
      InsuranceCompany: [{ OID: 0, Code: '', Name: '' }],
    });
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    // isNonPatient defaults to false — Facility is not mandatory unless the parent sets it based on route context
    it('should default isNonPatient to false', () => {
      expect(component.isNonPatient).toBeFalse();
    });
  });

  describe('@Input isNonPatient (drives Facility mandatory asterisk)', () => {
    it('should reflect true when the parent sets isNonPatient (non-patient mode: Facility becomes mandatory)', () => {
      component.isNonPatient = true;
      expect(component.isNonPatient).toBeTrue();
    });

    it('should reflect false when the parent leaves isNonPatient unset (patient mode: Facility optional)', () => {
      expect(component.isNonPatient).toBeFalse();
    });
  });

  describe('onClaimDateChange (@Output claimDateChanged)', () => {
    // Date Entered changing triggers the parent's generateClaimNumber() auto-generation flow
    it('should emit claimDateChanged when the Date Entered control changes', () => {
      let emitted = false;
      component.claimDateChanged.subscribe(() => (emitted = true));
      component.onClaimDateChange();
      expect(emitted).toBeTrue();
    });
  });
});
