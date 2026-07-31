import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { InterqualMRSTabComponent } from './interqualMRS-tab.component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { FormBuilder, ReactiveFormsModule, UntypedFormArray, UntypedFormGroup } from '@angular/forms';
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
import { of, Subject, Subscription } from 'rxjs';

describe('InterqualMRSTabComponent', () => {
  let component: InterqualMRSTabComponent;
  let fixture: ComponentFixture<InterqualMRSTabComponent>;
  let formBuilder: FormBuilder;
  let httpMock: HttpTestingController;

  const formGroupTemplate = {
    INTERQUALEpisodeDay: [{ Name: 'Day 1' }],
    INTERQUALREVIEWID: ['REV001'],
    INTERQUALReviewRESULTS: [''],
    INTERQUALReviewExpiration: [''],
    INTERQUALReviewSource: [''],
    INTERQUALCRITERIACriteriaStatus: [''],
    INTERQUALReviewStatus: [{ Name: '' }],
    INTERQUALCRITERIASubset: [''],
  };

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
        formBuilder.group({ ...formGroupTemplate }),
      ]),
    });
    fixture.detectChanges();
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock?.match(() => true);
    fixture?.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should have default reviewMode as New', () => {
      expect(component.reviewMode).toBe('New');
    });

    it('should have default episodeID as 0', () => {
      expect(component.episodeID).toBe(0);
    });

    it('should have null patientInfo by default', () => {
      expect(component.patientInfo).toBeNull();
    });

    it('should have empty interQualMRSData by default', () => {
      expect(component.interQualMRSData).toEqual([]);
    });

    it('should have currentFormGroup set after view init (template calls getRowDetailLabel)', () => {
      expect(component['currentFormGroup']).toBeTruthy();
    });

    it('should have empty selectedRows by default', () => {
      expect(component['selectedRows']).toEqual([]);
    });

    it('should have isInquiry undefined by default', () => {
      expect(component.isInquiry).toBeUndefined();
    });

    it('should have disableFields undefined by default', () => {
      expect(component.disableFields).toBeUndefined();
    });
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

    it('should set encounterID and reviewMode via buildPatientInfo when patientData provided', () => {
      component.patientData = {
        Info: { Name: 'Smith,Alice', Sex: 'F', DOB: '05/15/1985', EncLevelID: 'ENC010' },
      } as any;
      component.theModel = { EncounterOID: 42 };
      component.theData = { ConcurrentReviews: [{ InterQualMRS: [] }] };
      component.ngOnInit();
      expect(component.encounterID).toBe(42);
      expect(component.reviewMode).toBe('');
    });

    it('should parse FirstName and LastName from comma-separated Name', () => {
      component.patientData = {
        Info: { Name: 'Johnson,Robert', Sex: 'M', DOB: '03/20/1970', EncLevelID: 'ENC005' },
      } as any;
      component.theModel = { EncounterOID: 10 };
      component.theData = { ConcurrentReviews: [{ InterQualMRS: [] }] };
      component.ngOnInit();
      expect(component.patientInfo.FirstName).toBe('Robert');
      expect(component.patientInfo.LastName).toBe('Johnson');
      expect(component.patientInfo.UID).toBe('ENC005');
      expect(component.patientInfo.Name).toBe('Johnson,Robert');
    });

    it('should fallback to theModel when theData ConcurrentReviews entry has no InterQualMRS', () => {
      component.patientData = null;
      component.theData = { ConcurrentReviews: [{ InterQualMRS: undefined }] };
      component.theModel = {
        ConcurrentReviews: [{ InterQualMRS: [{ INTERQUALREVIEWID: 'MOD1' }] }],
      };
      component.ngOnInit();
      expect(component.interQualMRSData.length).toBe(1);
    });
  });

  describe('buildPatientInfo (private)', () => {
    it('should set empty patientInfo when restrictPHI is Y and patDemo is null', () => {
      component.theModel = { EncounterOID: 5 } as any;
      const result = component['buildPatientInfo'](null, 'Y');
      expect(result).toEqual({
        FirstName: '',
        LastName: '',
        Gender: '',
        DOB: '',
        UID: '',
        Name: '',
      });
    });

    it('should overwrite restrictPHI block when patDemo is truthy', () => {
      component.theModel = { EncounterOID: 5 } as any;
      const patDemo = {
        Info: { Name: 'Doe,John', Sex: 'M', DOB: '01/01/1990', EncLevelID: 'ENC001' },
      } as any;
      const result = component['buildPatientInfo'](patDemo, 'Y');
      expect(result.FirstName).toBe('John');
      expect(result.Gender).toBe('MALE');
    });

    it('should set reviewMode to empty string', () => {
      component.theModel = { EncounterOID: 7 } as any;
      component.reviewMode = 'New';
      component['buildPatientInfo']({
        Info: { Name: 'Test,User', Sex: 'F', DOB: '01/01/2000', EncLevelID: 'E1' },
      } as any);
      expect(component.reviewMode).toBe('');
    });

    it('should set encounterID from theModel', () => {
      component.theModel = { EncounterOID: 99 } as any;
      component['buildPatientInfo']({
        Info: { Name: 'A,B', Sex: 'M', DOB: '01/01/2000', EncLevelID: 'E2' },
      } as any);
      expect(component.encounterID).toBe(99);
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

    it('should return "Details for ..." when INTERQUALEpisodeDay value is null', () => {
      const fa = component.theForm.get('InterQualMRS') as UntypedFormArray;
      (fa.at(0) as UntypedFormGroup).get('INTERQUALEpisodeDay').setValue(null);
      component.currentRow = 0;
      const result = component.getRowDetailLabel();
      expect(result).toBe('Details for ...');
    });

    it('should return "Details for ..." when INTERQUALEpisodeDay value has no Name property', () => {
      const fa = component.theForm.get('InterQualMRS') as UntypedFormArray;
      (fa.at(0) as UntypedFormGroup).get('INTERQUALEpisodeDay').setValue({});
      component.currentRow = 0;
      const result = component.getRowDetailLabel();
      expect(result).toBe('Details for ...');
    });
  });

  describe('getCurrentFormGroup (private)', () => {
    it('should set currentFormGroup from form array at currentRow', () => {
      component.currentRow = 0;
      component['getCurrentFormGroup']();
      expect(component['currentFormGroup']).toBeTruthy();
      expect(component['currentFormGroup'].get('INTERQUALREVIEWID')).toBeTruthy();
    });

    it('should set currentFormGroup to undefined when currentRow is out of range', () => {
      component.currentRow = 99;
      component['getCurrentFormGroup']();
      expect(component['currentFormGroup']).toBeUndefined();
    });
  });

  describe('setCurrentRow', () => {
    it('should set currentRow and update currentFormGroup', () => {
      component.setCurrentRow(0);
      expect(component.currentRow).toBe(0);
      expect(component['currentFormGroup']).toBeTruthy();
    });

    it('should handle out-of-range index gracefully', () => {
      component.setCurrentRow(50);
      expect(component.currentRow).toBe(50);
      expect(component['currentFormGroup']).toBeUndefined();
    });
  });

  describe('onRowSelect', () => {
    it('should set selectedRows from table selection when event is truthy', () => {
      component.interQualTable = { selection: [{ id: 1 }] } as any;
      component.onRowSelect({ data: {} });
      expect(component['selectedRows']).toEqual([{ id: 1 }] as any);
    });

    it('should not update selectedRows when event is falsy', () => {
      component['selectedRows'] = [{ id: 'old' }] as any;
      component.onRowSelect(null);
      expect(component['selectedRows']).toEqual([{ id: 'old' }] as any);
    });

    it('should not update selectedRows when event is undefined', () => {
      component['selectedRows'] = [];
      component.onRowSelect(undefined);
      expect(component['selectedRows']).toEqual([]);
    });
  });

  describe('addNewInterQualMRS', () => {
    it('should set reviewMode to New and currentRow to data length', () => {
      component.interQualMRSData = [{ id: 1 }, { id: 2 }] as any;
      spyOn(component, 'processInterQualMRS');
      component.addNewInterQualMRS();
      expect(component.reviewMode).toBe('New');
      expect(component.currentRow).toBe(2);
      expect(component.processInterQualMRS).toHaveBeenCalled();
    });

    it('should set currentRow to 0 when interQualMRSData is empty', () => {
      component.interQualMRSData = [];
      spyOn(component, 'processInterQualMRS');
      component.addNewInterQualMRS();
      expect(component.currentRow).toBe(0);
    });
  });

  describe('bookViewInterQualMRS', () => {
    it('should set reviewMode to Book and call processInterQualMRS', () => {
      spyOn(component, 'processInterQualMRS');
      component.bookViewInterQualMRS();
      expect(component.reviewMode).toBe('Book');
      expect(component.processInterQualMRS).toHaveBeenCalled();
    });
  });

  describe('editInterQualMRS', () => {
    beforeEach(() => {
      spyOn(component, 'processInterQualMRS');
    });

    it('should set reviewMode to review ID when status is Completed', () => {
      const rowData = {
        INTERQUALReviewStatus: { Name: 'Completed' },
        INTERQUALREVIEWID: 'REV123',
      };
      component.editInterQualMRS(0, rowData);
      expect(component.reviewMode).toBe('REV123');
    });

    it('should set reviewMode to review ID when status is In Progress', () => {
      const rowData = {
        INTERQUALReviewStatus: { Name: 'In Progress' },
        INTERQUALREVIEWID: 'REV456',
      };
      component.editInterQualMRS(0, rowData);
      expect(component.reviewMode).toBe('REV456');
    });

    it('should set reviewMode to review ID when status is In Primary', () => {
      const rowData = {
        INTERQUALReviewStatus: { Name: 'In Primary' },
        INTERQUALREVIEWID: 'REV_PRIMARY',
      };
      component.editInterQualMRS(0, rowData);
      expect(component.reviewMode).toBe('REV_PRIMARY');
    });

    it('should set reviewMode to review ID when status is Pending Secondary', () => {
      const rowData = {
        INTERQUALReviewStatus: { Name: 'Pending Secondary' },
        INTERQUALREVIEWID: 'REV_SECONDARY',
      };
      component.editInterQualMRS(0, rowData);
      expect(component.reviewMode).toBe('REV_SECONDARY');
    });

    it('should set reviewMode to empty string for unknown status', () => {
      const rowData = {
        INTERQUALReviewStatus: { Name: 'Unknown' },
        INTERQUALREVIEWID: 'REV789',
      };
      component.editInterQualMRS(0, rowData);
      expect(component.reviewMode).toBe('');
    });

    it('should set selectedRows from interQualTable selection', () => {
      component.interQualTable = { selection: { id: 'sel1' } } as any;
      const rowData = { INTERQUALReviewStatus: { Name: 'Completed' }, INTERQUALREVIEWID: 'R1' };
      component.editInterQualMRS(0, rowData);
      expect(component['selectedRows']).toEqual([{ id: 'sel1' }] as any);
    });

    it('should call setCurrentRow and processInterQualMRS', () => {
      spyOn(component, 'setCurrentRow').and.callThrough();
      const rowData = { INTERQUALReviewStatus: { Name: 'Completed' }, INTERQUALREVIEWID: 'R1' };
      component.editInterQualMRS(1, rowData);
      expect(component.setCurrentRow).toHaveBeenCalledWith(1);
      expect(component.processInterQualMRS).toHaveBeenCalled();
    });

    it('should set reviewMode to empty when status Name is null', () => {
      const rowData = {
        INTERQUALReviewStatus: { Name: null },
        INTERQUALREVIEWID: 'REV999',
      };
      component.editInterQualMRS(0, rowData);
      expect(component.reviewMode).toBe('');
    });
  });

  describe('processInterQualMRS', () => {
    let mockReviewSaved: Subject<any>;
    let mockModalRef: any;
    let showSpy: jasmine.Spy;

    beforeEach(() => {
      mockReviewSaved = new Subject();
      mockModalRef = {
        content: { reviewSaved: mockReviewSaved.asObservable() },
        hide: jasmine.createSpy('hide'),
      };
      showSpy = spyOn(component['modalService'], 'show').and.returnValue(mockModalRef);
      component.theModel = { EncounterOID: 10 } as any;
      component.patientInfo = { FirstName: 'John', LastName: 'Doe', Gender: 'MALE', DOB: '01/01/1990', UID: 'E1', Name: 'Doe,John' };
    });

    it('should show modal with ReviewComponent and correct options', () => {
      component.reviewMode = 'New';
      component.processInterQualMRS();
      expect(showSpy).toHaveBeenCalled();
      const callArgs = showSpy.calls.mostRecent().args;
      expect(callArgs[1].initialState.encounterId).toBe(10);
      expect(callArgs[1].initialState.reviewMode).toBe('New');
    });

    it('should subscribe to reviewSaved and call onReviewSaved when res is truthy', () => {
      spyOn(component, 'onReviewSaved');
      component.processInterQualMRS();
      const mockData = { uuid: 'UUID1', reviewXML: '<xml/>' };
      mockReviewSaved.next(mockData);
      expect(component.onReviewSaved).toHaveBeenCalledWith(mockData);
    });

    it('should not call onReviewSaved when res is falsy', () => {
      spyOn(component, 'onReviewSaved');
      component.processInterQualMRS();
      mockReviewSaved.next(null);
      expect(component.onReviewSaved).not.toHaveBeenCalled();
    });

    it('should set finishedSubscriber from the subscription', () => {
      component.processInterQualMRS();
      expect(component.finishedSubscriber).toBeDefined();
    });
  });

  describe('startInterQualMRSBookView', () => {
    let mockReviewSaved: Subject<any>;
    let mockModalRef: any;
    let showSpy: jasmine.Spy;

    beforeEach(() => {
      mockReviewSaved = new Subject();
      mockModalRef = {
        content: { reviewSaved: mockReviewSaved.asObservable() },
        hide: jasmine.createSpy('hide'),
      };
      showSpy = spyOn(component['modalService'], 'show').and.returnValue(mockModalRef);
      component.theModel = { EncounterOID: 20 } as any;
      component.patientInfo = { FirstName: 'Jane', LastName: 'Doe', Gender: 'FEMALE', DOB: '05/15/1985', UID: 'E2', Name: 'Doe,Jane' };
    });

    it('should show modal with Book reviewMode', () => {
      component.startInterQualMRSBookView();
      const callArgs = showSpy.calls.mostRecent().args;
      expect(callArgs[1].initialState.reviewMode).toBe('Book');
      expect(callArgs[1].initialState.encounterId).toBe(20);
    });

    it('should subscribe to reviewSaved and call onReviewSaved', () => {
      spyOn(component, 'onReviewSaved');
      component.startInterQualMRSBookView();
      mockReviewSaved.next({ uuid: 'U1', reviewXML: '<x/>' });
      expect(component.onReviewSaved).toHaveBeenCalledWith({ uuid: 'U1', reviewXML: '<x/>' });
    });

    it('should not call onReviewSaved when res is falsy', () => {
      spyOn(component, 'onReviewSaved');
      component.startInterQualMRSBookView();
      mockReviewSaved.next(null);
      expect(component.onReviewSaved).not.toHaveBeenCalled();
    });

    it('should set modalRef from show result', () => {
      component.startInterQualMRSBookView();
      expect(component.modalRef).toEqual(mockModalRef);
    });

    it('should use patient-lookup-modal class for modal options', () => {
      component.startInterQualMRSBookView();
      const callArgs = showSpy.calls.mostRecent().args;
      expect(callArgs[1].class).toBe('patient-lookup-modal');
    });
  });

  describe('onReviewSaved', () => {
    const mockApiResponse = {
      Results: 'Met Criteria',
      EpisodeDay: { OID: 1, Name: 'Day 2', Code: 'D2' },
      Expiration: '12/31/2026',
      Source: { OID: 2, Name: 'Source1', Code: 'S1' },
      CriteriaStatus: { OID: 3, Name: 'Met', Code: 'MET' },
      ReviewStatus: { OID: 4, Name: 'Completed', Code: 'COMP' },
      CriteriaSubset: { OID: 5, Name: 'Subset1', Code: 'SUB1' },
      ReviewID: 'REV-NEW-001',
    };

    beforeEach(() => {
      spyOn(component['interQualMRSService'], 'saveInterQualMRSReview').and.returnValue(of(mockApiResponse) as any);
      spyOn(component['rulesService'], 'setInterQualValue');
      component.theModel = { EncounterOID: 10 } as any;
      component.episodeID = 5;
      component.modalRef = { hide: jasmine.createSpy('hide') } as any;
      component.currentRow = 0;
      component['currentFormGroup'] = (component.theForm.get('InterQualMRS') as UntypedFormArray).at(0) as UntypedFormGroup;
    });

    it('should call saveInterQualMRSReview with correct params', () => {
      component.reviewMode = 'Edit';
      component.interQualMRSData = [{}] as any;
      component.onReviewSaved({ uuid: 'UUID-1', reviewXML: '<xml>data</xml>' });
      expect(component['interQualMRSService'].saveInterQualMRSReview).toHaveBeenCalledWith(
        10, 5, { ReviewID: 'UUID-1', ReviewXML: '<xml>data</xml>' }
      );
    });

    it('should call modalRef.hide after setting up subscription', () => {
      component.reviewMode = 'Edit';
      component.interQualMRSData = [{}] as any;
      component.onReviewSaved({ uuid: 'UUID-1', reviewXML: '<xml/>' });
      expect(component.modalRef.hide).toHaveBeenCalled();
    });

    describe('New mode', () => {
      beforeEach(() => {
        component.reviewMode = 'New';
        component.interQualMRSData = [];
        component.interQualMRSTemplate = { ...formGroupTemplate };
        // Unsubscribe form subscription to prevent interference with test expectations
        if (component['formValueSub']) {
          component['formValueSub'].unsubscribe();
          component['formValueSub'] = undefined;
        }
      });

      it('should patch currentFormGroup with interQualData', () => {
        spyOn(component['currentFormGroup'], 'patchValue').and.callThrough();
        component.onReviewSaved({ uuid: 'UUID-NEW', reviewXML: '<xml/>' });
        expect(component['currentFormGroup'].patchValue).toHaveBeenCalled();
      });

      it('should push interQualData to interQualMRSData array', () => {
        component.onReviewSaved({ uuid: 'UUID-NEW', reviewXML: '<xml/>' });
        expect(component.interQualMRSData.length).toBe(1);
        expect((component.interQualMRSData[0] as any).INTERQUALREVIEWID).toBe('REV-NEW-001');
      });

      it('should add a new blank form group to the form array', () => {
        const formArray = component.theForm.get('InterQualMRS') as UntypedFormArray;
        const initialLength = formArray.length;
        component.onReviewSaved({ uuid: 'UUID-NEW', reviewXML: '<xml/>' });
        expect(formArray.length).toBe(initialLength + 1);
      });

      it('should call rulesService.setInterQualValue with correct args', () => {
        component.onReviewSaved({ uuid: 'UUID-NEW', reviewXML: '<xml/>' });
        expect(component['rulesService'].setInterQualValue).toHaveBeenCalledWith(
          component.interQualMRSData[0] as any,
          'InterqualCriteriaStatus'
        );
      });
    });

    describe('Edit mode (reviewID not empty)', () => {
      beforeEach(() => {
        component.reviewMode = 'REV-EDIT-001';
        component.interQualMRSData = [{ INTERQUALREVIEWID: 'OLD-REV' }] as any;
      });

      it('should mark currentFormGroup as touched and dirty', () => {
        spyOn(component['currentFormGroup'], 'markAsTouched');
        spyOn(component['currentFormGroup'], 'markAsDirty');
        component.onReviewSaved({ uuid: 'UUID-EDIT', reviewXML: '<xml/>' });
        expect(component['currentFormGroup'].markAsTouched).toHaveBeenCalled();
        expect(component['currentFormGroup'].markAsDirty).toHaveBeenCalled();
      });

      it('should replace interQualMRSData at currentRow with new data', () => {
        component.onReviewSaved({ uuid: 'UUID-EDIT', reviewXML: '<xml/>' });
        expect((component.interQualMRSData[0] as any).INTERQUALREVIEWID).toBe('REV-NEW-001');
      });

      it('should call rulesService.setInterQualValue', () => {
        component.onReviewSaved({ uuid: 'UUID-EDIT', reviewXML: '<xml/>' });
        expect(component['rulesService'].setInterQualValue).toHaveBeenCalledWith(
          component.interQualMRSData[0] as any,
          'InterqualCriteriaStatus'
        );
      });

      it('should call updateValueAndValidity on currentFormGroup', () => {
        spyOn(component['currentFormGroup'], 'updateValueAndValidity');
        component.onReviewSaved({ uuid: 'UUID-EDIT', reviewXML: '<xml/>' });
        expect(component['currentFormGroup'].updateValueAndValidity).toHaveBeenCalled();
      });
    });

    describe('Neither New nor Edit mode (reviewID is empty)', () => {
      it('should not patch or mark form when reviewMode is not New and reviewID is empty', () => {
        component.reviewMode = 'SomeOther';
        component.interQualMRSData = [{}] as any;
        spyOn(component['currentFormGroup'], 'markAsTouched');
        spyOn(component['currentFormGroup'], 'markAsDirty');
        component.onReviewSaved({ uuid: '', reviewXML: '<xml/>' });
        expect(component['currentFormGroup'].markAsTouched).not.toHaveBeenCalled();
        expect(component['currentFormGroup'].markAsDirty).not.toHaveBeenCalled();
        expect(component['rulesService'].setInterQualValue).not.toHaveBeenCalled();
      });
    });
  });

  describe('deleteItem', () => {
    beforeEach(() => {
      // Unsubscribe form subscription to prevent interference with test expectations
      if (component['formValueSub']) {
        component['formValueSub'].unsubscribe();
        component['formValueSub'] = undefined;
      }
      component.interQualMRSData = [
        { INTERQUALREVIEWID: 'REV1' },
        { INTERQUALREVIEWID: 'REV2' },
      ] as any;
      const fa = component.theForm.get('InterQualMRS') as UntypedFormArray;
      fa.push(formBuilder.group({ ...formGroupTemplate }));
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

    it('should reset the currentFormGroup at the deleted index', () => {
      component.deleteItem(0);
      const fa = component.theForm.get('InterQualMRS') as UntypedFormArray;
      const deletedGroup = fa.at(0) as UntypedFormGroup;
      expect(deletedGroup).toBeTruthy();
    });

    it('should mark deleted form group as touched and dirty', () => {
      const fa = component.theForm.get('InterQualMRS') as UntypedFormArray;
      const group = fa.at(1) as UntypedFormGroup;
      spyOn(group, 'markAsTouched');
      spyOn(group, 'markAsDirty');
      component.deleteItem(1);
      expect(group.markAsTouched).toHaveBeenCalled();
      expect(group.markAsDirty).toHaveBeenCalled();
    });

    it('should not change currentRow when index is 0 and no data remains', () => {
      component.interQualMRSData = [{ INTERQUALREVIEWID: 'ONLY' }] as any;
      component.currentRow = 0; // Ensure currentRow starts at 0
      component.deleteItem(0);
      // interQualMRSData is now empty, so neither branch (index > 0 nor index === 0 && length > 0) is taken
      // currentRow was set to 0 by setCurrentRow(index) at the beginning of deleteItem
      expect(component.currentRow).toBe(0);
      expect(component.interQualMRSData.length).toBe(0);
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

    it('should not throw when only interQualMRSSub exists', () => {
      component['interQualMRSSub'] = new Subscription();
      component.finishedSubscriber = undefined;
      expect(() => component.ngOnDestroy()).not.toThrow();
    });

    it('should not throw when only finishedSubscriber exists', () => {
      component['interQualMRSSub'] = undefined;
      component.finishedSubscriber = new Subscription();
      expect(() => component.ngOnDestroy()).not.toThrow();
    });

    it('should unsubscribe formValueSub when it exists', () => {
      component['formValueSub'] = new Subscription();
      const spy = spyOn(component['formValueSub'], 'unsubscribe');
      component.ngOnDestroy();
      expect(spy).toHaveBeenCalled();
    });
  });

  describe('ngAfterViewInit', () => {
    it('should subscribe to InterQualMRS form array valueChanges', () => {
      component.ngAfterViewInit();
      expect(component['formValueSub']).toBeDefined();
      expect(component['formValueSub'] instanceof Subscription).toBeTrue();
    });

    it('should update interQualMRSData when form values change', () => {
      component.theData = null;
      component.theModel = null;
      component.interQualMRSData = []; // Reset data
      component.ngAfterViewInit();

      const formArray = component.theForm.get('InterQualMRS') as UntypedFormArray;
      formArray.at(0).patchValue({ INTERQUALREVIEWID: 'NEW-REV-001' });

      expect(component.interQualMRSData.length).toBe(1);
      expect((component.interQualMRSData[0] as any).INTERQUALREVIEWID).toBe('NEW-REV-001');
    });

    it('should filter out empty INTERQUALREVIEWID when form changes', () => {
      component.interQualMRSData = []; // Reset data
      component.ngAfterViewInit();

      const formArray = component.theForm.get('InterQualMRS') as UntypedFormArray;
      formArray.push(formBuilder.group({ INTERQUALREVIEWID: '' }));
      formArray.at(0).patchValue({ INTERQUALREVIEWID: 'VALID-REV' });

      expect(component.interQualMRSData.length).toBe(1);
      expect((component.interQualMRSData[0] as any).INTERQUALREVIEWID).toBe('VALID-REV');
    });
  });
});
