import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { ConcurrentReviewEntryComponent } from 'src/cm-case-management/concurrent-review-entry/concurrent-review-entry.component';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  HelpService as ApiHelpService,
  PatientService as ApiPatientService,
  DictFilter,
  Dictionary,
  EncounterService,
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
import { FooterComponent } from 'src/cm-case-management/concurrent-review-entry/footer/footer.component';
import { HeaderComponent } from 'src/cm-case-management/concurrent-review-entry/header/header.component';
import { GeneralTabComponent } from 'src/cm-case-management/concurrent-review-entry/general-tab/general-tab.component';
import { HCMService } from 'projects/cm-midas-api';
import { ToastrModule } from 'ngx-toastr';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { CMValidators } from 'src/cm-core/classes/validators';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { of, throwError } from 'rxjs';
import { CoreService } from 'src/cm-services/public-api';
import { FormBuilder } from '@angular/forms';

describe('ConcurrentReviewEntryComponent', () => {
  let component: ConcurrentReviewEntryComponent;
  let fixture: ComponentFixture<ConcurrentReviewEntryComponent>;
  let HCMServiceMock: HCMService;
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        ConcurrentReviewEntryComponent,
        CmCoreModule,
        CommonModule,
        NgxSpinnerModule,
        FooterComponent,
        HeaderComponent,
        GeneralTabComponent,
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
        EncounterService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ConcurrentReviewEntryComponent);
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

  describe('sidebar comments triggered', () => {
    it('should register to sidebar', fakeAsync(() => {
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const sidebarStatusSpy = spyOn(sideBarService, 'getCommentSidebarStatus').and.returnValue(of(true));
      const sideBarDetailsMock = spyOn(sideBarService, 'setCommentDetails').and.callThrough();
      const sideBarGetDetailsMock = spyOn(sideBarService, 'getCommentDetails').and.callThrough();

      const formPatchSpy = spyOn(component.theForm?.get('ReviewerComments'), 'patchValue').and.callThrough();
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
          showTemplateSelection: true,
          isSecure: true,
          templateOrigin: Dictionary?.HCMCommentsTemplates531,
          filterTemplates: DictFilter?.HCMCommentTemplate,
          templateFunction: 'HCMConcurrentReview',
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

    // it('should register to sidebar service', () => {
    //   const registerSpy = spyOn(component, 'registerForSidebarComments').and.callThrough();
    //   const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
    //   const closeCommentSpy = spyOn(sideBarService, 'setCommentSidebarStatus').and.callThrough();

    //   component.sidebarEnabled = true;
    //   component.ngAfterViewInit();

    //   expect(closeCommentSpy).toHaveBeenCalled();
    //   expect(registerSpy).toHaveBeenCalled();
    // });

    // it('should toggle sidebar', () => {
    //   const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
    //   const setStatusSpy = spyOn(sideBarService, 'setCommentSidebarStatus').and.callThrough();

    //   component.sidebarEnabled = false;
    //   component.toggleCommentSidebar();

    //   expect(setStatusSpy).toHaveBeenCalledWith(true);
    //   expect(component.sidebarEnabled).toBeTrue();

    //   component.toggleCommentSidebar();

    //   expect(setStatusSpy).toHaveBeenCalledWith(false);
    //   expect(component.sidebarEnabled).toBeFalse();
    // });
  });

  // it('should load data successfully', () => {
  //   const mockResponse = {
  //     Data: {
  //       ConcurrentReviews: [
  //         {
  //           Completed: 'Completed',
  //           IntensityOfService: 'High',
  //           SeverityOfIllness: 'Critical',
  //         },
  //       ],
  //     },
  //     SeriesExtendedScreenData: null,
  //     EpisodeExtendedScreenData: null,
  //   } as any;
  //   spyOn(component, 'assignFields');
  //   spyOn(HCMServiceMock, 'getHCMEntry').and.returnValue(of(mockResponse));
  //   component['loadTheData']();

  //   expect(component.theData.ConcurrentReviews[0].Completed).toEqual('Completed');
  //   expect(component.seriesExtScreenData).toBeNull();
  //   expect(component.episodeExtScreenData).toBeNull();
  //   expect(component.multiSelectData.IntensityOfService).toEqual('High');
  //   expect(component.multiSelectData.SeverityOfIllness).toEqual('Critical');
  //   expect(component.assignFields).toHaveBeenCalled();
  // });

  // it('should assign data from storage when storedData is provided', () => {
  //   const storedData = {
  //     patient: { FocusName: 'Test Patient' },
  //     patientOID: '12345',
  //     theData: {},
  //     seriesExtScreenData: {},
  //     episodeExtScreenData: {},
  //     status: 'active',
  //     accordionState: {
  //       detailsAccordion: true,
  //       payerAccordion: true,
  //       seriesAccordion: false,
  //       symplrAccordionState: [0, 1],
  //     },
  //   };

  //   component['assignDataFromStorage'](storedData);
  //   expect(component.patient).toEqual(storedData.patient);
  //   expect(component.status).toEqual(storedData.status);
  // });

  // describe('secure comments', () => {
  //   it('should set comment as secure', () => {
  //     const coreServ = fixture.debugElement.injector.get(CoreService);
  //     const secureCommSpy = spyOn(coreServ, 'getSecureComment').and.returnValue(
  //       of({ Secured: true } as SecureCommentInfo)
  //     );

  //     component.getSecureComments();

  //     expect(secureCommSpy).toHaveBeenCalled();
  //     expect(component.secureComments).toBeTrue();
  //   });

  //   it('should throw error ', () => {
  //     const coreServ = fixture.debugElement.injector.get(CoreService);
  //     const secureCommSpy = spyOn(coreServ, 'getSecureComment').and.returnValue(
  //       throwError(() => new Error('No response'))
  //     );

  //     component.getSecureComments();

  //     expect(secureCommSpy).toHaveBeenCalled();
  //     expect(component.secureComments).toBeFalse();
  //   });
  // });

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

  it('should call updateValueAndValidity on DateOfNextReview and DateOfReview controls', () => {
    component.theForm = new FormBuilder().group({
      DateOfNextReview: [''],
      DateOfReview: [''],
    });
    const dateOfNextReviewControl = component.theForm?.controls['DateOfNextReview'];
    const dateOfReviewControl = component.theForm?.controls['DateOfReview'];

    spyOn(dateOfNextReviewControl, 'updateValueAndValidity');
    spyOn(dateOfReviewControl, 'updateValueAndValidity');

    component.onUIchangedate();

    expect(dateOfNextReviewControl?.updateValueAndValidity).toHaveBeenCalled();
    expect(dateOfReviewControl?.updateValueAndValidity).toHaveBeenCalled();
  });
});
