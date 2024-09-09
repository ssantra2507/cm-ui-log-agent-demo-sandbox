import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { AvoidableDeniedComponent } from 'src/cm-case-management/avoidable-denied/avoidable-denied.component';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  HelpService as ApiHelpService,
  PatientService as ApiPatientService,
  DictFilter,
  Dictionary,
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
import { FooterComponent } from 'src/cm-case-management/avoidable-denied/footer/footer.component';
import { HeaderComponent } from 'src/cm-case-management/avoidable-denied/header/header.component';
import { AppealTabComponent } from 'src/cm-case-management/avoidable-denied/appeal-tab/appeal-tab.component';
import { NotesTabComponent } from 'src/cm-case-management/avoidable-denied/notes-tab/notes-tab.component';
import { PayerAttributionsTabComponent } from 'src/cm-case-management/avoidable-denied/payer-attributions-tab/payer-attributions-tab.component';
import { ShippingTabComponent } from 'src/cm-case-management/avoidable-denied/shipping-tab/shipping-tab.component';
import { HCMService } from 'projects/cm-midas-api';
import { ToastrModule } from 'ngx-toastr';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { CMValidators } from 'src/cm-core/classes/validators';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { of, throwError } from 'rxjs';
import { CoreService } from 'src/cm-services/public-api';
import { FormArray, FormControl, FormGroup, UntypedFormArray } from '@angular/forms';
import { EntriesComponent } from './entries/entries.component';
import { CmCaseManagementService } from '../cm-case-management.service';
import { MessageComponent } from 'src/cm-core/modal/message/message.component';
import { UserFieldsComponent } from 'src/cm-core/tabcomponents/user-fields/user-fields.component';

