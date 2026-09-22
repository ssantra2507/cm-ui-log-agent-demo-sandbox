import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, UntypedFormArray } from '@angular/forms';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { BsModalService } from 'ngx-bootstrap/modal';
import { AuthService, CoreService as ApiCoreService, HomeService, QMService, NeonatalService } from 'projects/cm-midas-api';
import { DictionaryService as ApiDictionaryService } from 'projects/cm-midas-api/api/dictionary.service';
import { AuthenticationService, CoreService } from 'src/cm-services/public-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { TreatmentTabComponent } from './treatment-tab.component';

describe('TreatmentTabComponent', () => {
  let component: TreatmentTabComponent;
  let fixture: ComponentFixture<TreatmentTabComponent>;
  let fb: FormBuilder;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        HttpClientTestingModule,
        TreatmentTabComponent,
        ReactiveFormsModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot(),
      ],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        FormBuilder,
        CMValidators,
        BsModalService,
        HomeService,
        CoreService,
        ApiCoreService,
        AuthService,
        QMService,
        NeonatalService,
        AuthenticationService,
        ApiDictionaryService,
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({}) } } },
      ],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    }).compileComponents();

    fixture = TestBed.createComponent(TreatmentTabComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fb = TestBed.inject(FormBuilder);

    component.theForm = fb.group({
      Treatment: [''],
      LevelOfCare: [{ OID: 0, Code: '', Name: '' }],
      DateOfDeath: [''],
      OffWork: fb.array([]),
      Restriction: fb.array([]),
    });
  });

  afterEach(() => {
    httpMock?.match(() => true);
    fixture?.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // verifies getArray resolves a named FormArray off theForm (bound into cm-eh-expandable-grid's
  // [theForm]/arrayName inputs, and read back by the Computed Days display)
  describe('getArray', () => {
    it('should return the OffWork FormArray', () => {
      expect(component.getArray('OffWork')).toBe(component.theForm.get('OffWork') as UntypedFormArray);
    });

    it('should return the Restriction FormArray', () => {
      expect(component.getArray('Restriction')).toBe(component.theForm.get('Restriction') as UntypedFormArray);
    });
  });

  // verifies the row builders passed to cm-eh-expandable-grid's [rowBuilder] input produce the
  // expected row shape (add/remove/duplicate/expand/invalid-row containment now live in the shared
  // grid component itself — see eh-expandable-grid.component.spec.ts)
  describe('offWorkRowBuilder / restrictionRowBuilder', () => {
    it('should build an Off Work row with DateFrom, DateTo, ComputedDays, and Duration controls', () => {
      const row = component.offWorkRowBuilder();

      expect(row.get('DateFrom')).toBeTruthy();
      expect(row.get('DateTo')).toBeTruthy();
      expect(row.get('ComputedDays')).toBeTruthy();
      expect(row.get('Duration')).toBeTruthy();
    });

    it('should build a Restriction row with RestrictionFromDate, RestrictionToDate, RestrictionComputedDays, and RestrictionDuration controls', () => {
      const row = component.restrictionRowBuilder();

      expect(row.get('RestrictionFromDate')).toBeTruthy();
      expect(row.get('RestrictionToDate')).toBeTruthy();
      expect(row.get('RestrictionComputedDays')).toBeTruthy();
      expect(row.get('RestrictionDuration')).toBeTruthy();
    });
  });

  // verifies computedDays = DateTo - DateFrom (DaysCalc, WorkersComp.vb:2943), including its guard-clause branches
  describe('computedDays', () => {
    it('should return the empty string when fromValue is falsy', () => {
      expect(component.computedDays('', '01/10/2024')).toEqual('');
    });

    it('should return the empty string when toValue is falsy', () => {
      expect(component.computedDays('01/01/2024', '')).toEqual('');
    });

    it('should return the empty string when fromValue is an invalid date', () => {
      expect(component.computedDays('not-a-date', '01/10/2024')).toEqual('');
    });

    it('should return the empty string when toValue is an invalid date', () => {
      expect(component.computedDays('01/01/2024', 'not-a-date')).toEqual('');
    });

    it('should compute the day difference for a valid date range', () => {
      expect(component.computedDays('01/01/2024', '01/10/2024')).toEqual('9');
    });

    it('should return the empty string when the difference is negative (DateTo before DateFrom)', () => {
      expect(component.computedDays('01/10/2024', '01/01/2024')).toEqual('');
    });

    it('should return "0" when DateFrom equals DateTo', () => {
      expect(component.computedDays('01/01/2024', '01/01/2024')).toEqual('0');
    });
  });

  // verifies ngOnInit wires theForm.valueChanges into the offWorkDays/restrictionDays signals, writing
  // the computed value onto each row's own ComputedDays/RestrictionComputedDays control too (so save
  // doesn't serialize '' and blank the stored node)
  describe('recomputeDays (via ngOnInit subscription)', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should populate offWorkDays for each OffWork row and write it onto ComputedDays', () => {
      component.getArray('OffWork').push(component.offWorkRowBuilder());
      component.getArray('OffWork').at(0).patchValue({ DateFrom: '01/01/2024', DateTo: '01/10/2024' });

      expect(component.offWorkDays()).toEqual(['9']);
      expect(component.getArray('OffWork').at(0).get('ComputedDays').value).toEqual('9');
    });

    it('should populate restrictionDays for each Restriction row and write it onto RestrictionComputedDays', () => {
      component.getArray('Restriction').push(component.restrictionRowBuilder());
      component.getArray('Restriction').at(0).patchValue({
        RestrictionFromDate: '01/01/2024',
        RestrictionToDate: '01/05/2024',
      });

      expect(component.restrictionDays()).toEqual(['4']);
      expect(component.getArray('Restriction').at(0).get('RestrictionComputedDays').value).toEqual('4');
    });
  });
});
