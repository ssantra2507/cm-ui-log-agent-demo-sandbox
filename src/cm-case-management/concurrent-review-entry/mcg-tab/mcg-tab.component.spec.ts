import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { MCGTabComponent } from './mcg-tab.component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { FormBuilder, ReactiveFormsModule, UntypedFormArray } from '@angular/forms';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  HCMService,
  HelpService as ApiHelpService,
  HomeService,
  MCGGuidelinesInfo,
  MCGIntegrationService,
  PatientService,
} from 'projects/cm-midas-api';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { CommonModule } from '@angular/common';
import { AuthenticationService } from 'src/cm-services/public-api';
import { NgxSpinnerService } from 'ngx-spinner';
import { of, Subject, Subscription, throwError } from 'rxjs';
import { EventEmitter } from '@angular/core';
import { MCGReviewInfo } from 'src/cm-model/mcg-review-info';

describe('MCGTabComponent', () => {
  let component: MCGTabComponent;
  let fixture: ComponentFixture<MCGTabComponent>;
  let formBuilder: FormBuilder;
  let httpMock: HttpTestingController;
  let mcgIntegrationServiceSpy: jasmine.SpyObj<MCGIntegrationService>;
  let spinnerSpy: jasmine.SpyObj<NgxSpinnerService>;
  let modalRefSpy: jasmine.SpyObj<BsModalRef>;
  let modalService: BsModalService;

  beforeEach(async () => {
    mcgIntegrationServiceSpy = jasmine.createSpyObj('MCGIntegrationService', ['getMCGSummary']);
    spinnerSpy = jasmine.createSpyObj('NgxSpinnerService', ['show', 'hide']);
    modalRefSpy = jasmine.createSpyObj('BsModalRef', ['hide']);

    await TestBed.configureTestingModule({
      imports: [
        HttpClientTestingModule,
        MCGTabComponent,
        CmCoreModule,
        CommonModule,
        ToastrModule.forRoot(),
        NgIdleKeepaliveModule.forRoot(),
        ReactiveFormsModule,
      ],
      providers: [
        ApiAuthService,
        ApiCoreService,
        ApiHelpService,
        AuthenticationService,
        { provide: BsModalRef, useValue: modalRefSpy },
        BsModalService,
        FormBuilder,
        HCMService,
        HomeService,
        { provide: MCGIntegrationService, useValue: mcgIntegrationServiceSpy },
        { provide: NgxSpinnerService, useValue: spinnerSpy },
        PatientService,
      ],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    }).compileComponents();

    fixture = TestBed.createComponent(MCGTabComponent);
    component = fixture.componentInstance;
    formBuilder = TestBed.inject(FormBuilder);
    component.theForm = formBuilder.group({
      MillimanResults: [''],
      MillimanGuidelines: formBuilder.array([]),
    });
    modalService = TestBed.inject(BsModalService);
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
    it('should have default @Input values', () => {
      expect(component.theForm).toBeDefined();
      expect(component.isInquiry).toBeUndefined();
      expect(component.disableFields).toBeUndefined();
      expect(component.patientData).toBeUndefined();
      expect(component.millimanGuidelinesTemplate).toBeUndefined();
      expect(component.theModel).toBeUndefined();
      expect(component.theData).toBeUndefined();
    });

    it('should have default property values', () => {
      expect(component.patientInfo).toBeNull();
      expect(component.appVersion).toBe('11.1');
      expect(component.currentFormGroup).toBeNull();
      expect(component.mcgGuidelines).toEqual([]);
    });
  });

  describe('ngOnInit', () => {
    it('should set mcgGuidelines from theData when available', () => {
      const guidelines = [{ id: 1 }];
      component.theData = { ConcurrentReviews: [{ MillimanGuidelines: guidelines }] };
      component.theModel = null;
      component.ngOnInit();
      expect(component.mcgGuidelines).toEqual(guidelines);
    });

    it('should fall back to theModel when theData has no MillimanGuidelines', () => {
      const guidelines = [{ id: 2 }];
      component.theData = { ConcurrentReviews: [{ MillimanGuidelines: null }] };
      component.theModel = { ConcurrentReviews: [{ MillimanGuidelines: guidelines }] };
      component.ngOnInit();
      expect(component.mcgGuidelines).toEqual(guidelines);
    });

    it('should default to empty array when neither has MillimanGuidelines', () => {
      component.theData = null;
      component.theModel = null;
      component.ngOnInit();
      expect(component.mcgGuidelines).toEqual([]);
    });

    it('should default to empty array when ConcurrentReviews is empty', () => {
      component.theData = { ConcurrentReviews: [] };
      component.theModel = { ConcurrentReviews: [] };
      component.ngOnInit();
      expect(component.mcgGuidelines).toEqual([]);
    });

    it('should use theData over theModel when both have guidelines', () => {
      const dataGuidelines = [{ id: 'data' }];
      const modelGuidelines = [{ id: 'model' }];
      component.theData = { ConcurrentReviews: [{ MillimanGuidelines: dataGuidelines }] };
      component.theModel = { ConcurrentReviews: [{ MillimanGuidelines: modelGuidelines }] };
      component.ngOnInit();
      expect(component.mcgGuidelines).toEqual(dataGuidelines);
    });
  });

  describe('launchMCGReview', () => {
    let showSpy: jasmine.Spy;

    beforeEach(() => {
      component.theModel = { EncounterOID: 100, PatientOID: 200 };
      showSpy = spyOn(component['modalService'], 'show');
      spyOn(sessionStorage, 'getItem').and.callFake((key: string) => {
        if (key === 'EnvConfig') return JSON.stringify({ AppVersion: '11.3' });
        if (key === 'MidasUser') return JSON.stringify({ Name: 'TestUser' });
        return null;
      });
    });

    it('should parse session storage for EnvConfig and MidasUser', () => {
      const exitClicked = new EventEmitter<MCGReviewInfo>();
      showSpy.and.returnValue({ content: { exitClicked }, hide: jasmine.createSpy() } as any);

      component.launchMCGReview();

      expect(sessionStorage.getItem).toHaveBeenCalledWith('EnvConfig');
      expect(sessionStorage.getItem).toHaveBeenCalledWith('MidasUser');
    });

    it('should call modalService.show with correct modal options', () => {
      const exitClicked = new EventEmitter<MCGReviewInfo>();
      showSpy.and.returnValue({ content: { exitClicked }, hide: jasmine.createSpy() } as any);

      component.launchMCGReview();

      expect(showSpy).toHaveBeenCalled();
      const callArgs = showSpy.calls.mostRecent().args;
      const options = callArgs[1];
      expect(options.initialState['encounterID']).toBe(100);
      expect(options.initialState['patientID']).toBe(200);
      expect(options.initialState['userName']).toBe('TestUser');
      expect(options.initialState['appVersion']).toBe('11.3');
      expect(options.class).toBe('patient-lookup-modal');
    });

    it('should subscribe to exitClicked and call onExitClicked when res is truthy', () => {
      const exitClicked = new Subject<MCGReviewInfo>();
      const fakeModalRef = { content: { exitClicked }, hide: jasmine.createSpy() };
      showSpy.and.returnValue(fakeModalRef as any);
      spyOn(component, 'onExitClicked');

      component.launchMCGReview();

      const reviewInfo: MCGReviewInfo = { episodeId: 'ep123' };
      exitClicked.next(reviewInfo);

      expect(component.onExitClicked).toHaveBeenCalledWith(reviewInfo);
    });

    it('should NOT call onExitClicked when res is falsy', () => {
      const exitClicked = new Subject<MCGReviewInfo>();
      const fakeModalRef = { content: { exitClicked }, hide: jasmine.createSpy() };
      showSpy.and.returnValue(fakeModalRef as any);
      spyOn(component, 'onExitClicked');

      component.launchMCGReview();

      exitClicked.next(null);

      expect(component.onExitClicked).not.toHaveBeenCalled();
    });

    it('should handle null sessionStorage values gracefully', () => {
      (sessionStorage.getItem as jasmine.Spy).and.returnValue(null);
      const exitClicked = new EventEmitter<MCGReviewInfo>();
      showSpy.and.returnValue({ content: { exitClicked }, hide: jasmine.createSpy() } as any);

      expect(() => component.launchMCGReview()).not.toThrow();
    });

    it('should store the subscription in finishedSubscriber', () => {
      const exitClicked = new EventEmitter<MCGReviewInfo>();
      showSpy.and.returnValue({ content: { exitClicked }, hide: jasmine.createSpy() } as any);

      component.launchMCGReview();

      expect(component.finishedSubscriber).toBeDefined();
      expect(component.finishedSubscriber instanceof Subscription).toBeTrue();
    });
  });

  describe('onExitClicked', () => {
    const mockData: MCGReviewInfo = { episodeId: 'ep456' };

    beforeEach(() => {
      component.modalRef = modalRefSpy;
    });

    it('should call getMCGSummary with the episodeId', () => {
      const info: MCGGuidelinesInfo = { Guidelines: [], mcgSummary: { Text: '' } } as any;
      mcgIntegrationServiceSpy.getMCGSummary.and.returnValue(of(info) as any);
      component.theModel = { ConcurrentReviews: [{}] };
      component.theData = { ConcurrentReviews: [{}] };

      component.onExitClicked(mockData);

      expect(mcgIntegrationServiceSpy.getMCGSummary).toHaveBeenCalledWith('ep456');
    });

    it('should call updateMCGGrid on success', () => {
      const info: MCGGuidelinesInfo = {
        Guidelines: [{ id: 'g1' }],
        mcgSummary: { Text: 'summary' },
      } as any;
      mcgIntegrationServiceSpy.getMCGSummary.and.returnValue(of(info) as any);
      spyOn(component, 'updateMCGGrid');

      component.onExitClicked(mockData);

      expect(component.updateMCGGrid).toHaveBeenCalledWith(info);
    });

    it('should hide the modal after calling getMCGSummary', () => {
      const info: MCGGuidelinesInfo = { Guidelines: [], mcgSummary: { Text: '' } } as any;
      mcgIntegrationServiceSpy.getMCGSummary.and.returnValue(of(info) as any);
      component.theModel = { ConcurrentReviews: [{}] };
      component.theData = { ConcurrentReviews: [{}] };

      component.onExitClicked(mockData);

      expect(modalRefSpy.hide).toHaveBeenCalled();
    });

    it('should call spinner.hide in finalize on success', () => {
      const info: MCGGuidelinesInfo = { Guidelines: [], mcgSummary: { Text: '' } } as any;
      mcgIntegrationServiceSpy.getMCGSummary.and.returnValue(of(info) as any);
      component.theModel = { ConcurrentReviews: [{}] };
      component.theData = { ConcurrentReviews: [{}] };

      component.onExitClicked(mockData);

      expect(spinnerSpy.hide).toHaveBeenCalled();
    });

    it('should call spinner.hide in finalize on error', () => {
      mcgIntegrationServiceSpy.getMCGSummary.and.returnValue(throwError(() => new Error('fail')));
      spyOn(console, 'error');

      component.onExitClicked(mockData);

      expect(spinnerSpy.hide).toHaveBeenCalled();
    });

    it('should log error to console on getMCGSummary error', () => {
      const testError = new Error('network error');
      mcgIntegrationServiceSpy.getMCGSummary.and.returnValue(throwError(() => testError));
      spyOn(console, 'error');

      component.onExitClicked(mockData);

      expect(console.error).toHaveBeenCalledWith('Error fetching Integration Info:', testError);
    });

    it('should store the subscription in getMCGSummarySub', () => {
      const info: MCGGuidelinesInfo = { Guidelines: [], mcgSummary: { Text: '' } } as any;
      mcgIntegrationServiceSpy.getMCGSummary.and.returnValue(of(info) as any);
      component.theModel = { ConcurrentReviews: [{}] };
      component.theData = { ConcurrentReviews: [{}] };

      component.onExitClicked(mockData);

      expect(component.getMCGSummarySub).toBeDefined();
      expect(component.getMCGSummarySub instanceof Subscription).toBeTrue();
    });
  });

  describe('ismcgEditReview', () => {
    it('should return true when theModel has MillimanGuidelines', () => {
      component.theModel = { ConcurrentReviews: [{ MillimanGuidelines: [{ id: 1 }] }] };
      expect(component.ismcgEditReview()).toBeTrue();
    });

    it('should return true when MillimanResults form value has length > 0', () => {
      component.theModel = { ConcurrentReviews: [{ MillimanGuidelines: [] }] };
      component.theForm.get('MillimanResults').setValue('some results');
      expect(component.ismcgEditReview()).toBeTrue();
    });

    it('should return undefined (falsy) when no guidelines and no results', () => {
      component.theModel = { ConcurrentReviews: [{ MillimanGuidelines: [] }] };
      component.theForm.get('MillimanResults').setValue('');
      expect(component.ismcgEditReview()).toBeFalsy();
    });

    it('should return true when both guidelines and results exist', () => {
      component.theModel = { ConcurrentReviews: [{ MillimanGuidelines: [{ id: 1 }] }] };
      component.theForm.get('MillimanResults').setValue('results');
      expect(component.ismcgEditReview()).toBeTrue();
    });

    it('should handle undefined theModel gracefully', () => {
      component.theModel = undefined;
      component.theForm.get('MillimanResults').setValue('');
      expect(component.ismcgEditReview()).toBeFalsy();
    });

    it('should handle null MillimanResults form control value', () => {
      component.theModel = { ConcurrentReviews: [{ MillimanGuidelines: [] }] };
      component.theForm.get('MillimanResults').setValue(null);
      expect(component.ismcgEditReview()).toBeFalsy();
    });
  });

  describe('clearEmpty', () => {
    it('should handle null input without error', () => {
      expect(() => component.clearEmpty(null)).not.toThrow();
    });

    it('should handle undefined input without error', () => {
      expect(() => component.clearEmpty(undefined)).not.toThrow();
    });

    it('should not modify array with no empty items', () => {
      const arr = [{ a: 1 }, { b: 2 }];
      component.clearEmpty(arr);
      expect(arr.length).toBe(2);
    });

    it('should remove empty objects from the array', () => {
      const arr = [{ a: 1 }, {}, { b: 2 }];
      component.clearEmpty(arr);
      expect(arr.length).toBe(2);
      expect(arr).toEqual([{ a: 1 }, { b: 2 }]);
    });

    it('should handle an array of all empty objects', () => {
      const arr = [{}, {}, {}];
      component.clearEmpty(arr);
      expect(arr.length).toBe(0);
    });

    it('should handle an already-empty array', () => {
      const arr: unknown[] = [];
      component.clearEmpty(arr);
      expect(arr.length).toBe(0);
    });
  });

  describe('updateMCGGrid', () => {
    it('should update mcgGuidelines and MillimanResults from info', () => {
      const info = {
        Guidelines: [{ id: 1 }],
        mcgSummary: { Text: 'summary text' },
      } as any;
      component.theModel = { ConcurrentReviews: [{}] };
      component.theData = { ConcurrentReviews: [{}] };
      component.updateMCGGrid(info);
      expect(component.mcgGuidelines).toEqual([{ id: 1 }]);
      expect(component.theForm.get('MillimanResults').value).toBe('summary text');
    });

    it('should update theModel ConcurrentReviews when not null', () => {
      const info = {
        Guidelines: [{ id: 1 }],
        mcgSummary: { Text: 'test' },
      } as any;
      component.theModel = { ConcurrentReviews: [{}] };
      component.theData = null;
      component.updateMCGGrid(info);
      expect(component.theModel.ConcurrentReviews[0].MillimanGuidelines).toEqual([{ id: 1 }]);
      expect(component.theModel.ConcurrentReviews[0].MillimanResults).toBe('test');
    });

    it('should update theData ConcurrentReviews when not null', () => {
      const info = {
        Guidelines: [{ id: 2 }],
        mcgSummary: { Text: 'data text' },
      } as any;
      component.theModel = null;
      component.theData = { ConcurrentReviews: [{}] };
      component.updateMCGGrid(info);
      expect(component.theData.ConcurrentReviews[0].MillimanGuidelines).toEqual([{ id: 2 }]);
      expect(component.theData.ConcurrentReviews[0].MillimanResults).toBe('data text');
    });

    it('should not throw when theModel ConcurrentReviews[0] is null', () => {
      const info = {
        Guidelines: [],
        mcgSummary: { Text: '' },
      } as any;
      component.theModel = { ConcurrentReviews: [null] };
      component.theData = { ConcurrentReviews: [null] };
      expect(() => component.updateMCGGrid(info)).not.toThrow();
    });

    it('should not throw when theModel ConcurrentReviews[0] is undefined', () => {
      const info = {
        Guidelines: [],
        mcgSummary: { Text: '' },
      } as any;
      component.theModel = { ConcurrentReviews: [undefined] };
      component.theData = { ConcurrentReviews: [undefined] };
      expect(() => component.updateMCGGrid(info)).not.toThrow();
    });

    it('should skip theModel update when theModel is null', () => {
      const info = {
        Guidelines: [{ id: 3 }],
        mcgSummary: { Text: 'only data' },
      } as any;
      component.theModel = null;
      component.theData = { ConcurrentReviews: [{}] };
      expect(() => component.updateMCGGrid(info)).not.toThrow();
      expect(component.mcgGuidelines).toEqual([{ id: 3 }]);
    });

    it('should skip theData update when theData is null', () => {
      const info = {
        Guidelines: [{ id: 4 }],
        mcgSummary: { Text: 'only model' },
      } as any;
      component.theModel = { ConcurrentReviews: [{}] };
      component.theData = null;
      expect(() => component.updateMCGGrid(info)).not.toThrow();
      expect(component.mcgGuidelines).toEqual([{ id: 4 }]);
    });

    it('should call updateValueAndValidity on theForm', () => {
      const info = {
        Guidelines: [],
        mcgSummary: { Text: '' },
      } as any;
      component.theModel = null;
      component.theData = null;
      spyOn(component.theForm, 'updateValueAndValidity');
      component.updateMCGGrid(info);
      expect(component.theForm.updateValueAndValidity).toHaveBeenCalled();
    });
  });

  describe('guidelines grid rendering', () => {
    // Regression guard: the grid cells must bind to the per-row template variable,
    // NOT the component's `mcgGuidelines` array. A `this.mcgGuidelines` prefix in the
    // <td> bindings resolves to the whole array (no MillimanGuideline props) and renders
    // every cell blank even though the data is present.
    const sampleGuidelines = [
      {
        MillimanGuideline: { OID: 0, Name: 'Sepsis and Other Febrile Illness MCM' },
        MillimanGuidelineCode: 'M-160-RF',
        MillimanGuidelineDocument: { OID: 0, Name: 'Clinical Indications for Admission to Inpatient Care' },
        MillimanGuidelineLOS: '4 (DS)',
        MillimanGuidelineStatus: { OID: 0, Name: 'No Indications Apply' },
        MillimanGuidelineCareDate: '7/12/2026',
        MillimanGuidelineDay: '1',
      },
      {
        MillimanGuideline: { OID: 0, Name: 'Sepsis and Other Febrile Illness MCM' },
        MillimanGuidelineCode: 'M-160-RF',
        MillimanGuidelineDocument: { OID: 0, Name: 'Extended Stay' },
        MillimanGuidelineLOS: '4 (DS)',
        MillimanGuidelineStatus: { OID: 0, Name: 'Selections Made' },
        MillimanGuidelineCareDate: '7/13/2026',
        MillimanGuidelineDay: '2',
      },
    ];

    const getBodyRows = (): HTMLTableRowElement[] =>
      Array.from(
        (fixture.nativeElement as HTMLElement).querySelectorAll('p-table tbody tr')
      ) as HTMLTableRowElement[];

    it('should render one row per guideline with all field values populated', () => {
      component.mcgGuidelines = sampleGuidelines;
      fixture.detectChanges();

      const rows = getBodyRows();
      expect(rows.length).toBe(2);

      const firstCells = Array.from(rows[0].querySelectorAll('td')).map((c) => c.textContent.trim());
      // [Care date, Guideline, GLOS, Document, Status, Care day]
      expect(firstCells[0]).toBe('7/12/2026');
      expect(firstCells[1]).toBe('Sepsis and Other Febrile Illness MCM');
      expect(firstCells[2]).toBe('4 (DS)');
      expect(firstCells[3]).toBe('Clinical Indications for Admission to Inpatient Care');
      expect(firstCells[4]).toBe('No Indications Apply');
      expect(firstCells[5]).toBe('1');
    });

    it('should render the Document and Status columns distinctly for each row', () => {
      component.mcgGuidelines = sampleGuidelines;
      fixture.detectChanges();

      const rows = getBodyRows();
      const secondCells = Array.from(rows[1].querySelectorAll('td')).map((c) => c.textContent.trim());
      expect(secondCells[3]).toBe('Extended Stay');
      expect(secondCells[4]).toBe('Selections Made');
    });

    it('should show the empty message when there are no guidelines', () => {
      component.mcgGuidelines = [];
      fixture.detectChanges();

      const text = (fixture.nativeElement as HTMLElement).textContent;
      expect(text).toContain('There are no available guidelines.');
    });
  });

  describe('getButtonText', () => {
    it('should return "Edit review" when ismcgEditReview returns true', () => {
      spyOn(component, 'ismcgEditReview').and.returnValue(true);
      expect(component['getButtonText']()).toBe('Edit review');
    });

    it('should return "Generate review" when ismcgEditReview returns falsy', () => {
      spyOn(component, 'ismcgEditReview').and.returnValue(undefined);
      expect(component['getButtonText']()).toBe('Generate review');
    });
  });

  describe('ngOnDestroy', () => {
    it('should unsubscribe getMCGSummarySub when it exists', () => {
      component.getMCGSummarySub = new Subscription();
      const spy = spyOn(component.getMCGSummarySub, 'unsubscribe');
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
      component.getMCGSummarySub = undefined;
      component.finishedSubscriber = undefined;
      expect(() => component.ngOnDestroy()).not.toThrow();
    });

    it('should unsubscribe both subscriptions when both exist', () => {
      component.getMCGSummarySub = new Subscription();
      component.finishedSubscriber = new Subscription();
      const spyMCG = spyOn(component.getMCGSummarySub, 'unsubscribe');
      const spyFinished = spyOn(component.finishedSubscriber, 'unsubscribe');
      component.ngOnDestroy();
      expect(spyMCG).toHaveBeenCalled();
      expect(spyFinished).toHaveBeenCalled();
    });

    it('should unsubscribe formValueSub when it exists', () => {
      component['formValueSub'] = new Subscription();
      const spy = spyOn(component['formValueSub'], 'unsubscribe');
      component.ngOnDestroy();
      expect(spy).toHaveBeenCalled();
    });
  });

  describe('ngAfterViewInit', () => {
    it('should subscribe to MillimanGuidelines form control valueChanges', () => {
      component.ngAfterViewInit();
      expect(component['formValueSub']).toBeDefined();
      expect(component['formValueSub'] instanceof Subscription).toBeTrue();
    });

    it('should update mcgGuidelines when form values change', () => {
      component.theData = null;
      component.theModel = null;
      component.ngAfterViewInit();

      const formArray = component.theForm.get('MillimanGuidelines') as UntypedFormArray;
      formArray.push(formBuilder.control({ id: 'new-guideline' }));

      expect(component.mcgGuidelines).toEqual([{ id: 'new-guideline' }]);
    });
  });
});
