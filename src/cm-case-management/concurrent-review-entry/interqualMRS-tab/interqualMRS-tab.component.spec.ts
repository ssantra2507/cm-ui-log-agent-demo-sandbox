import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { InterqualMRSTabComponent } from './interqualMRS-tab.component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { FormBuilder, FormControl, FormGroup, ReactiveFormsModule, UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  HCMService,
  HelpService as ApiHelpService,
  HomeService,
  InterQualIntegrationService,
  PatientService,
} from 'projects/cm-midas-api';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { CommonModule } from '@angular/common';
import { AuthenticationService } from 'src/cm-services/public-api';
import { RulesService } from 'src/cm-services/core/rules.service';
import { Subscription } from 'rxjs';

describe('InterqualMRSTabComponent', () => {
  let component: InterqualMRSTabComponent;
  let fixture: ComponentFixture<InterqualMRSTabComponent>;
  let formBuilder: FormBuilder;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        HttpClientTestingModule,
        InterqualMRSTabComponent,
        CmCoreModule,
        CommonModule,
        ToastrModule.forRoot(),
        NgIdleKeepaliveModule.forRoot(),
        ReactiveFormsModule,
      ],
      providers: [ApiAuthService, ApiCoreService, ApiHelpService, AuthenticationService, BsModalRef, BsModalService, FormBuilder, HCMService, HomeService, InterQualIntegrationService, NgbModal, PatientService, RulesService],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    }).compileComponents();

    fixture = TestBed.createComponent(InterqualMRSTabComponent);
    component = fixture.componentInstance;
    formBuilder = TestBed.inject(FormBuilder);
    component.fb = formBuilder;
    component.theForm = formBuilder.group({
      InterQualMRS: formBuilder.array([
        formBuilder.group({
          INTERQUALEpisodeDay: [{ Name: 'Day 1' }],
          INTERQUALREVIEWID: ['REV001'],
          INTERQUALReviewRESULTS: [''],
          INTERQUALReviewExpiration: [''],
          INTERQUALReviewSource: [''],
          INTERQUALCRITERIACriteriaStatus: [''],
          INTERQUALReviewStatus: [{ Name: '' }],
          INTERQUALCRITERIASubset: [''],
        }),
      ]),
    });
    fixture.detectChanges();
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock?.match(() => true); // drain pending requests without flushing to prevent NG0205/TypeErrors
    fixture?.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('ngOnInit', () => {
    it('should build patientInfo when patientData is provided', () => {
      component.patientData = {
        Info: {
          Name: 'Doe,John',
          Sex: 'M',
          DOB: '01/01/1990',
          EncLevelID: 'ENC001',
          EncounterOID: 1,
        },
      } as any;
      component.theData = { ConcurrentReviews: [{ InterQualMRS: [{ INTERQUALREVIEWID: 'REV1' }] }] };
      component.theModel = { EncounterOID: 1 };
      component.ngOnInit();
      expect(component.patientInfo).toBeDefined();
      expect(component.patientInfo.Gender).toBe('MALE');
    });

    it('should set Gender to FEMALE for Sex F', () => {
      component.patientData = {
        Info: { Name: 'Doe,Jane', Sex: 'F', DOB: '01/01/1990', EncLevelID: 'ENC001' },
      } as any;
      component.theData = { ConcurrentReviews: [{ InterQualMRS: [] }] };
      component.theModel = { EncounterOID: 1 };
      component.ngOnInit();
      expect(component.patientInfo.Gender).toBe('FEMALE');
    });

    it('should set Gender to OTHER for non-M/F Sex', () => {
      component.patientData = {
        Info: { Name: 'Doe,Pat', Sex: 'U', DOB: '01/01/1990', EncLevelID: 'ENC001' },
      } as any;
      component.theData = { ConcurrentReviews: [{ InterQualMRS: [] }] };
      component.theModel = { EncounterOID: 1 };
      component.ngOnInit();
      expect(component.patientInfo.Gender).toBe('OTHER');
    });

    it('should keep patientInfo null when patientData is not provided', () => {
      component.patientData = null;
      component.theData = { ConcurrentReviews: [{ InterQualMRS: [] }] };
      component.theModel = {};
      component.ngOnInit();
      expect(component.patientInfo).toBeNull();
    });

    it('should filter interQualMRSData to exclude empty INTERQUALREVIEWID', () => {
      component.patientData = null;
      component.theData = {
        ConcurrentReviews: [{
          InterQualMRS: [
            { INTERQUALREVIEWID: 'REV1' },
            { INTERQUALREVIEWID: '' },
            { INTERQUALREVIEWID: 'REV2' },
          ],
        }],
      };
      component.theModel = {};
      component.ngOnInit();
      expect(component.interQualMRSData.length).toBe(2);
    });

    it('should fallback to theModel when theData has no InterQualMRS', () => {
      component.patientData = null;
      component.theData = { ConcurrentReviews: [{ InterQualMRS: null }] };
      component.theModel = {
        ConcurrentReviews: [{ InterQualMRS: [{ INTERQUALREVIEWID: 'REV3' }] }],
      };
      component.ngOnInit();
      expect(component.interQualMRSData.length).toBe(1);
    });

    it('should default to empty array when neither has InterQualMRS', () => {
      component.patientData = null;
      component.theData = null;
      component.theModel = null;
      component.ngOnInit();
      expect(component.interQualMRSData).toEqual([]);
    });
  });

  describe('getRowDetailLabel', () => {
    it('should return label with Name when INTERQUALEpisodeDay has Name', () => {
      component.currentRow = 0;
      const result = component.getRowDetailLabel();
      expect(result).toBe('Details for Day 1');
    });

    it('should return "Details for ..." when INTERQUALEpisodeDay Name is empty', () => {
      const fa = component.theForm.get('InterQualMRS') as UntypedFormArray;
      (fa.at(0) as UntypedFormGroup).get('INTERQUALEpisodeDay').setValue({ Name: '' });
      component.currentRow = 0;
      const result = component.getRowDetailLabel();
      expect(result).toBe('Details for ...');
    });

    it('should return empty string when currentFormGroup is null (invalid index)', () => {
      component.currentRow = 99;
      const result = component.getRowDetailLabel();
      expect(result).toBe('');
    });
  });

  describe('deleteItem', () => {
    beforeEach(() => {
      component.interQualMRSData = [
        { INTERQUALREVIEWID: 'REV1' },
        { INTERQUALREVIEWID: 'REV2' },
      ] as any;
      // Add a second form group to the array
      const fa = component.theForm.get('InterQualMRS') as UntypedFormArray;
      fa.push(formBuilder.group({
        INTERQUALEpisodeDay: [{ Name: 'Day 2' }],
        INTERQUALREVIEWID: ['REV002'],
        INTERQUALReviewRESULTS: [''],
        INTERQUALReviewExpiration: [''],
        INTERQUALReviewSource: [''],
        INTERQUALCRITERIACriteriaStatus: [''],
        INTERQUALReviewStatus: [{ Name: '' }],
        INTERQUALCRITERIASubset: [''],
      }));
    });

    it('should splice item from interQualMRSData at given index', () => {
      component.deleteItem(1);
      expect(component.interQualMRSData.length).toBe(1);
      expect((component.interQualMRSData[0] as any).INTERQUALREVIEWID).toBe('REV1');
    });

    it('should set currentRow to index - 1 when index > 0', () => {
      component.deleteItem(1);
      expect(component.currentRow).toBe(0);
    });

    it('should set currentRow to last index when index is 0 and data remains', () => {
      component.deleteItem(0);
      expect(component.currentRow).toBe(0);
    });
  });

  describe('editInterQualMRS', () => {
    it('should set reviewMode to review ID when status is Completed', () => {
      const rowData = {
        INTERQUALReviewStatus: { Name: 'Completed' },
        INTERQUALREVIEWID: 'REV123',
      };
      spyOn(component, 'processInterQualMRS');
      component.editInterQualMRS(0, rowData);
      expect(component.reviewMode).toBe('REV123');
    });

    it('should set reviewMode to review ID when status is In Progress', () => {
      const rowData = {
        INTERQUALReviewStatus: { Name: 'In Progress' },
        INTERQUALREVIEWID: 'REV456',
      };
      spyOn(component, 'processInterQualMRS');
      component.editInterQualMRS(0, rowData);
      expect(component.reviewMode).toBe('REV456');
    });

    it('should set reviewMode to empty string for unknown status', () => {
      const rowData = {
        INTERQUALReviewStatus: { Name: 'Unknown' },
        INTERQUALREVIEWID: 'REV789',
      };
      spyOn(component, 'processInterQualMRS');
      component.editInterQualMRS(0, rowData);
      expect(component.reviewMode).toBe('');
    });
  });

  describe('ngOnDestroy', () => {
    it('should unsubscribe interQualMRSSub when it exists', () => {
      component['interQualMRSSub'] = new Subscription();
      const spy = spyOn(component['interQualMRSSub'], 'unsubscribe');
      component.ngOnDestroy();
      expect(spy).toHaveBeenCalled();
    });

    it('should unsubscribe finishedSubscriber when it exists', () => {
      component.finishedSubscriber = new Subscription();
      const spy = spyOn(component.finishedSubscriber, 'unsubscribe');
      component.ngOnDestroy();
      expect(spy).toHaveBeenCalled();
    });

    it('should not throw when subscriptions are undefined', () => {
      component['interQualMRSSub'] = undefined;
      component.finishedSubscriber = undefined;
      expect(() => component.ngOnDestroy()).not.toThrow();
    });
  });
});
