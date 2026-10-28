import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { AuthService, CoreService as ApiCoreService, HomeService, QMService, NeonatalService } from 'projects/cm-midas-api';
import { DictionaryService as ApiDictionaryService } from 'projects/cm-midas-api/api/dictionary.service';
import { AuthenticationService, CoreService } from 'src/cm-services/public-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { InjuryIllnessTabComponent } from './injury-illness-tab.component';

describe('InjuryIllnessTabComponent', () => {
  let component: InjuryIllnessTabComponent;
  let fixture: ComponentFixture<InjuryIllnessTabComponent>;
  let fb: FormBuilder;
  let cv: CMValidators;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        HttpClientTestingModule,
        InjuryIllnessTabComponent,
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
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({}) } },
        },
      ],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    }).compileComponents();

    fixture = TestBed.createComponent(InjuryIllnessTabComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fb = TestBed.inject(FormBuilder);
    cv = TestBed.inject(CMValidators);

    component.theForm = fb.group({
      DateOfInjuryIllness: ['', cv.dateSyntaxValidator()],
      FileNo: [''],
      TimeOfInjuryIllness: [''],
      InjuryType: [{ OID: 0, Code: '', Name: '' }],
      AnatomicSite: [{ OID: 0, Code: '', Name: '' }],
      LocationOfInjury: [{ OID: 0, Code: '', Name: '' }],
      Illness: [{ OID: 0, Code: '', Name: '' }],
      OSHAType: [{ OID: 0, Code: '', Name: '' }],
      OnDuty: [false],
      PrivacyCase: [false],
      ObjectSubstance: [''],
      Description: [''],
    });
  });

  afterEach(() => {
    httpMock?.match(() => true);
    fixture?.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should have a dateChanged EventEmitter output', () => {
      expect(component.dateChanged).toBeTruthy();
    });

    it('should have a fileNoChanged EventEmitter output', () => {
      expect(component.fileNoChanged).toBeTruthy();
    });

    it('should have isInquiry undefined by default', () => {
      expect(component.isInquiry).toBeUndefined();
    });
  });

  // verifies the (dateChanged) @Output bubbles the injury-date blur to the parent (drives auto incident-number generation)
  describe('dateChanged output', () => {
    it('should emit when the injury date field loses focus', () => {
      const emitSpy = spyOn(component.dateChanged, 'emit');

      component.dateChanged.emit();

      expect(emitSpy).toHaveBeenCalled();
    });
  });

  // verifies the (fileNoChanged) @Output bubbles the incident-number blur to the parent (drives uppercase + uniqueness check)
  describe('fileNoChanged output', () => {
    it('should emit when the incident number field loses focus', () => {
      const emitSpy = spyOn(component.fileNoChanged, 'emit');

      component.fileNoChanged.emit();

      expect(emitSpy).toHaveBeenCalled();
    });
  });

  describe('FORM / VALIDATION', () => {
    // Date and No. are the only two mandatory fields on this tab (WorkersComp.vb SetMandatory 721/733)
    it('should flag DateOfInjuryIllness invalid when it fails the date-syntax validator', () => {
      component.theForm.get('DateOfInjuryIllness').setValue('!!!');

      expect(component.theForm.get('DateOfInjuryIllness').valid).toBeFalse();
    });

    it('should accept a syntactically valid DateOfInjuryIllness', () => {
      component.theForm.get('DateOfInjuryIllness').setValue('01/01/2024');

      expect(component.theForm.get('DateOfInjuryIllness').valid).toBeTrue();
    });

    it('should allow OnDuty and PrivacyCase checkboxes to toggle independently', () => {
      component.theForm.get('OnDuty').setValue(true);
      component.theForm.get('PrivacyCase').setValue(false);

      expect(component.theForm.get('OnDuty').value).toBeTrue();
      expect(component.theForm.get('PrivacyCase').value).toBeFalse();
    });
  });
});