describe('AvoidableDeniedComponent', () => {
  let component: AvoidableDeniedComponent;
  let fixture: ComponentFixture<AvoidableDeniedComponent>;
  let HCMServiceMock: HCMService;
  let modalService: BsModalService;
  let cmcasemanagementMock: CmCaseManagementService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        AvoidableDeniedComponent,
        EntriesComponent,
        CmCoreModule,
        CommonModule,
        NgxSpinnerModule,
        FooterComponent,
        HeaderComponent,
        AppealTabComponent,
        NotesTabComponent,
        PayerAttributionsTabComponent,
        ShippingTabComponent,
        UpperCasePipe,
        ToastrModule.forRoot(),
        NgIdleKeepaliveModule.forRoot(),
      ],
      providers: [
        ApiAuthService,
        ApiCoreService,
        ApiHelpService,
        ApiPatientService,
        WorklistService,
        Router,
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({
                PatientOID: '1',
                EncounterOID: '1',
                FunctionCode: 'URAD',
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
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AvoidableDeniedComponent);
    component = fixture.componentInstance;
    HCMServiceMock = TestBed.inject(HCMService);
    cmcasemanagementMock = TestBed.inject(CmCaseManagementService);
    modalService = TestBed.inject(BsModalService);
    component.theForm = new FormGroup({
      EncounterDRG: new FormControl(''),
      PatientOID: new FormControl(''),
      EncounterOID: new FormControl(''),
      AvoidableDaysComments: new FormControl(''),
      DRGFinal: new FormControl(''),
      Tracer: new FormControl(''),

      AvoidableDeniedDays: new FormArray([
        new FormGroup({
          TypeOfDaysAD: new FormControl(''),
          DateOfADDaysBegin: new FormControl(''),
          DateOfADDaysEnd: new FormControl(''),
          Location: new FormControl(''),
          EnteredBy: new FormControl(''),
          DollarsAvoidableDenied: new FormControl(''),
          NonAttributedCauses: new FormArray([
            new FormGroup({
              FieldID: new FormControl(''),
              isNew: new FormControl(''),
            }),
          ]),
          ShippingInformation: new FormArray([
            new FormGroup({
              Carrier: new FormControl('abc'),
              ShippingComments: new FormControl('abc'),
            }),
          ]),
          PhysicianAttribution: new FormArray([
            new FormGroup({
              FieldID: new FormControl(''),
              isNew: new FormControl(''),
            }),
          ]),
        }),
      ]),
    });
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
    let value = { length: 1, pTableId: 'NonAttributedCauses' };

    component.ngOnInit();
    cmcasemanagementMock.setNewRow(value);

    const formArray = component['getAvoidableDeniedDaysByIndex'](0).get('NonAttributedCauses') as FormArray;
    expect(formArray.length).toBe(1);
    expect(formArray.at(0).value).toEqual({ FieldID: '', isNew: '' });
  });

  it('should call duplicateEntry', () => {
    let grid = {
      isNew: true,
      FieldID: 1,
      AuthorizationNo: '213323',
      AvoidableDeniedDays: '1',
      CaseIDNo: '1234',
      DateAppealClosed: '',
      DateAppealDue: '',
      DateOfADDaysBegin: '7/4/2024',
      DateOfADDaysEnd: '7/4/2024',
      DateOfDenial: '2/1/2024',
      DaysRecovered: '',
      DetailsNotes: '',
      DollarsAvoidableDenied: '500.00',
      DollarsRecovered: '',
      InsuranceNo: '222333',
      EnteredBy: {
        OID: 611,
        Name: 'Anchana,George',
        Code: '331',
      },
      Location: {
        OID: 3,
        Name: '3100 West',
        Code: '31W',
      },
      MinimalNavigatorData: '',
      PayerADDays: {
        OID: 147,
        Name: 'axp test demo',
        Code: '15',
      },
      TotalDepartmentDays: '',
      TotalPhysicianDays: '',
      TypeOfDaysAD: {
        OID: 34,
        Name: 'Denial-technical',
        Code: '24',
      },
      TypeOfDaysRecovered: {
        OID: 0,
        Name: '',
        Code: '',
      },
      TransferOK: '',
      TransferWarningMessage: '',
      AppealHistory: [],
      Appeals: [],
      DepartmentAttribution: [],
      NonAttributedCauses: [],
      PhysicianAttribution: [],
      ShippingInformation: [],
      Files: [
        {
          File: {
            OID: 34934,
            Name: '1.PNG',
            Code: '',
          },
        },
      ],
    };

    let value = { grid: grid, controlName: 'AvoidableDeniedDays' };
    component.selectedRowIndex = 0;
    component['duplicateEntry'](0);

    const formArray = component.avoidableDeniedDays;
    expect(formArray.length).toBe(2);
  });

  describe('addNewEntries', () => {
    it('should add new row to array', () => {
      component.addNewAvoidableDeniableEntries();
      const formArray = component.theForm.get('AvoidableDeniedDays') as FormArray;
      const length = formArray.length;
      expect(formArray.length).toEqual(1);
    });
  });

  describe('getSelectedRows', () => {
    it('should set selectedTabIndex', () => {
      const rowIndex = 2;
      component.selectedTabIndex = 1;
      component.getSelectedRows(rowIndex);
      expect(component.selectedRowIndex).toEqual(rowIndex);
      expect(component.selectedTabIndex).toEqual(1);
    });
    it('should reset selectedTabIndex', () => {
      const rowIndex = -1;
      component.selectedTabIndex = 1;
      component.getSelectedRows(rowIndex);
      expect(component.selectedTabIndex).toEqual(0);
    });
  });

  describe('selectedTabWithInfo', () => {
    it('should set tabIndex', () => {
      const event = {
        detail: {
          index: 2,
          name: 'payers',
        },
      };
      spyOn(cmcasemanagementMock, 'setIsTabSwitched');
      component.selectedTabWithInfo(event);
      expect(component.selectedTabIndex).toEqual(2);
      expect(cmcasemanagementMock.setIsTabSwitched).toHaveBeenCalledWith('payers');
    });
  });
  describe('sidebar comments triggered', () => {
    it('should register to sidebar', fakeAsync(() => {
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const sidebarStatusSpy = spyOn(sideBarService, 'getCommentSidebarStatus').and.returnValue(of(true));
      const sideBarDetailsMock = spyOn(sideBarService, 'setCommentDetails').and.callThrough();
      const sideBarGetDetailsMock = spyOn(sideBarService, 'getCommentDetails').and.callThrough();

      const formPatchSpy = spyOn(component.theForm?.get('AvoidableDaysComments'), 'patchValue').and.callThrough();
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

    it('should register to sidebar service', fakeAsync(() => {
      const registerSpy = spyOn(component, 'registerForSidebarComments').and.callThrough();
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const closeCommentSpy = spyOn(sideBarService, 'setCommentSidebarStatus').and.callThrough();

      component.sidebarEnabled = true;
      component.ngAfterViewInit();
      tick(250);

      expect(closeCommentSpy).toHaveBeenCalled();
      expect(registerSpy).toHaveBeenCalled();

      const formPatchSpy = spyOn(component.theForm.get('AvoidableDaysComments'), 'patchValue').and.callThrough();
      const formValueUpdate = spyOn(component.theForm, 'updateValueAndValidity').and.callThrough();
      const markDirty = spyOn(component.theForm?.get('AvoidableDaysComments'), 'markAsDirty').and.callThrough();

      sideBarService.setCommentDetails('abc');
      tick(100);

      expect(formPatchSpy).toHaveBeenCalledWith('abc');
      expect(formValueUpdate).toHaveBeenCalled();
      expect(markDirty).toHaveBeenCalled();
    }));

    it('should toggle sidebar', () => {
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const setStatusSpy = spyOn(sideBarService, 'setCommentSidebarStatus').and.callThrough();

      component.sidebarEnabled = false;
      component.isInquiryMode = false;
      component.theForm.get('AvoidableDaysComments')?.patchValue('abc');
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
  describe('Delete function', () => {
    it('should remove an existing detail from the state', () => {
      let selectindex = 1;
      const message =
        'Are you sure you want to delete this Avoidable/Denied type </br> and  all its associated information ';
      const expectedOptions = { ignoreBackdropClick: true };
      const resModelRef: any = {
        content: {
          cancelbuttontext: 'Cancel',
          cancelstyle: 'btn-primary',
          formclosed: true,
          formsaved: true,
          icon: 'warning',
          iconDisplay: true,
          idle: false,
          message: 'test',
          value: 'OK',
        },
        hide: () => {},
        id: 3,

        setClass: {},
      };

      const spyShow: any = spyOn(modalService, 'show').and.returnValue(resModelRef);

      modalService.onHide = of(true) as any;

      component['modelOption'](message, false);
      component['deleteEntry'](selectindex);
      component.popupmodel.content.value = 'OK';
      expect(component.popupmodel.content.value).toBe('OK');
    });
    it('should remove an existing detail from the state', () => {
      let selectindex = 0;
      const message =
        'Are you sure you want to delete this Avoidable/Denied type </br> and  all its associated information ';
      const expectedOptions = { ignoreBackdropClick: true };
      const resModelRef: any = {
        content: {
          cancelbuttontext: 'Cancel',
          cancelstyle: 'btn-primary',
          formclosed: true,
          formsaved: true,
          icon: 'warning',
          iconDisplay: true,
          idle: false,
          message: 'test',
          value: 'OK',
        },
        hide: () => {},
        id: 3,

        setClass: {},
      };

      const spyShow: any = spyOn(modalService, 'show').and.returnValue(resModelRef);

      modalService.onHide = of(true) as any;

      component['modelOption'](message, false);
      component['deleteEntry'](selectindex);
      component.popupmodel.content.value = 'OK';

      expect(component.popupmodel.content.value).toBe('OK');
      expect(component.avoidableDeniedDays.length).toBe(1);
    });
    it('should remove an existing detail from the state', () => {
      let selectindex = 0;
      const message =
        'Are you sure you want to delete this Avoidable/Denied type </br> and  all its associated information ';
      const expectedOptions = { ignoreBackdropClick: true };
      const resModelRef: any = {
        content: {
          cancelbuttontext: 'Cancel',
          cancelstyle: 'btn-primary',
          formclosed: true,
          formsaved: true,
          icon: 'warning',
          iconDisplay: true,
          idle: false,
          message: 'test',
          value: 'Cancel',
        },
        hide: () => {},
        id: 3,

        setClass: {},
      };

      const spyShow: any = spyOn(modalService, 'show').and.returnValue(resModelRef);

      modalService.onHide = of(true) as any;

      component['modelOption'](message, false, true);
      component['deleteEntry'](selectindex);
      component.popupmodel.content.value = 'Cancel';

      expect(component.popupmodel.content.value).toBe('Cancel');
      expect(component.avoidableDeniedDays.length).toBe(1);
    });
    it('should remove an existing detail from the state', () => {
      let selectindex = 0;
      const message =
        'Are you sure you want to delete this Avoidable/Denied type </br> and  all its associated information ';
      const expectedOptions = { ignoreBackdropClick: true };
      const resModelRef: any = {
        content: {
          cancelbuttontext: 'Cancel',
          cancelstyle: 'btn-primary',
          formclosed: true,
          formsaved: true,
          icon: 'warning',
          iconDisplay: true,
          idle: false,
          message: 'test',
          value: 'Cancel',
        },
        hide: () => {},
        id: 3,

        setClass: {},
      };

      const spyShow: any = spyOn(modalService, 'show').and.returnValue(resModelRef);

      modalService.onHide = of(true) as any;

      component['modelOption'](message);
      component['deleteEntry'](selectindex);
      component.popupmodel.content.value = 'Cancel';

      expect(component.popupmodel.content.value).toBe('Cancel');
      expect(component.avoidableDeniedDays.length).toBe(1);
    });
  });

  describe('Save certification', () => {
    it('should trigger invalid save', fakeAsync(() => {

      const coreServiceInjector = fixture.debugElement.injector.get(CoreService);
      const ruleServiceInjector = fixture.debugElement.injector.get(RulesService);
      const saveClickedSpy = spyOn(ruleServiceInjector, 'setclikedsaveformStatus').and.callThrough();

      const processInvalidSpy = spyOn(component, 'processInvalidSave').and.callFake(() => null);
      component.theForm.setErrors({someError: true});
      component.child = {
        theForm: new FormGroup({}),
        processOnSaveRules: () => true
      } as unknown as UserFieldsComponent;
      component.child.theForm.setErrors({
        someErrors: true
      })
      component.saveForm(true);
      tick();

      expect(saveClickedSpy).toHaveBeenCalled();
      expect(processInvalidSpy).toHaveBeenCalled();
      expect(component.isAccordionExpanded.UserFieldsAccordion).toBeTrue();
    })
    )
    // it('should trigger save', fakeAsync(() => {

    //   const hcmServiceInjector = fixture.debugElement.injector.get(HCMService);
    //   const res = 0 as unknown as HttpEvent<number>
    //   const saveApiSpy = spyOn(hcmServiceInjector, 'setHCMCert').and.returnValue(of(res));

    //   const newPayer = component.newCertificationEntry()
    //   newPayer.patchValue(
    //     {
    //       Payer: { OID: 1, Code: '1', Name: 'Test' },
    //       PayerStatus: { OID: 1, Code: '1', Name: 'PRINCIPAL' },
    //     }
    //   )
    //   component.getCertification.at(0).patchValue(
    //     newPayer.value
    //   );

    //   component.isLoading = false;
    //   component.primaryCount = 1;
    //   component.saveForm(false);
    //   tick(100);

    //   expect(saveApiSpy).toHaveBeenCalled();
    // })
    // )
  })
});
