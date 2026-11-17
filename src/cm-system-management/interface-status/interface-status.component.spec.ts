import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ReactiveFormsModule, UntypedFormBuilder } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { of } from 'rxjs';

import { InterfaceStatusComponent } from './interface-status.component';
import { InterfaceStatusService } from 'src/cm-services/system-management/interface-status.service';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import {
  AuthenticationService,
  CoreService,
  LockingService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';
import { HelpService } from 'src/cm-help/service/help.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { CMValidators } from 'src/cm-core/classes/validators';

describe('InterfaceStatusComponent', () => {
  let component: InterfaceStatusComponent;
  let fixture: ComponentFixture<InterfaceStatusComponent>;
  let mockInterfaceStatusService: jasmine.SpyObj<InterfaceStatusService>;
  let mockAuthService: jasmine.SpyObj<AuthenticationService>;
  let mockPatientService: jasmine.SpyObj<PatientService>;
  let mockAccessLogService: jasmine.SpyObj<AccessLogService>;
  let mockLockingService: jasmine.SpyObj<LockingService>;
  let mockOpenitemsService: jasmine.SpyObj<OpenitemsService>;
  let mockCoreService: jasmine.SpyObj<CoreService>;
  let mockRouter: jasmine.SpyObj<Router>;
  let mockRoute: Partial<ActivatedRoute>;
  let mockModalService: jasmine.SpyObj<BsModalService>;
  let mockSpinner: jasmine.SpyObj<NgxSpinnerService>;
  let mockToastr: jasmine.SpyObj<ToastrService>;
  let mockToastService: jasmine.SpyObj<ToastNotificationService>;
  let mockHelpService: jasmine.SpyObj<HelpService>;
  let mockLoaderService: jasmine.SpyObj<LoaderService>;
  let mockRulesService: jasmine.SpyObj<RulesService>;
  let mockFieldRulesService: jasmine.SpyObj<FieldRulesService>;

  beforeEach(async () => {
    mockInterfaceStatusService = jasmine.createSpyObj('InterfaceStatusService', [
      'getNamespaces',
      'getTree',
      'getStatus',
      'search',
      'getTransaction',
    ]);
    mockAuthService = jasmine.createSpyObj('AuthenticationService', [
      'hasFunctionOrWorklistFunctionSecurity',
      'getUser',
    ]);
    mockPatientService = jasmine.createSpyObj('PatientService', ['clearPatient']);
    mockAccessLogService = jasmine.createSpyObj('AccessLogService', ['postAccessLog']);
    mockLockingService = jasmine.createSpyObj('LockingService', ['releaseLock']);
    mockOpenitemsService = jasmine.createSpyObj('OpenitemsService', ['checkDirty'], {
      pillCloseEvent: of({}),
    });
    mockCoreService = jasmine.createSpyObj('CoreService', ['navigateByUrl']);
    mockRouter = jasmine.createSpyObj('Router', ['navigate']);
    mockModalService = jasmine.createSpyObj('BsModalService', ['show']);
    mockSpinner = jasmine.createSpyObj('NgxSpinnerService', ['show', 'hide']);
    mockToastr = jasmine.createSpyObj('ToastrService', ['success', 'error', 'info']);
    mockToastService = jasmine.createSpyObj('ToastNotificationService', ['genericToast']);
    mockHelpService = {} as any; // No methods needed
    mockLoaderService = jasmine.createSpyObj('LoaderService', ['setSpinnerText']);
    mockRulesService = {} as any; // No methods needed
    mockFieldRulesService = {} as any; // No methods needed

    // Mock route params
    mockRoute = {
      snapshot: {
        paramMap: {
          get: (key: string) => (key === 'FunctionCode' ? 'MPS' : null),
        } as any,
      } as any,
    };

    // Default service returns
    mockInterfaceStatusService.getNamespaces.and.returnValue(
      of({
        Server: 'TestServer',
        Namespaces: [{ Code: 'DEV', Name: 'Development' }],
        SessionNamespace: 'DEV',
      })
    );
    mockInterfaceStatusService.getTree.and.returnValue(
      of({
        Namespace: 'DEV',
        SearchNode: '',
        Search1: '',
        Search2: '',
        Conditional: 'OR',
        HL7Segment: '',
        StartDate: '',
        EndDate: '',
        ProblemsOnly: false,
        RejectedOnly: false,
        NumberOfTxnsFound: 0,
        MaxLimitReached: false,
        Interfaces: [],
      })
    );
    mockInterfaceStatusService.getStatus.and.returnValue(of({ Link: 'Connected', Processor: 'Running' }));
    mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
    mockAuthService.getUser.and.returnValue({
      Code: 'TEST',
      Name: 'Test User',
      AuthFunctionsObj: {},
      WorklistFunctionsObj: {},
    } as any);

    await TestBed.configureTestingModule({
      imports: [InterfaceStatusComponent, ReactiveFormsModule],
      providers: [
        UntypedFormBuilder,
        CMValidators,
        { provide: InterfaceStatusService, useValue: mockInterfaceStatusService },
        { provide: AuthenticationService, useValue: mockAuthService },
        { provide: PatientService, useValue: mockPatientService },
        { provide: AccessLogService, useValue: mockAccessLogService },
        { provide: LockingService, useValue: mockLockingService },
        { provide: OpenitemsService, useValue: mockOpenitemsService },
        { provide: CoreService, useValue: mockCoreService },
        { provide: Router, useValue: mockRouter },
        { provide: ActivatedRoute, useValue: mockRoute },
        { provide: BsModalService, useValue: mockModalService },
        { provide: NgxSpinnerService, useValue: mockSpinner },
        { provide: ToastrService, useValue: mockToastr },
        { provide: ToastNotificationService, useValue: mockToastService },
        { provide: HelpService, useValue: mockHelpService },
        { provide: LoaderService, useValue: mockLoaderService },
        { provide: RulesService, useValue: mockRulesService },
        { provide: FieldRulesService, useValue: mockFieldRulesService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(InterfaceStatusComponent);
    component = fixture.componentInstance;
  });

  describe('INITIAL STATE', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should initialize with inquiry mode', () => {
      expect(component['functionCode']).toBe('MPS');
      expect(component['inquiry']).toBe(false);
    });

    it('should call clearPatient in ngOnInit', () => {
      // CF-030: non-patient forms must clear patient context
      fixture.detectChanges(); // triggers ngOnInit
      expect(mockPatientService.clearPatient).toHaveBeenCalled();
    });

    it('should initialize search form with required validators', () => {
      fixture.detectChanges();
      const form = component['searchForm'];

      expect(form).toBeTruthy();
      expect(form.get('SearchNode')).toBeTruthy();
      expect(form.get('EndDate')).toBeTruthy();
      expect(form.get('EndDate')?.hasError('required')).toBe(true); // EndDate is required
    });

    it('should have testIds', () => {
      expect(component.testIds).toBeTruthy();
    });
  });

  describe('COMPUTED SIGNALS', () => {
    describe('areaOptions', () => {
      it('should return empty array when namespaces signal is null', () => {
        component['namespaces'].set(null);
        expect(component.areaOptions()).toEqual([]);
      });

      it('should map namespaces to options', () => {
        const namespaceList = {
          Server: 'Test',
          Namespaces: [
            { Code: 'DEV', Name: 'Development' },
            { Code: 'PROD', Name: 'Production' },
          ],
          SessionNamespace: 'DEV',
        };
        component['namespaces'].set(namespaceList as any);

        const options = component.areaOptions();
        expect(options.length).toBe(2);
        expect(options[0]).toEqual({ key: 'DEV', text: 'Development' });
        expect(options[1]).toEqual({ key: 'PROD', text: 'Production' });
      });
    });

    describe('areaLabel', () => {
      it('should return default label when no area is selected', () => {
        component['namespaces'].set(null);
        component['selectedAreaCode'].set('');
        expect(component.areaLabel()).toContain('Select');
      });

      it('should return area name when selected', () => {
        const namespaceList = {
          Server: 'Test',
          Namespaces: [{ Code: 'DEV', Name: 'Development' }],
          SessionNamespace: 'DEV',
        };
        component['namespaces'].set(namespaceList as any);
        component['selectedAreaCode'].set('DEV');

        expect(component.areaLabel()).toBe('Development');
      });

      it('should return code when name not found', () => {
        const namespaceList = {
          Server: 'Test',
          Namespaces: [{ Code: 'DEV', Name: 'Development' }],
          SessionNamespace: 'DEV',
        };
        component['namespaces'].set(namespaceList as any);
        component['selectedAreaCode'].set('UNKNOWN');

        expect(component.areaLabel()).toBe('UNKNOWN');
      });
    });

    describe('treeRows', () => {
      it('should return empty array when search result is null', () => {
        component['searchResult'].set(null);
        expect(component.treeRows()).toEqual([]);
      });

      it('should flatten interface tree', () => {
        component['searchResult'].set({
          Namespace: 'DEV',
          SearchNode: '',
          Search1: '',
          Search2: '',
          Conditional: 'OR',
          HL7Segment: '',
          StartDate: '',
          EndDate: '',
          ProblemsOnly: false,
          RejectedOnly: false,
          NumberOfTxnsFound: 2,
          MaxLimitReached: false,
          Interfaces: [
            {
              Node: 'ADT',
              IsHL7: true,
              DisplayText: 'INTERFACE ADT',
              Days: [
                {
                  Date: '1/15/2024',
                  DTH: 0,
                  DisplayText: 'Interface ADT — 1/15/2024',
                  Total: 1,
                  Rejected: 0,
                  Txns: [{ Code: 'TXN123', DisplayText: 'Transaction 123', IconColor: 'green' }],
                },
              ],
            },
          ],
        });

        const rows = component.treeRows();
        expect(rows.length).toBeGreaterThan(0);
        expect(rows[0].kind).toBe('interface');
        expect(rows[1].kind).toBe('day');
        expect(rows[2].kind).toBe('txn');
      });
    });

    describe('detailVisible', () => {
      it('should return false when no transaction selected', () => {
        component['selectedTxnCode'].set('');
        expect(component.detailVisible()).toBe(false);
      });

      it('should return true when transaction is selected', () => {
        component['selectedTxnCode'].set('TXN123');
        expect(component.detailVisible()).toBe(true);
      });
    });
  });

  describe('PUBLIC METHODS', () => {
    describe('saveForm', () => {
      it('should exist as inquiry-only form', () => {
        expect(component.saveForm).toBeDefined();
        // No-op for inquiry-only screen
        component.saveForm();
      });
    });
  });

  describe('FORM INTERACTIONS', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should have search form controls', () => {
      const form = component['searchForm'];
      expect(form.get('SearchNode')).toBeTruthy();
      expect(form.get('Search1')).toBeTruthy();
      expect(form.get('Search2')).toBeTruthy();
      expect(form.get('Conditional')).toBeTruthy();
      expect(form.get('HL7Segment')).toBeTruthy();
      expect(form.get('StartDate')).toBeTruthy();
      expect(form.get('EndDate')).toBeTruthy();
    });

    it('should set default conditional to OR', () => {
      const form = component['searchForm'];
      const conditional = form.get('Conditional')?.value;
      expect(conditional).toBe('OR');
    });

    it('should set default HL7 segment to empty', () => {
      const form = component['searchForm'];
      const segment = form.get('HL7Segment')?.value;
      expect(segment).toBe('');
    });
  });

  describe('SERVICE INTERACTIONS', () => {
    it('should call getNamespaces on init', () => {
      fixture.detectChanges();
      expect(mockInterfaceStatusService.getNamespaces).toHaveBeenCalled();
    });
  });

  // AB#1804925: errorText() used to lump `dateSyntax` and `yearTooHigh` into the same "Enter a valid
  // date." branch; `yearTooHigh` was dropped since that key is never produced anymore — confirms
  // `dateSyntax` alone still produces the message, and a bare (now-unreachable) `yearTooHigh` does not.
  describe('errorText', () => {
    beforeEach(() => {
      component['theForm'] = component['getReactiveForm']();
    });

    it('should return "" when the control has no errors', () => {
      const control = component['theForm'].get('StartDate');
      control?.markAsTouched();
      control?.setErrors(null);
      expect(component.errorText('StartDate')).toBe('');
    });

    it('should return "" when the control is not touched, even with errors', () => {
      const control = component['theForm'].get('StartDate');
      control?.setErrors({ dateSyntax: true });
      expect(component.errorText('StartDate')).toBe('');
    });

    it('should return "Enter a valid date." for a dateSyntax error', () => {
      const control = component['theForm'].get('StartDate');
      control?.markAsTouched();
      control?.setErrors({ dateSyntax: true });
      expect(component.errorText('StartDate')).toBe('Enter a valid date.');
    });

    it('should return "" (not "Enter a valid date.") for a bare yearTooHigh error', () => {
      const control = component['theForm'].get('StartDate');
      control?.markAsTouched();
      control?.setErrors({ yearTooHigh: true });
      expect(component.errorText('StartDate')).toBe('');
    });

    it('should return "Required" when the control has a required error', () => {
      const control = component['theForm'].get('EndDate');
      control?.markAsTouched();
      control?.setValue('');
      expect(component.errorText('EndDate')).toBe('Required');
    });

    it('should return "" for an unknown control name', () => {
      expect(component.errorText('NotARealControl')).toBe('');
    });
  });
});
