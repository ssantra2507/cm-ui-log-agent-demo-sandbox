import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UserReportProcessComponent } from './user-report-processing.component';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { BsModalService } from 'ngx-bootstrap/modal';
import { CMValidators } from 'src/cm-core/classes/validators';
import { DocumentService } from 'src/cm-services/core/document.service';
import { PatientService } from 'projects/cm-midas-api/api/patient.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { of, Subject } from 'rxjs';
import { CoreService } from 'projects/cm-midas-api/api/core.service';
import { ActivatedRoute, Router } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { HelpService, MidasFunctions, ReporTrackService } from 'projects/cm-midas-api';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ReportService as ReportingReportService } from 'src/cm-services/reporting/report.service';

const mockAuthService = {
  getUser: jasmine.createSpy('getUser').and.returnValue({ SessionID: '123', name: 'Test User' }),
};
const mockUIControlService = { setTemplateParams: jasmine.createSpy('setTemplateParams') };
const mockCoreService = jasmine.createSpyObj('CoreService', ['init', 'getSiteParameter']);
mockCoreService.getSiteParameter.and.returnValue(of({}));
const mockDocumentService = {};
const mockModalService = jasmine.createSpyObj('BsModalService', ['show']);
const mockPatientService = { clearPatient: jasmine.createSpy('clearPatient') };
const mockCommonPropertiesService = { siteParameters$: of({}) };
const mockToastrService = { success: jasmine.createSpy('success'), error: jasmine.createSpy('error') };
const mockHelpService = { openHelp: jasmine.createSpy('openHelp') };
const mockReporTrackService = jasmine.createSpyObj('ReporTrackService', ['getUserProccessingReports']);
mockReporTrackService.getUserProccessingReports.and.returnValue(of({ Reports: [] }));
const mockReportingReportService = jasmine.createSpyObj('ReportingReportService', ['getReportDefinition', 'getReportList']);
mockReportingReportService.getReportList.and.returnValue(of({ Reports: [] }));

describe('DocumentlistUtilityComponent', () => {
  let component: UserReportProcessComponent;
  let fixture: ComponentFixture<UserReportProcessComponent>;
  let routerEvents$: Subject<any>;
  beforeEach(async () => {
    routerEvents$ = new Subject();
    await TestBed.configureTestingModule({
      imports: [UserReportProcessComponent],
      providers: [
        { provide: AuthenticationService, useValue: mockAuthService },
        { provide: UIControlComponentService, useValue: mockUIControlService },
        { provide: CoreService, useValue: mockCoreService },
        {
          provide: Router,
          useValue: {
            events: routerEvents$.asObservable(),
            navigate: jasmine.createSpy(),
          },
        },
        { provide: DocumentService, useValue: mockDocumentService },
        { provide: BsModalService, useValue: mockModalService },
        { provide: PatientService, useValue: mockPatientService },
        { provide: CommonPropertiesService, useValue: mockCommonPropertiesService },
        { provide: ActivatedRoute, useValue: {} },
        { provide: ToastrService, useValue: mockToastrService },
        { provide: HelpService, useValue: mockHelpService },
        { provide: CMValidators, useValue: {} },
        { provide: ReporTrackService, useValue: mockReporTrackService },
        { provide: ReportingReportService, useValue: mockReportingReportService },
      ],
      teardown: { destroyAfterEach: false },
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
    fixture = TestBed.createComponent(UserReportProcessComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    spyOn(component, 'initializePageTracking');
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
  it('should call all services and initialize tracking on ngOnInit', () => {
    component.ngOnInit();
    component.functionCode = 'TEST_FUNC' as MidasFunctions;

    expect(mockAuthService.getUser).toHaveBeenCalled();
    expect(component.functionCode).toBe('TEST_FUNC' as MidasFunctions);
    expect(component['midasUser']).toEqual(jasmine.objectContaining({ SessionID: '123' }));
    expect(component.initializePageTracking).toHaveBeenCalled();
  });
  it('should call purgeSelf and navigate to the return route', () => {
    const mockRouter = TestBed.inject(Router);
    spyOn(component, 'purgeSelf');
    spyOn(component, 'getReturnRoute').and.returnValue('/home');

    component.closeForm();

    expect(component.purgeSelf).toHaveBeenCalled();
    expect(component.getReturnRoute).toHaveBeenCalled();
    expect(mockRouter.navigate).toHaveBeenCalledWith(['/home']);
  });
});
