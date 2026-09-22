import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ToastrModule } from 'ngx-toastr';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CMValidators } from 'src/cm-core/classes/validators';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { HelpService } from 'src/cm-help/service/help.service';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  HelpService as ApiHelpService,
  PatientService as ApiPatientService,
  HomeService as ApiHomeService,
  DocumentViewerService,
  DocumentListService,
  WorklistService,
  HCMService,
  QMService as ApiQMService,
  NeonatalService as ApiNeonatalService,
  MicrobiologyResults,
} from 'projects/cm-midas-api';
import { DictionaryService as ApiDictionaryService } from 'projects/cm-midas-api/api/dictionary.service';
import { InterfaceTabComponent } from './interface-tab.component';

describe('InterfaceTabComponent', () => {
  let component: InterfaceTabComponent;
  let fixture: ComponentFixture<InterfaceTabComponent>;

  beforeEach(async () => {
    // cm-comment is a real ControlValueAccessor, so CmCoreModule must stay imported
    // (NO_ERRORS_SCHEMA cannot satisfy formControlName -> NG01203). CmCoreModule pulls in
    // AuthenticationService -> OpenitemsService -> LockingService -> CoreService and
    // DictionaryService -> FavoritesService -> HomeService, so the generated API services
    // below are provided — same provider set as the working
    // src/cm-case-management/avoidable-denied/avoidable-denied.component.spec.ts.
    await TestBed.configureTestingModule({
      imports: [
        InterfaceTabComponent,
        ReactiveFormsModule,
        CmCoreModule,
        HttpClientTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot(),
      ],
      providers: [
        ApiAuthService,
        ApiCoreService,
        ApiHelpService,
        ApiPatientService,
        ApiHomeService,
        WorklistService,
        DocumentViewerService,
        DocumentListService,
        HCMService,
        // LockingService (reached via OpenitemsService) injects the generated QMService for
        // obstetricsLockCheck; without it the AuthenticationService DI chain fails NG0201.
        ApiQMService,
        // LockingService also injects the generated NeonatalService for neonatalLockCheck — same
        // NG0201 chain as ApiQMService above.
        ApiNeonatalService,
        // DictionaryService (via CmCoreModule's dictionary-lookup controls) injects
        // ApiDictionaryService — same NG0201/NG0200 chain as above.
        ApiDictionaryService,
        Router,
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({
                PatientOID: '1',
                EncounterOID: '1',
                FunctionCode: 'MICE',
              }),
            },
          },
        },
        BsModalService,
        FieldRulesService,
        LoaderService,
        RulesService,
        HelpService,
        CMValidators,
        provideNoopAnimations(),
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(InterfaceTabComponent);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    try {
      fixture?.destroy();
    } catch {
      /* teardown of CmCoreModule children is not under test */
    }
  });

  // INITIAL STATE
  describe('INITIAL STATE', () => {
    // Verifies the component instantiates with no model bound
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    // Verifies the optional theModel input defaults to undefined
    it('should default theModel to undefined', () => {
      expect(component.theModel()).toBeUndefined();
    });

    // Verifies the FormBuilder-built form exists with the single expected control
    it('should build interfaceForm with an InterfaceTransaction control', () => {
      expect(component.interfaceForm).toBeTruthy();
      expect(component.interfaceForm.contains('InterfaceTransaction')).toBeTrue();
    });

    // Verifies the control starts as an empty string before any model arrives
    it('should initialise InterfaceTransaction to an empty string', () => {
      expect(component.interfaceForm.get('InterfaceTransaction')?.value).toBe('');
    });
  });

  // RxJS / ASYNC — the constructor effect() that syncs model -> form
  describe('EFFECT — model to form sync', () => {
    // Verifies the `if (model)` false branch: no patch happens while the model is undefined
    it('should leave the form untouched when theModel is undefined', () => {
      fixture.detectChanges();
      expect(component.interfaceForm.get('InterfaceTransaction')?.value).toBe('');
    });

    // Verifies the `if (model)` true branch patches the raw interface transaction text
    it('should patch InterfaceTransaction from the model', () => {
      fixture.componentRef.setInput('theModel', {
        OID: 1,
        InterfaceTransaction: 'MSH|^~\\&|LAB|RESULT',
      } as unknown as MicrobiologyResults);
      fixture.detectChanges();

      expect(component.interfaceForm.get('InterfaceTransaction')?.value).toBe(
        'MSH|^~\\&|LAB|RESULT',
      );
    });

    // Verifies the `|| ''` fallback when the model exists but the field is undefined
    it('should patch an empty string when InterfaceTransaction is undefined', () => {
      fixture.componentRef.setInput('theModel', {
        OID: 1,
      } as MicrobiologyResults);
      fixture.detectChanges();

      expect(component.interfaceForm.get('InterfaceTransaction')?.value).toBe('');
    });

    // Verifies the `|| ''` fallback when the field is explicitly null
    it('should patch an empty string when InterfaceTransaction is null', () => {
      fixture.componentRef.setInput('theModel', {
        OID: 1,
        InterfaceTransaction: null,
      } as unknown as MicrobiologyResults);
      fixture.detectChanges();

      expect(component.interfaceForm.get('InterfaceTransaction')?.value).toBe('');
    });

    // Verifies the `|| ''` fallback for an empty-string field (falsy but valid)
    it('should patch an empty string when InterfaceTransaction is an empty string', () => {
      fixture.componentRef.setInput('theModel', {
        OID: 1,
        InterfaceTransaction: '',
      } as unknown as MicrobiologyResults);
      fixture.detectChanges();

      expect(component.interfaceForm.get('InterfaceTransaction')?.value).toBe('');
    });

    // Verifies the effect re-runs and re-patches when the model input is replaced
    it('should re-patch the form when theModel changes', () => {
      fixture.componentRef.setInput('theModel', {
        OID: 1,
        InterfaceTransaction: 'FIRST',
      } as unknown as MicrobiologyResults);
      fixture.detectChanges();
      expect(component.interfaceForm.get('InterfaceTransaction')?.value).toBe('FIRST');

      fixture.componentRef.setInput('theModel', {
        OID: 2,
        InterfaceTransaction: 'SECOND',
      } as unknown as MicrobiologyResults);
      fixture.detectChanges();
      expect(component.interfaceForm.get('InterfaceTransaction')?.value).toBe('SECOND');
    });

    // Verifies a previously patched value is retained when the model is cleared
    // (the effect's `if (model)` guard means no reset happens on undefined)
    it('should retain the last patched value when theModel is reset to undefined', () => {
      fixture.componentRef.setInput('theModel', {
        OID: 1,
        InterfaceTransaction: 'KEEP ME',
      } as unknown as MicrobiologyResults);
      fixture.detectChanges();

      fixture.componentRef.setInput('theModel', undefined);
      fixture.detectChanges();

      expect(component.interfaceForm.get('InterfaceTransaction')?.value).toBe('KEEP ME');
    });

    // Verifies multi-line HL7-style transaction text survives the patch intact
    it('should preserve multi-line interface transaction text', () => {
      const raw = 'MSH|^~\\&|LAB\nOBR|1||ORDER123\nOBX|1|ST|ORG^Organism||E coli';
      fixture.componentRef.setInput('theModel', {
        OID: 1,
        InterfaceTransaction: raw,
      } as unknown as MicrobiologyResults);
      fixture.detectChanges();

      expect(component.interfaceForm.get('InterfaceTransaction')?.value).toBe(raw);
    });
  });

  // TEMPLATE INTERACTIONS
  describe('TEMPLATE INTERACTIONS', () => {
    // Verifies the read-only cm-comment template renders without error
    it('should render without error when a transaction is present', () => {
      fixture.componentRef.setInput('theModel', {
        OID: 1,
        InterfaceTransaction: 'MSH|TEST',
      } as unknown as MicrobiologyResults);
      expect(() => fixture.detectChanges()).not.toThrow();
    });

    // Verifies the template renders without error with no model bound
    it('should render without error when no model is bound', () => {
      expect(() => fixture.detectChanges()).not.toThrow();
    });
  });
});
