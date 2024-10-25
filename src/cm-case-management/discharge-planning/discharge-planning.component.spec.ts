import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  HelpService as ApiHelpService,
  PatientService as ApiPatientService,
  SecureCommentInfo,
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
import { FooterComponent } from 'src/cm-case-management/discharge-planning/footer/footer.component';
import { HeaderComponent } from 'src/cm-case-management/discharge-planning/header/header.component';
import { AssessmentTabComponent } from 'src/cm-case-management/discharge-planning/assessment-tab/assessment-tab.component';
import { PatientCareTabComponent } from 'src/cm-case-management/discharge-planning/patient-care-tab/patient-care-tab.component';
import { DischargeInfoTabComponent } from 'src/cm-case-management/discharge-planning/discharge-info-tab/discharge-info-tab.component';
import { HCMService } from 'projects/cm-midas-api';
import { ToastrModule } from 'ngx-toastr';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { CMValidators } from 'src/cm-core/classes/validators';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { of, throwError } from 'rxjs';
import { CoreService, DictionaryService } from 'src/cm-services/public-api';
import { DischargePlanningComponent } from './discharge-planning.component';
import { CmCaseManagementService } from '../cm-case-management.service';
import { FormArray, FormGroup } from '@angular/forms';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import * as exp from 'constants';

