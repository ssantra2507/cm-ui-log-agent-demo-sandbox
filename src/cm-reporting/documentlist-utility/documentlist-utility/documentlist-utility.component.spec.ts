import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DocumentlistUtilityComponent } from './documentlist-utility.component';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { Utilities } from 'src/cm-core/classes/utilities';
import { BsModalService } from 'ngx-bootstrap/modal';
import { CMValidators } from 'src/cm-core/classes/validators';
import { DocumentService } from 'src/cm-services/core/document.service';
import { PatientService } from 'projects/cm-midas-api/api/patient.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { of, Subject } from 'rxjs';
import { CoreService } from 'projects/cm-midas-api/api/core.service';
import { ActivatedRoute, Router } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { HelpService } from 'projects/cm-midas-api';
import { OpenitemsService } from 'src/cm-services/app/openitems.service';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';

const mockAuthService = {
  getUser: jasmine.createSpy('getUser').and.returnValue({ SessionID: '123', name: 'Test User' }),
  hasFunctionOrWorklistFunctionSecurity: jasmine.createSpy('hasFunctionOrWorklistFunctionSecurity'),
};
class MockRouter {
  url = '/login';
  navigate = jasmine.createSpy('navigate');
  events = new Subject<any>();
}
// let mockRouter: any;
// mockRouter = {
//   url: '/test-route',
//   snapshot: {
//     paramMap: {
//       get: (key: string) => {
//         const params = {
//           FunctionCode: 'TEST',
//           EncounterOID: '1',
//           PatientOID: '1',
//           FormOID: '1',
//           EpisodeOID: '1',
//         };
//         return params[key];
//       },
//     },
//   },
//   navigate: jasmine.createSpy('navigate'),
// };

let mockRouter: jasmine.SpyObj<Router>;
mockRouter = jasmine.createSpyObj('Router', ['navigate']);
const mockUIControlService = { setTemplateParams: jasmine.createSpy('setTemplateParams') };
const mockCoreService = jasmine.createSpyObj('CoreService', ['init', 'getSiteParameter']);
mockCoreService.getSiteParameter.and.returnValue(of({}));
const mockDocumentService = {};
const mockModalService = jasmine.createSpyObj('BsModalService', ['show']);
const mockPatientService = { clearPatient: jasmine.createSpy('clearPatient') };
const mockCommonPropertiesService = { siteParameters$: of({}) };
const mockActivatedRoute = {
  snapshot: { paramMap: { get: jasmine.createSpy('get').and.returnValue('TEST_FUNC') } },
  params: of({}),
};
const mockToastrService = { success: jasmine.createSpy('success'), error: jasmine.createSpy('error') };
const mockHelpService = { openHelp: jasmine.createSpy('openHelp') };

describe('DocumentlistUtilityComponent', () => {
  let component: DocumentlistUtilityComponent;
  let fixture: ComponentFixture<DocumentlistUtilityComponent>;
  let routerEvents$: Subject<any>;
  beforeEach(async () => {
    routerEvents$ = new Subject();
    await TestBed.configureTestingModule({
      imports: [DocumentlistUtilityComponent],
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
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(DocumentlistUtilityComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    // Spy internal method before ngOnInit
    spyOn(component, 'initializePageTracking');
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
  it('should call all services and initialize tracking on ngOnInit', () => {
    component.ngOnInit();

    expect(mockAuthService.getUser).toHaveBeenCalled();
    expect(mockPatientService.clearPatient).toHaveBeenCalled();
    expect(component.functionCode).toBe('TEST_FUNC');
    expect(component['midasUser']).toEqual(jasmine.objectContaining({ SessionID: '123' }));
    expect(component.initializePageTracking).toHaveBeenCalledWith({ functionCode: 'TEST_FUNC' });
  });
  // it('should call all services and initialize tracking on ngOnInit', () => {
  //   component.ngOnInit();

  //   expect(mockAuthService.getUser).toHaveBeenCalled();
  //   expect(mockPatientService['clearPatient']).toHaveBeenCalled();
  //   expect(component.functionCode).toBe('TEST_FUNC');
  //   expect(component['midasUser']).toEqual(jasmine.objectContaining({ SessionID: '123' }));
  //   expect(component.initializePageTracking).toHaveBeenCalledWith({ functionCode: 'TEST_FUNC' });
  // });

  // it('should call initializePageTracking when midasUser has SessionID', () => {
  //   mockAuthService.getUser.and.returnValue({ SessionID: '123', name: 'Test User' });

  //   component.ngOnInit();

  //   expect(component.initializePageTracking).toHaveBeenCalledWith({ functionCode: 'TEST_FUNC' });
  // });

  // it('should NOT call initializePageTracking when midasUser has no SessionID', () => {
  //   mockAuthService.getUser.and.returnValue({ name: 'Test User' }); // no SessionID

  //   component.ngOnInit();

  //   expect(component.initializePageTracking).not.toHaveBeenCalled();
  // });
  // it('should call setItemRoute with correct parameters', () => {
  //   const openItemsService = TestBed.inject(OpenitemsService) as any;
  //   spyOn(openItemsService, 'setItemRoute');

  //   // Make getOrInitializePill return true so setItemRoute will be called
  //   spyOn(component as any, 'getOrInitializePill').and.returnValue(true);

  //   const testParams = { FunctionCode: 'DOC_LIST' };
  //   (component as any).initializePageTracking(testParams);

  //   expect(openItemsService.setItemRoute).toHaveBeenCalledWith(component.footerItemIndex);
  // });

  // it('should call purgeSelf and navigate to the return route', () => {
  //   spyOn(component, 'purgeSelf');
  //   spyOn(component, 'getReturnRoute').and.returnValue('/home');
  //   component.closeForm();
  //   expect(component.purgeSelf).toHaveBeenCalled();
  //   expect(component.getReturnRoute).toHaveBeenCalled();
  //   expect(mockRouter['navigate']).toHaveBeenCalledWith(['/home']);
  // });
});
