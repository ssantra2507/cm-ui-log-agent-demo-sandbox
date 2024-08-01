import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { CertificationComponent } from 'src/cm-case-management/certification/certification.component';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  HelpService as ApiHelpService,
  PatientService as ApiPatientService,
  DictFilter,
  Dictionary,
  FocusService,
  SecureCommentInfo,
  WorklistService,
} from 'projects/cm-midas-api';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CommonModule, UpperCasePipe } from '@angular/common';
import { NgxSpinnerModule } from 'ngx-spinner';
import { FooterComponent } from 'src/cm-case-management/certification/footer/footer.component';
import { HeaderComponent } from 'src/cm-case-management/certification/header/header.component';
import { CertificationsTabComponent } from 'src/cm-case-management/certification/certifications-tab/certifications-tab.component';
import { HCMService } from 'projects/cm-midas-api';
import { ToastrModule } from 'ngx-toastr';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { CMValidators } from 'src/cm-core/classes/validators';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { of, throwError } from 'rxjs';
import { CoreService } from 'src/cm-services/public-api';
import { FormArray, FormControl, FormGroup } from '@angular/forms';

describe('CertificationComponent', () => {
  let component: CertificationComponent;
  let fixture: ComponentFixture<CertificationComponent>;
  let HCMServiceMock: HCMService;
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        CertificationComponent,
        CmCoreModule,
        CommonModule,
        NgxSpinnerModule,
        FooterComponent,
        HeaderComponent,
        CertificationsTabComponent,
        UpperCasePipe,
        ToastrModule.forRoot(),
        NgIdleKeepaliveModule.forRoot(),
      ],
      providers: [
        ApiAuthService,
        ApiCoreService,
        ApiHelpService,
        ApiPatientService,
        Router,
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({
                PatientOID: '1',
                EncounterOID: '1',
                EpisodeOID: 1,
                FunctionCode: 'URE',
              }),
            },
          },
        },
        BsModalService,
        FieldRulesService,
        LoaderService,
        RulesService,
        HelpService,
        HCMService,
        CMValidators,
        WorklistService,
        FocusService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CertificationComponent);
    component = fixture.componentInstance;
    HCMServiceMock = TestBed.inject(HCMService);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should call toggleExpandCollapseBtn for Accordion', () => {
    component['toggleExpandCollapseBtn']('detailsAccordion');
    expect(component['toggleExpandCollapseBtn']).toBeDefined();
  });

  describe('secure comments', () => {
    it('should set comment as secure', () => {
      const coreServ = fixture.debugElement.injector.get(CoreService);
      const secureCommSpy = spyOn(coreServ, 'getSecureComment').and.returnValue(
        of({ Secured: true } as SecureCommentInfo)
      );

      component.getSecureComments();

      expect(secureCommSpy).toHaveBeenCalled();
      expect(component.secureComments).toBeTrue();
    });

    it('should throw error ', () => {
      const coreServ = fixture.debugElement.injector.get(CoreService);
      const secureCommSpy = spyOn(coreServ, 'getSecureComment').and.returnValue(
        throwError(() => new Error('No response'))
      );

      component.getSecureComments();

      expect(secureCommSpy).toHaveBeenCalled();
      expect(component.secureComments).toBeFalse();
    });
  });

  it('should add a new value in the fixed variable on expand', () => {
    component.symplrAccordionState = [];
    component.expandAccordion({ detail: 1 } as CustomEvent);
    expect(component.symplrAccordionState).toEqual([1]);
  });

  it('should remove an existing detail from the state', () => {
    component.symplrAccordionState = [1, 2, 3];
    component.collapseAccordion({ detail: 1 } as CustomEvent);
    expect(component.symplrAccordionState).toEqual([2, 3]);
  });

  describe('payer info modal', () => {
    it('should open payer information modal', fakeAsync(() => {
      let payerInfo = {
        OID: 1,
        Name: 'PayerName',
        Code: 1,
      };
      component.patientOID = 1;
      (component.theForm.get('Certification') as FormArray)?.at(0)?.get('Payer')?.patchValue(payerInfo);

      const modalService = fixture.debugElement.injector.get(BsModalService);
      const coreServiceInjector = fixture.debugElement.injector.get(CoreService);
      const modalInfoSpy = spyOn(coreServiceInjector, 'getPayerInfo').and.returnValue(
        of({ Requirements: 'This is a test info.' })
      );
      const showPayerSpy = spyOn(component, 'showPayerModal').and.callThrough();
      const modalShowSpy = spyOn(modalService, 'show').and.callThrough();
      component.openPayerInfoModal();
      tick(200);
      expect(modalInfoSpy).toHaveBeenCalledWith(component.patientOID, 1);
      expect(showPayerSpy).toHaveBeenCalledWith(payerInfo?.Name, 'This is a test info.');
      expect(modalShowSpy).toHaveBeenCalled();
    }));
  });

  describe('payer list dropdown shifting', () => {
    it('shall set payerlist flag on dropdown toggle', () => {
      const shiftSpy = spyOn(component, 'shiftPayerlistLeft').and.callThrough();
      component.togglePayerList();
      expect(shiftSpy).toHaveBeenCalled();
    });

    it('shall set payerlist flag on orientation change and dropdown exists', () => {
      const shiftSpy = spyOn(component, 'shiftPayerlistLeft').and.callThrough();
      component.showSwitchPayerList = true;
      component.onOrientationChange();
      expect(shiftSpy).toHaveBeenCalled();
    });
  });

  describe('Clone certification', () => {
    it('should clone history correctly', () => {
      const certificationHistoryData = new FormArray([
        new FormGroup({
          contextVisible: new FormControl(false),
          isNew: new FormControl(false),
          FieldID: new FormControl(1),
        }),
        new FormGroup({
          contextVisible: new FormControl(false),
          isNew: new FormControl(false),
          FieldID: new FormControl(2),
        }),
      ]);
      spyOn<any>(component, 'getCertificationHistoryData').and.returnValue(certificationHistoryData);
      spyOn(certificationHistoryData, 'insert').and.callThrough();
      spyOn(certificationHistoryData.at(1), 'patchValue').and.callThrough();
      spyOn(certificationHistoryData.controls[1].get('FieldID'), 'setValue').and.callThrough();

      component.cloneHistoryController(0);

      expect(component['getCertificationHistoryData']).toHaveBeenCalledWith(component.selectedPayerIndex);
      expect(certificationHistoryData.insert).toHaveBeenCalledWith(1, jasmine.any(FormGroup));
    });
  });
});