describe('DischargePlanningComponent', () => {
  let component: DischargePlanningComponent;
  let fixture: ComponentFixture<DischargePlanningComponent>;
  let HCMServiceMock: HCMService;
  let cmcasemanagementMock: CmCaseManagementService;
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        DischargePlanningComponent,
        CmCoreModule,
        CommonModule,
        NgxSpinnerModule,
        FooterComponent,
        HeaderComponent,
        AssessmentTabComponent,
        PatientCareTabComponent,
        DischargeInfoTabComponent,
        UpperCasePipe,
        HttpClientTestingModule,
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
                FunctionCode: 'URDP',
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
        DictionaryService,
        CoreService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(DischargePlanningComponent);
    component = fixture.componentInstance;
    HCMServiceMock = TestBed.inject(HCMService);
    cmcasemanagementMock = TestBed.inject(CmCaseManagementService);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should call toggleExpandCollapseBtn for Accordion', () => {
    component['toggleExpandCollapseBtn']('detailsAccordion');
    expect(component['toggleExpandCollapseBtn']).toBeDefined();
  });

  it('should call addNewEntry', () => {
    let value = { length: 1, pTableId: 'CurrentAgency' };
    component.ngOnInit();
    cmcasemanagementMock.setNewRow(value);
    expect((component as any).addNewEntry).toBeDefined();
  });

  it('should call PatientCare', () => {
    (component as any).PatientCare();
    expect((component as any).PatientCare).toBeDefined();
  });

  it('should call cleanUpForm', () => {
    component.theData = {
      ADLLimits: [],
      AttributionDelays: [],
      CaseWorkers: [],
      DateOfHCMDisch: '9/23/2024',
      DependentCare: [],
      DischargePlanningComments: '',
      DischargeRisks: [],
      DischargeScreens: [],
      DischargeStatus: {
        OID: 21,
        Name: 'Discharge to Critical Access Hospital (after 1/2006 only)',
        Code: '66',
      },
      DME: [],
      EncounterOID: 247768,
      InternalEncID: '',
      LastUpdate: '',
      LivingSetting: {
        OID: 5,
        Name: 'Assisted Living residence',
        Code: '2',
      },
      LivingStatus: {
        OID: 4,
        Name: 'child-adult',
        Code: '4',
      },
      NonAcuteDays: '',
      PatientOID: 19805,
      PatientCare: [],
      PhysicianDischarge: {
        OID: 13,
        Name: 'Atkins,Susan Alene',
        Code: '3657',
      },
      Placement: {
        OID: 79,
        Name: 'Aidin Test HHA 2',
        Code: 'INTF-12',
      },
      CurrentAgency: [],
    };
    (component as any).cleanUpForm();
    expect((component as any).cleanUpForm).toBeDefined();
  });

  it('should call getDataToStore', () => {
    component.getDataToStore();
    expect(component.getDataToStore).toBeDefined();
  });

  it('should call DependentCare', () => {
    (component as any).DependentCare();
    expect((component as any).DependentCare).toBeDefined();
  });

  it('should call CurrentAgency', () => {
    (component as any).CurrentAgency();
    expect((component as any).CurrentAgency).toBeDefined();
  });

  it('should call addAdditionalControls', () => {
    component.theData = {
      CurrentAgency: [],
    };
    component.addAdditionalControls('CurrentAgency');
    expect(component.addAdditionalControls).toBeDefined();
  });

  describe('sidebar comments triggered', () => {
    it('should register to sidebar', fakeAsync(() => {
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const sidebarStatusSpy = spyOn(sideBarService, 'getCommentSidebarStatus').and.returnValue(of(true));
      const sideBarDetailsMock = spyOn(sideBarService, 'setCommentDetails').and.callThrough();
      const sideBarGetDetailsMock = spyOn(sideBarService, 'getCommentDetails').and.callThrough();

      const formPatchSpy = spyOn(component.theForm?.get('DischargePlanningComments'), 'patchValue').and.callThrough();
      const valueUpdateSpy = spyOn(component.theForm, 'updateValueAndValidity').and.callThrough();

      component.registerForSidebarComments();
      tick();

      expect(sidebarStatusSpy).toHaveBeenCalled();
      expect(component?.sidebarEnabled).toBeTrue();
      expect(sideBarDetailsMock).toHaveBeenCalled();
      expect(sideBarGetDetailsMock).toHaveBeenCalled();
      expect(formPatchSpy).not.toHaveBeenCalled();
      expect(valueUpdateSpy).not.toHaveBeenCalled();
    }));

    it('should map data on closing sidebar', fakeAsync(() => {
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const sidebarStatusSpy = spyOn(sideBarService, 'getCommentSidebarStatus').and.returnValue(of(false));
      const sideBarDetailsMock = spyOn(sideBarService, 'setCommentDetails').and.callThrough();
      const sideBarGetDetailsMock = spyOn(sideBarService, 'getCommentDetails').and.returnValue(
        of({
          showTemplateSelection: false,
          isSecure: true,
          commentsData: 'test',
          overrideSecure: true,
          id: 'sidebarComment',
          inSidebar: true,
        })
      );

      component.registerForSidebarComments();

      expect(sidebarStatusSpy).toHaveBeenCalled();
      expect(component?.sidebarEnabled).toBeFalse();
      expect(sideBarDetailsMock).not.toHaveBeenCalled();
      expect(sideBarGetDetailsMock).toHaveBeenCalled();
    }));

    it('should close comments when page closes', () => {
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const closeCommentSpy = spyOn(sideBarService, 'setCommentSidebarStatus').and.callThrough();

      component?.ngOnDestroy();

      expect(closeCommentSpy).toHaveBeenCalledWith(false);
    });

    it('should toggle sidebar', () => {
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const setStatusSpy = spyOn(sideBarService, 'setCommentSidebarStatus').and.callThrough();

      component.sidebarEnabled = false;
      component.isInquiryMode = false;
      component.theForm.get('CertificationComments')?.patchValue('abc');
      component.registerForSidebarComments();
      component.toggleCommentSidebar();

      expect(setStatusSpy).toHaveBeenCalledWith(true);
      expect(component.sidebarEnabled).toBeTrue();

      component.toggleCommentSidebar();

      expect(setStatusSpy).toHaveBeenCalledWith(false);
      expect(component.sidebarEnabled).toBeFalse();
    });

    it('should toggle sidebar if in inquiry mode', fakeAsync(() => {
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const setStatusSpy = spyOn(sideBarService, 'setCommentSidebarStatus').and.callThrough();

      component.isInquiryMode = true;
      component.registerForSidebarComments();
      sideBarService.setCommentDetails('abc~');
      tick(100);
      component.sidebarEnabled = true;
      component.toggleCommentSidebar();

      expect(setStatusSpy).toHaveBeenCalledWith(false);
      expect(component.sidebarEnabled).toBeFalse();

      component.toggleCommentSidebar();

      expect(setStatusSpy).toHaveBeenCalledWith(true);
      expect(component.sidebarEnabled).toBeTrue();
    }));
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
});
