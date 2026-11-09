import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { Router, NavigationEnd } from '@angular/router';
import { BehaviorSubject, Subject } from 'rxjs';
import { CoreService } from 'projects/cm-midas-api';
import { LayoutComponent } from './layout.component';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { RdeService } from 'src/cm-services/core/rde.service';
import { AuthenticationService, DictionaryService, PatientService } from 'src/cm-services/public-api';

describe('LayoutComponent', () => {
  let component: LayoutComponent;
  let fixture: ComponentFixture<LayoutComponent>;

  let routerEvents$: Subject<any>;
  let notifyFormHeader$: Subject<boolean>;
  const commentSidebar$ = new BehaviorSubject<boolean>(false);
  const documentSidebar$ = new BehaviorSubject<boolean>(false);
  const crossTabSidebar$ = new BehaviorSubject<boolean>(false);
  const scheduleSidebar$ = new BehaviorSubject<boolean>(false);
  const moveEncounterSidebar$ = new BehaviorSubject<boolean>(false);
  const encFacilityChangeSidebar$ = new BehaviorSubject<boolean>(false);
  const displayJobsSessionSidebar$ = new BehaviorSubject<boolean>(false);
  const messageBoardSidebar$ = new BehaviorSubject<boolean>(false);
  const interQualSidebar$ = new BehaviorSubject<boolean>(false);
  const assignmentRulesSidebar$ = new BehaviorSubject<boolean>(false);
  const reassignedReviewsSidebar$ = new BehaviorSubject<boolean>(false);
  const workAssignmentSidebar$ = new BehaviorSubject<boolean>(false);
  const indicatorDefinitionSidebar$ = new BehaviorSubject<boolean>(false);
  const commentTemplateSidebar$ = new BehaviorSubject<boolean>(false);

  const authServiceMock: any = {
    isAuthenticated: jasmine.createSpy('isAuthenticated').and.returnValue(true),
    isAppModeRDE: jasmine.createSpy('isAppModeRDE').and.returnValue(false),
    isAppModeFOCUSRDE: jasmine.createSpy('isAppModeFOCUSRDE').and.returnValue(false),
    setSideBarState: jasmine.createSpy('setSideBarState'),
    getSideBarState: jasmine.createSpy('getSideBarState').and.returnValue(false),
    updateSideBarState: jasmine.createSpy('updateSideBarState'),
  };

  const patientServiceMock = {
    isPatientSelected: jasmine.createSpy('isPatientSelected').and.returnValue(false),
  };

  let rdeServiceMock: any;

  const commonPropertiesMock = {
    getShowFavorites: jasmine.createSpy('getShowFavorites').and.returnValue(true),
    getShowReminderNotes: jasmine.createSpy('getShowReminderNotes').and.returnValue(true),
  };

  let routerMock: any;

  const dictServiceMock = {
    focusOutObsMethod: jasmine.createSpy('focusOutObsMethod'),
  };

  const sidebarCommentServiceMock = {
    getCommentSidebarStatus: jasmine.createSpy('getCommentSidebarStatus').and.returnValue(commentSidebar$.asObservable()),
    setCommentSidebarStatus: jasmine.createSpy('setCommentSidebarStatus'),
    getDocumentSidebarStatus: jasmine.createSpy('getDocumentSidebarStatus').and.returnValue(documentSidebar$.asObservable()),
    setDocumentSidebarStatus: jasmine.createSpy('setDocumentSidebarStatus'),
    getCrossTabSidebarStatus: jasmine.createSpy('getCrossTabSidebarStatus').and.returnValue(crossTabSidebar$.asObservable()),
    setCrossTabSidebarStatus: jasmine.createSpy('setCrossTabSidebarStatus'),
    requestCloseCrossTabSidebar: jasmine.createSpy('requestCloseCrossTabSidebar'),
    getScheduleSidebarStatus: jasmine.createSpy('getScheduleSidebarStatus').and.returnValue(scheduleSidebar$.asObservable()),
    setScheduleSidebarStatus: jasmine.createSpy('setScheduleSidebarStatus'),
    requestCloseScheduleSidebar: jasmine.createSpy('requestCloseScheduleSidebar'),
    getMoveEncounterSidebarStatus: jasmine
      .createSpy('getMoveEncounterSidebarStatus')
      .and.returnValue(moveEncounterSidebar$.asObservable()),
    setMoveEncounterSidebarStatus: jasmine.createSpy('setMoveEncounterSidebarStatus'),
    requestCloseMoveEncounterSidebar: jasmine.createSpy('requestCloseMoveEncounterSidebar'),
    getEncFacilityChangeSidebarStatus: jasmine
      .createSpy('getEncFacilityChangeSidebarStatus')
      .and.returnValue(encFacilityChangeSidebar$.asObservable()),
    setEncFacilityChangeSidebarStatus: jasmine.createSpy('setEncFacilityChangeSidebarStatus'),
    requestCloseEncFacilityChangeSidebar: jasmine.createSpy('requestCloseEncFacilityChangeSidebar'),
    getDisplayJobsSessionSidebarStatus: jasmine
      .createSpy('getDisplayJobsSessionSidebarStatus')
      .and.returnValue(displayJobsSessionSidebar$.asObservable()),
    setDisplayJobsSessionSidebarStatus: jasmine.createSpy('setDisplayJobsSessionSidebarStatus'),
    requestCloseDisplayJobsSessionSidebar: jasmine.createSpy('requestCloseDisplayJobsSessionSidebar'),
    getMessageBoardSidebarStatus: jasmine
      .createSpy('getMessageBoardSidebarStatus')
      .and.returnValue(messageBoardSidebar$.asObservable()),
    setMessageBoardSidebarStatus: jasmine.createSpy('setMessageBoardSidebarStatus'),
    getInterQualSidebarStatus: jasmine.createSpy('getInterQualSidebarStatus').and.returnValue(interQualSidebar$.asObservable()),
    setInterQualSidebarStatus: jasmine.createSpy('setInterQualSidebarStatus'),
    getAssignmentRulesSidebarStatus: jasmine.createSpy('getAssignmentRulesSidebarStatus').and.returnValue(assignmentRulesSidebar$.asObservable()),
    setAssignmentRulesSidebarStatus: jasmine.createSpy('setAssignmentRulesSidebarStatus'),
    getReassignedReviewsSidebarStatus: jasmine.createSpy('getReassignedReviewsSidebarStatus').and.returnValue(reassignedReviewsSidebar$.asObservable()),
    setReassignedReviewsSidebarStatus: jasmine.createSpy('setReassignedReviewsSidebarStatus'),
    getWorkAssignmentSidebarStatus: jasmine
      .createSpy('getWorkAssignmentSidebarStatus')
      .and.returnValue(workAssignmentSidebar$.asObservable()),
    setWorkAssignmentSidebarStatus: jasmine.createSpy('setWorkAssignmentSidebarStatus'),
    getSmarTrackDefinitionSidebarStatus: jasmine
      .createSpy('getSmarTrackDefinitionSidebarStatus')
      .and.returnValue(indicatorDefinitionSidebar$.asObservable()),
    requestSmarTrackDefinitionAction: jasmine.createSpy('requestSmarTrackDefinitionAction'),
    getCommentTemplateSidebarStatus: jasmine
      .createSpy('getCommentTemplateSidebarStatus')
      .and.returnValue(commentTemplateSidebar$.asObservable()),
    setCommentTemplateSidebarStatus: jasmine.createSpy('setCommentTemplateSidebarStatus'),
  };

  const coreServiceMock = {};

  beforeEach(async () => {
    // Recreate subjects fresh for each test to avoid ObjectUnsubscribedError
    routerEvents$ = new Subject<any>();
    notifyFormHeader$ = new Subject<boolean>();
    rdeServiceMock = { notifyFormHeader: notifyFormHeader$ };
    routerMock = { events: routerEvents$.asObservable(), url: '/home' };

    // Reset spies
    authServiceMock.isAuthenticated.and.returnValue(true);
    authServiceMock.isAppModeRDE.and.returnValue(false);
    authServiceMock.isAppModeFOCUSRDE.and.returnValue(false);
    authServiceMock.setSideBarState.calls.reset();
    authServiceMock.getSideBarState.calls.reset();
    authServiceMock.getSideBarState.and.returnValue(false);
    authServiceMock.updateSideBarState.calls.reset();
    patientServiceMock.isPatientSelected.calls.reset();
    patientServiceMock.isPatientSelected.and.returnValue(false);
    commonPropertiesMock.getShowFavorites.calls.reset();
    commonPropertiesMock.getShowFavorites.and.returnValue(true);
    commonPropertiesMock.getShowReminderNotes.calls.reset();
    commonPropertiesMock.getShowReminderNotes.and.returnValue(true);
    dictServiceMock.focusOutObsMethod.calls.reset();
    sidebarCommentServiceMock.setCommentSidebarStatus.calls.reset();
    sidebarCommentServiceMock.setDocumentSidebarStatus.calls.reset();
    sidebarCommentServiceMock.setCrossTabSidebarStatus.calls.reset();
    sidebarCommentServiceMock.requestCloseCrossTabSidebar.calls.reset();
    sidebarCommentServiceMock.setScheduleSidebarStatus.calls.reset();
    sidebarCommentServiceMock.requestCloseScheduleSidebar.calls.reset();
    sidebarCommentServiceMock.setMoveEncounterSidebarStatus.calls.reset();
    sidebarCommentServiceMock.requestCloseMoveEncounterSidebar.calls.reset();
    sidebarCommentServiceMock.setEncFacilityChangeSidebarStatus.calls.reset();
    sidebarCommentServiceMock.requestCloseEncFacilityChangeSidebar.calls.reset();
    sidebarCommentServiceMock.setDisplayJobsSessionSidebarStatus.calls.reset();
    sidebarCommentServiceMock.requestCloseDisplayJobsSessionSidebar.calls.reset();
    sidebarCommentServiceMock.setMessageBoardSidebarStatus.calls.reset();
    sidebarCommentServiceMock.setAssignmentRulesSidebarStatus.calls.reset();
    sidebarCommentServiceMock.setReassignedReviewsSidebarStatus.calls.reset();
    sidebarCommentServiceMock.setWorkAssignmentSidebarStatus.calls.reset();
    sidebarCommentServiceMock.requestSmarTrackDefinitionAction.calls.reset();
    sidebarCommentServiceMock.requestSmarTrackDefinitionAction.and.stub();
    sidebarCommentServiceMock.setCommentTemplateSidebarStatus.calls.reset();
    routerMock.url = '/home';

    // Reset BehaviorSubjects
    commentSidebar$.next(false);
    documentSidebar$.next(false);
    crossTabSidebar$.next(false);
    scheduleSidebar$.next(false);
    moveEncounterSidebar$.next(false);
    encFacilityChangeSidebar$.next(false);
    displayJobsSessionSidebar$.next(false);
    messageBoardSidebar$.next(false);
    interQualSidebar$.next(false);
    assignmentRulesSidebar$.next(false);
    reassignedReviewsSidebar$.next(false);
    workAssignmentSidebar$.next(false);
    indicatorDefinitionSidebar$.next(false);
    commentTemplateSidebar$.next(false);

    await TestBed.configureTestingModule({
      declarations: [LayoutComponent],
      providers: [
        { provide: AuthenticationService, useValue: authServiceMock },
        { provide: PatientService, useValue: patientServiceMock },
        { provide: RdeService, useValue: rdeServiceMock },
        { provide: CommonPropertiesService, useValue: commonPropertiesMock },
        { provide: Router, useValue: routerMock },
        { provide: DictionaryService, useValue: dictServiceMock },
        { provide: SidebarCommentsService, useValue: sidebarCommentServiceMock },
        { provide: CoreService, useValue: coreServiceMock },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(LayoutComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // ============================================================
  // INITIAL STATE
  // ============================================================
  describe('INITIAL STATE', () => {
    it('should have showRdeFormHeader as false', () => {
      expect(component.showRdeFormHeader).toBeFalse();
    });

    it('should have hidePatientHeader as false', () => {
      expect(component.hidePatientHeader).toBeFalse();
    });

    it('should have commentsEnabled as false', () => {
      expect(component.commentsEnabled).toBeFalse();
    });

    it('should have documentEnabled as false', () => {
      expect(component.documentEnabled).toBeFalse();
    });

    it('should have crossTabEnabled as false', () => {
      expect(component.crossTabEnabled).toBeFalse();
    });

    it('should have moveEncounterEnabled as false', () => {
      expect(component.moveEncounterEnabled).toBeFalse();
    });

    it('should have encFacilityChangeEnabled as false', () => {
      expect(component.encFacilityChangeEnabled).toBeFalse();
    });

    it('should have isQualityManagementRoute as false', () => {
      expect(component.isQualityManagementRoute).toBeFalse();
    });

    it('should have isQualityReviewRoute as false', () => {
      expect(component.isQualityReviewRoute).toBeFalse();
    });

    it('should have isHCMRoute as false', () => {
      expect(component.isHCMRoute).toBeFalse();
    });

    it('should have subs as empty array', () => {
      expect(component.subs).toEqual([]);
    });
  });

  // ============================================================
  // ngOnInit
  // ============================================================
  describe('ngOnInit', () => {
    describe('setTimeout sidebar logic', () => {
      it('should close sidebar when isAppModeRDE is true', fakeAsync(() => {
        authServiceMock.isAppModeRDE.and.returnValue(true);
        component.ngOnInit();
        tick(10);
        expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(false, false);
      }));

      it('should close sidebar when isAppModeFOCUSRDE is true', fakeAsync(() => {
        authServiceMock.isAppModeFOCUSRDE.and.returnValue(true);
        component.ngOnInit();
        tick(10);
        expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(false, false);
      }));

      it('should close sidebar when both showFavorites and showReminderNotes are false', fakeAsync(() => {
        commonPropertiesMock.getShowFavorites.and.returnValue(false);
        commonPropertiesMock.getShowReminderNotes.and.returnValue(false);
        component.ngOnInit();
        tick(10);
        expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(false, false);
      }));

      it('should call updateSideBarState when none of the close conditions are met and width >= 968', fakeAsync(() => {
        // Default mocks: not RDE, not FOCUS, showFavorites=true, showReminderNotes=true
        // clientWidth is typically >= 968 in test
        spyOnProperty(document.documentElement, 'clientWidth', 'get').and.returnValue(1024);
        component.ngOnInit();
        tick(10);
        expect(authServiceMock.updateSideBarState).toHaveBeenCalled();
      }));

      it('should close sidebar when clientWidth < 968', fakeAsync(() => {
        spyOnProperty(document.documentElement, 'clientWidth', 'get').and.returnValue(500);
        component.ngOnInit();
        tick(10);
        expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(false, false);
      }));
    });

    describe('notifyFormHeader subscription', () => {
      it('should set showRdeFormHeader and close sidebar when selectedForm is true', fakeAsync(() => {
        spyOnProperty(document.documentElement, 'clientWidth', 'get').and.returnValue(1024);
        component.ngOnInit();
        tick(10);
        authServiceMock.setSideBarState.calls.reset();
        notifyFormHeader$.next(true);
        expect(component.showRdeFormHeader).toBeTrue();
        expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(false, false);
      }));

      it('should set showRdeFormHeader to false and NOT close sidebar when selectedForm is false', fakeAsync(() => {
        spyOnProperty(document.documentElement, 'clientWidth', 'get').and.returnValue(1024);
        component.ngOnInit();
        tick(10);
        authServiceMock.setSideBarState.calls.reset();
        notifyFormHeader$.next(false);
        expect(component.showRdeFormHeader).toBeFalse();
        expect(authServiceMock.setSideBarState).not.toHaveBeenCalled();
      }));
    });

    describe('router events subscription for hidePatientHeader', () => {
      it('should set hidePatientHeader to true for formdefinition URL', fakeAsync(() => {
        spyOnProperty(document.documentElement, 'clientWidth', 'get').and.returnValue(1024);
        component.ngOnInit();
        tick(10);
        routerEvents$.next(new NavigationEnd(1, '/formdefinition/123', '/formdefinition/123'));
        expect(component.hidePatientHeader).toBeTrue();
      }));

      it('should set hidePatientHeader to true for documentlist URL', fakeAsync(() => {
        spyOnProperty(document.documentElement, 'clientWidth', 'get').and.returnValue(1024);
        component.ngOnInit();
        tick(10);
        routerEvents$.next(new NavigationEnd(1, '/documentlist/456', '/documentlist/456'));
        expect(component.hidePatientHeader).toBeTrue();
      }));

      it('should set hidePatientHeader to false for other URLs', fakeAsync(() => {
        spyOnProperty(document.documentElement, 'clientWidth', 'get').and.returnValue(1024);
        component.ngOnInit();
        tick(10);
        routerEvents$.next(new NavigationEnd(1, '/home', '/home'));
        expect(component.hidePatientHeader).toBeFalse();
      }));

      // AB#1779855: Comment Template Definition (HCM/QM/Blood Review Templates) screens also hide
      // the patient header, same as formdefinition/documentlist.
      it('should set hidePatientHeader to true for commentsTemplateDefinition URL', fakeAsync(() => {
        spyOnProperty(document.documentElement, 'clientWidth', 'get').and.returnValue(1024);
        component.ngOnInit();
        tick(10);
        routerEvents$.next(
          new NavigationEnd(
            1,
            '/case-management-settings/commentsTemplateDefinition/CMTD',
            '/case-management-settings/commentsTemplateDefinition/CMTD'
          )
        );
        expect(component.hidePatientHeader).toBeTrue();
      }));

      it('should set hidePatientHeader to true for qm-review-templates URL', fakeAsync(() => {
        spyOnProperty(document.documentElement, 'clientWidth', 'get').and.returnValue(1024);
        component.ngOnInit();
        tick(10);
        routerEvents$.next(
          new NavigationEnd(
            1,
            '/case-management-settings/qm-review-templates',
            '/case-management-settings/qm-review-templates'
          )
        );
        expect(component.hidePatientHeader).toBeTrue();
      }));

      it('should set hidePatientHeader to true for blood-review-templates URL', fakeAsync(() => {
        spyOnProperty(document.documentElement, 'clientWidth', 'get').and.returnValue(1024);
        component.ngOnInit();
        tick(10);
        routerEvents$.next(
          new NavigationEnd(
            1,
            '/case-management-settings/blood-review-templates',
            '/case-management-settings/blood-review-templates'
          )
        );
        expect(component.hidePatientHeader).toBeTrue();
      }));

      it('should ignore non-NavigationEnd events', fakeAsync(() => {
        spyOnProperty(document.documentElement, 'clientWidth', 'get').and.returnValue(1024);
        component.ngOnInit();
        tick(10);
        component.hidePatientHeader = false;
        routerEvents$.next({ type: 'other' });
        expect(component.hidePatientHeader).toBeFalse();
      }));
    });

    describe('comment sidebar subscription', () => {
      beforeEach(fakeAsync(() => {
        spyOnProperty(document.documentElement, 'clientWidth', 'get').and.returnValue(1024);
        component.ngOnInit();
        tick(10);
        authServiceMock.setSideBarState.calls.reset();
      }));

      it('should set commentsEnabled and open sidebar when status is true', () => {
        commentSidebar$.next(true);
        expect(component.commentsEnabled).toBeTrue();
        expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(true, false);
      });

      it('should close sidebar when status is false and sidebarPrevEnabled is false', () => {
        // `distinctUntilChanged()` only lets a `false` through once it's a real transition — establish
        // a genuine prior "open" first, the same as the app can only ever "close" something open.
        commentSidebar$.next(true);
        authServiceMock.setSideBarState.calls.reset();
        component['sidebarPrevEnabled'] = false;
        commentSidebar$.next(false);
        expect(component.commentsEnabled).toBeFalse();
        expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(false, false);
      });

      it('should open sidebar when status is false but sidebarPrevEnabled is true', () => {
        commentSidebar$.next(true);
        authServiceMock.setSideBarState.calls.reset();
        component['sidebarPrevEnabled'] = true;
        commentSidebar$.next(false);
        expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(true, false);
        // sidebarPrevEnabled should remain true: (!false && true)
        expect(component['sidebarPrevEnabled']).toBeTrue();
      });

      it('should set sidebarPrevEnabled correctly when both status and prev are true', () => {
        component['sidebarPrevEnabled'] = true;
        commentSidebar$.next(true);
        // (true && true) || (!true && true) = true || false = true
        expect(component['sidebarPrevEnabled']).toBeTrue();
      });
    });

    // AB#1779855: Comment Template Definition sidebar (HCM/QM/Blood Review Templates) follows the
    // exact same open/close pattern as the comments/documents sidebars above.
    describe('commentTemplate sidebar subscription', () => {
      beforeEach(fakeAsync(() => {
        spyOnProperty(document.documentElement, 'clientWidth', 'get').and.returnValue(1024);
        component.ngOnInit();
        tick(10);
        authServiceMock.setSideBarState.calls.reset();
      }));

      it('should set commentTemplateEnabled and open sidebar when status is true', () => {
        commentTemplateSidebar$.next(true);
        expect(component.commentTemplateEnabled).toBeTrue();
        expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(true, false);
      });

      it('should close sidebar when status is false and sidebarPrevEnabled is false', () => {
        component['sidebarPrevEnabled'] = false;
        commentTemplateSidebar$.next(false);
        expect(component.commentTemplateEnabled).toBeFalse();
        expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(false, false);
      });

      it('should open sidebar when status is false but sidebarPrevEnabled is true', () => {
        component['sidebarPrevEnabled'] = true;
        commentTemplateSidebar$.next(false);
        expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(true, false);
        expect(component['sidebarPrevEnabled']).toBeTrue();
      });

      it('should set sidebarPrevEnabled correctly when both status and prev are true', () => {
        component['sidebarPrevEnabled'] = true;
        commentTemplateSidebar$.next(true);
        expect(component['sidebarPrevEnabled']).toBeTrue();
      });
    });

    describe('document sidebar subscription', () => {
      beforeEach(fakeAsync(() => {
        spyOnProperty(document.documentElement, 'clientWidth', 'get').and.returnValue(1024);
        component.ngOnInit();
        tick(10);
        authServiceMock.setSideBarState.calls.reset();
      }));

      it('should set documentEnabled when status is true', () => {
        documentSidebar$.next(true);
        expect(component.documentEnabled).toBeTrue();
        expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(true, false);
      });

      it('should close sidebar when status is false and sidebarPrevEnabled is false', () => {
        documentSidebar$.next(true);
        authServiceMock.setSideBarState.calls.reset();
        component['sidebarPrevEnabled'] = false;
        documentSidebar$.next(false);
        expect(component.documentEnabled).toBeFalse();
        expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(false, false);
      });

      it('should open sidebar when status is false but sidebarPrevEnabled is true', () => {
        documentSidebar$.next(true);
        authServiceMock.setSideBarState.calls.reset();
        component['sidebarPrevEnabled'] = true;
        documentSidebar$.next(false);
        expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(true, false);
      });
    });

    describe('crossTab sidebar subscription', () => {
      beforeEach(fakeAsync(() => {
        spyOnProperty(document.documentElement, 'clientWidth', 'get').and.returnValue(1024);
        component.ngOnInit();
        tick(10);
        authServiceMock.setSideBarState.calls.reset();
      }));

      it('should set crossTabEnabled when status is true', () => {
        crossTabSidebar$.next(true);
        expect(component.crossTabEnabled).toBeTrue();
      });

      it('should close sidebar and reset sidebarPrevEnabled when crosstab opens and sidebar is open', () => {
        authServiceMock.getSideBarState.and.returnValue(true);
        crossTabSidebar$.next(true);
        expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(false, false);
        expect(component['sidebarPrevEnabled']).toBeFalse();
      });

      it('should NOT close sidebar when crosstab opens but sidebar is already closed', () => {
        authServiceMock.getSideBarState.and.returnValue(false);
        crossTabSidebar$.next(true);
        expect(authServiceMock.setSideBarState).not.toHaveBeenCalled();
      });

      it('should close sidebar when crosstab closes and sidebarPrevEnabled is false', () => {
        crossTabSidebar$.next(true);
        authServiceMock.setSideBarState.calls.reset();
        component['sidebarPrevEnabled'] = false;
        crossTabSidebar$.next(false);
        expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(false, false);
      });

      it('should NOT close sidebar when crosstab closes and sidebarPrevEnabled is true', () => {
        crossTabSidebar$.next(true);
        authServiceMock.setSideBarState.calls.reset();
        component['sidebarPrevEnabled'] = true;
        crossTabSidebar$.next(false);
        expect(authServiceMock.setSideBarState).not.toHaveBeenCalled();
      });
    });

    describe('moveEncounter sidebar subscription', () => {
      beforeEach(fakeAsync(() => {
        spyOnProperty(document.documentElement, 'clientWidth', 'get').and.returnValue(1024);
        component.ngOnInit();
        tick(10);
        authServiceMock.setSideBarState.calls.reset();
      }));

      it('should set moveEncounterEnabled when status is true', () => {
        moveEncounterSidebar$.next(true);
        expect(component.moveEncounterEnabled).toBeTrue();
      });

      it('should close sidebar without touching sidebarPrevEnabled when the panel opens and sidebar is open', () => {
        component['sidebarPrevEnabled'] = true;
        authServiceMock.getSideBarState.and.returnValue(true);
        moveEncounterSidebar$.next(true);
        expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(false, false);
        // Unlike the old behavior, opening the panel must NOT forget that Favorites was open —
        // otherwise closing the panel on its own (Cancel/X), rather than via the toggler, leaves
        // Favorites stuck closed with nothing to reopen it.
        expect(component['sidebarPrevEnabled']).toBeTrue();
      });

      it('should NOT close sidebar when the panel opens but sidebar is already closed', () => {
        authServiceMock.getSideBarState.and.returnValue(false);
        moveEncounterSidebar$.next(true);
        expect(authServiceMock.setSideBarState).not.toHaveBeenCalled();
      });

      it('should close sidebar when the panel closes and sidebarPrevEnabled is false', () => {
        moveEncounterSidebar$.next(true);
        authServiceMock.setSideBarState.calls.reset();
        component['sidebarPrevEnabled'] = false;
        moveEncounterSidebar$.next(false);
        expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(false, false);
      });

      it('should reopen favourites when the panel closes on its own and sidebarPrevEnabled is true', () => {
        moveEncounterSidebar$.next(true);
        authServiceMock.setSideBarState.calls.reset();
        component['sidebarPrevEnabled'] = true;
        moveEncounterSidebar$.next(false);
        expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(true, false);
      });

      it('should reopen favourites when the panel closes after a pending favourites-open request', () => {
        moveEncounterSidebar$.next(true);
        authServiceMock.setSideBarState.calls.reset();
        component['pendingFavouritesOpen'] = true;
        moveEncounterSidebar$.next(false);
        expect(component['pendingFavouritesOpen']).toBeFalse();
        expect(component['sidebarPrevEnabled']).toBeTrue();
        expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(true, false);
      });

      it('should reopen favourites end-to-end: Favorites open -> row click opens the panel -> the panel closes on its own (Cancel/X, not the toggler)', () => {
        // Favorites is open when the row is clicked.
        component['sidebarPrevEnabled'] = true;
        authServiceMock.getSideBarState.and.returnValue(true);

        moveEncounterSidebar$.next(true); // row click opens the panel
        expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(false, false);
        authServiceMock.setSideBarState.calls.reset();

        moveEncounterSidebar$.next(false); // panel's own Cancel/X, no toggler click in between
        expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(true, false);
      });
    });

    describe('encFacilityChange sidebar subscription (task 18.28)', () => {
      // Mirrors the moveEncounter sidebar subscription above exactly — same Favorites-arbitration
      // rules, applied to `encFacilityChangeEnabled` instead of `moveEncounterEnabled`.
      beforeEach(fakeAsync(() => {
        spyOnProperty(document.documentElement, 'clientWidth', 'get').and.returnValue(1024);
        component.ngOnInit();
        tick(10);
        authServiceMock.setSideBarState.calls.reset();
      }));

      it('should set encFacilityChangeEnabled when status is true', () => {
        encFacilityChangeSidebar$.next(true);
        expect(component.encFacilityChangeEnabled).toBeTrue();
      });

      it('should close sidebar without touching sidebarPrevEnabled when the panel opens and sidebar is open', () => {
        component['sidebarPrevEnabled'] = true;
        authServiceMock.getSideBarState.and.returnValue(true);
        encFacilityChangeSidebar$.next(true);
        expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(false, false);
        expect(component['sidebarPrevEnabled']).toBeTrue();
      });

      it('should NOT close sidebar when the panel opens but sidebar is already closed', () => {
        authServiceMock.getSideBarState.and.returnValue(false);
        encFacilityChangeSidebar$.next(true);
        expect(authServiceMock.setSideBarState).not.toHaveBeenCalled();
      });

      it('should close sidebar when the panel closes and sidebarPrevEnabled is false', () => {
        encFacilityChangeSidebar$.next(true);
        authServiceMock.setSideBarState.calls.reset();
        component['sidebarPrevEnabled'] = false;
        encFacilityChangeSidebar$.next(false);
        expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(false, false);
      });

      it('should reopen favourites when the panel closes on its own and sidebarPrevEnabled is true', () => {
        encFacilityChangeSidebar$.next(true);
        authServiceMock.setSideBarState.calls.reset();
        component['sidebarPrevEnabled'] = true;
        encFacilityChangeSidebar$.next(false);
        expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(true, false);
      });

      it('should reopen favourites when the panel closes after a pending favourites-open request', () => {
        encFacilityChangeSidebar$.next(true);
        authServiceMock.setSideBarState.calls.reset();
        component['pendingFavouritesOpen'] = true;
        encFacilityChangeSidebar$.next(false);
        expect(component['pendingFavouritesOpen']).toBeFalse();
        expect(component['sidebarPrevEnabled']).toBeTrue();
        expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(true, false);
      });

      it('should NOT reopen favourites when a sibling tab announces its already-false default (distinctUntilChanged)', () => {
        // Reproduces the live bug: Patient Data Management's `sympl-tabs` keeps every tab's component
        // alive rather than destroying an inactive one, so returning to the page reconstructs the whole
        // tab tree — every sibling tab's constructor effect fires its own first run, re-announcing
        // `false` even for a tab the user never opened this visit. Before `distinctUntilChanged()`, that
        // redundant `false` (the subject's value was already `false`) was treated as a real "panel just
        // closed" transition, and — with `sidebarPrevEnabled` left `true` from an earlier, unrelated
        // toggler click — reopened Favorites even though nothing had actually closed.
        component['sidebarPrevEnabled'] = true;
        authServiceMock.setSideBarState.calls.reset();

        encFacilityChangeSidebar$.next(false); // redundant: subject is already false, no real change

        expect(authServiceMock.setSideBarState).not.toHaveBeenCalled();
      });
    });

    describe('assignmentRules sidebar subscription', () => {
      beforeEach(fakeAsync(() => {
        spyOnProperty(document.documentElement, 'clientWidth', 'get').and.returnValue(1024);
        component.ngOnInit();
        tick(10);
        authServiceMock.setSideBarState.calls.reset();
      }));

      it('should set assignmentRulesEnabled and open the sidebar when status is true', () => {
        assignmentRulesSidebar$.next(true);
        expect(component.assignmentRulesEnabled).toBeTrue();
        expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(true, false);
      });

      it('should close the sidebar and clear sidebarPrevEnabled when status is false and prev was false', () => {
        component['sidebarPrevEnabled'] = false;
        assignmentRulesSidebar$.next(false);
        expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(false, false);
        expect(component['sidebarPrevEnabled']).toBeFalse();
      });

      it('should open the sidebar and leave sidebarPrevEnabled true when status is false but prev was true', () => {
        component['sidebarPrevEnabled'] = true;
        assignmentRulesSidebar$.next(false);
        expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(true, false);
        expect(component['sidebarPrevEnabled']).toBeTrue();
      });
    });

    describe('workAssignment sidebar subscription', () => {
      beforeEach(fakeAsync(() => {
        spyOnProperty(document.documentElement, 'clientWidth', 'get').and.returnValue(1024);
        component.ngOnInit();
        tick(10);
        authServiceMock.setSideBarState.calls.reset();
      }));

      it('should set workAssignmentEnabled and open the sidebar when status is true', () => {
        workAssignmentSidebar$.next(true);
        expect(component.workAssignmentEnabled).toBeTrue();
        expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(true, false);
      });

      it('should close the sidebar and clear sidebarPrevEnabled when status is false and prev was false', () => {
        component['sidebarPrevEnabled'] = false;
        workAssignmentSidebar$.next(false);
        expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(false, false);
        expect(component['sidebarPrevEnabled']).toBeFalse();
      });

      it('should open the sidebar and leave sidebarPrevEnabled true when status is false but prev was true', () => {
        component['sidebarPrevEnabled'] = true;
        workAssignmentSidebar$.next(false);
        expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(true, false);
        expect(component['sidebarPrevEnabled']).toBeTrue();
      });
    });

    describe('messageBoard sidebar subscription', () => {
      beforeEach(fakeAsync(() => {
        spyOnProperty(document.documentElement, 'clientWidth', 'get').and.returnValue(1024);
        component.ngOnInit();
        tick(10);
        authServiceMock.setSideBarState.calls.reset();
      }));

      it('should set messageBoardEnabled and open the sidebar when status is true', () => {
        messageBoardSidebar$.next(true);
        expect(component['messageBoardEnabled']).toBeTrue();
        expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(true, false);
      });

      it('should close the sidebar and clear sidebarPrevEnabled when status is false and prev was false', () => {
        // distinctUntilChanged() only passes a `false` once it's a real transition.
        messageBoardSidebar$.next(true);
        authServiceMock.setSideBarState.calls.reset();
        component['sidebarPrevEnabled'] = false;
        messageBoardSidebar$.next(false);
        expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(false, false);
        expect(component['sidebarPrevEnabled']).toBeFalse();
      });

      it('should open the sidebar and leave sidebarPrevEnabled true when status is false but prev was true', () => {
        messageBoardSidebar$.next(true);
        authServiceMock.setSideBarState.calls.reset();
        component['sidebarPrevEnabled'] = true;
        messageBoardSidebar$.next(false);
        expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(true, false);
        expect(component['sidebarPrevEnabled']).toBeTrue();
      });
    });

    describe('schedule sidebar subscription', () => {
      // Mirrors the crossTab sidebar subscription exactly.
      beforeEach(fakeAsync(() => {
        spyOnProperty(document.documentElement, 'clientWidth', 'get').and.returnValue(1024);
        component.ngOnInit();
        tick(10);
        authServiceMock.setSideBarState.calls.reset();
      }));

      it('should close the sidebar and reset sidebarPrevEnabled when schedule opens and sidebar is open', () => {
        authServiceMock.getSideBarState.and.returnValue(true);
        scheduleSidebar$.next(true);
        expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(false, false);
        expect(component['sidebarPrevEnabled']).toBeFalse();
      });

      it('should NOT close the sidebar when schedule opens but sidebar is already closed', () => {
        authServiceMock.getSideBarState.and.returnValue(false);
        scheduleSidebar$.next(true);
        expect(authServiceMock.setSideBarState).not.toHaveBeenCalled();
      });

      it('should reopen favourites when schedule closes after a pending favourites-open request', () => {
        // distinctUntilChanged() only passes a `false` once it's a real transition.
        scheduleSidebar$.next(true);
        authServiceMock.setSideBarState.calls.reset();
        component['pendingFavouritesOpen'] = true;
        scheduleSidebar$.next(false);
        expect(component['pendingFavouritesOpen']).toBeFalse();
        expect(component['sidebarPrevEnabled']).toBeTrue();
        expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(true, false);
      });

      it('should close the sidebar when schedule closes and sidebarPrevEnabled is false', () => {
        scheduleSidebar$.next(true);
        authServiceMock.setSideBarState.calls.reset();
        component['sidebarPrevEnabled'] = false;
        scheduleSidebar$.next(false);
        expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(false, false);
      });

      it('should do nothing when schedule closes and sidebarPrevEnabled is already true with no pending request', () => {
        scheduleSidebar$.next(true);
        authServiceMock.setSideBarState.calls.reset();
        component['sidebarPrevEnabled'] = true;
        scheduleSidebar$.next(false);
        expect(authServiceMock.setSideBarState).not.toHaveBeenCalled();
      });
    });

    describe('displayJobsSession sidebar subscription', () => {
      // Mirrors the moveEncounter sidebar subscription exactly.
      beforeEach(fakeAsync(() => {
        spyOnProperty(document.documentElement, 'clientWidth', 'get').and.returnValue(1024);
        component.ngOnInit();
        tick(10);
        authServiceMock.setSideBarState.calls.reset();
      }));

      it('should set displayJobsSessionPanelEnabled when status is true', () => {
        displayJobsSessionSidebar$.next(true);
        expect(component.displayJobsSessionPanelEnabled).toBeTrue();
      });

      it('should close the sidebar without touching sidebarPrevEnabled when the panel opens and sidebar is open', () => {
        component['sidebarPrevEnabled'] = true;
        authServiceMock.getSideBarState.and.returnValue(true);
        displayJobsSessionSidebar$.next(true);
        expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(false, false);
        expect(component['sidebarPrevEnabled']).toBeTrue();
      });

      it('should NOT close the sidebar when the panel opens but sidebar is already closed', () => {
        authServiceMock.getSideBarState.and.returnValue(false);
        displayJobsSessionSidebar$.next(true);
        expect(authServiceMock.setSideBarState).not.toHaveBeenCalled();
      });

      it('should close the sidebar when the panel closes and sidebarPrevEnabled is false', () => {
        displayJobsSessionSidebar$.next(true);
        authServiceMock.setSideBarState.calls.reset();
        component['sidebarPrevEnabled'] = false;
        displayJobsSessionSidebar$.next(false);
        expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(false, false);
      });

      it('should reopen favourites when the panel closes on its own and sidebarPrevEnabled is true', () => {
        displayJobsSessionSidebar$.next(true);
        authServiceMock.setSideBarState.calls.reset();
        component['sidebarPrevEnabled'] = true;
        displayJobsSessionSidebar$.next(false);
        expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(true, false);
      });

      it('should reopen favourites when the panel closes after a pending favourites-open request', () => {
        displayJobsSessionSidebar$.next(true);
        authServiceMock.setSideBarState.calls.reset();
        component['pendingFavouritesOpen'] = true;
        displayJobsSessionSidebar$.next(false);
        expect(component['pendingFavouritesOpen']).toBeFalse();
        expect(component['sidebarPrevEnabled']).toBeTrue();
        expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(true, false);
      });
    });

    describe('interQual sidebar subscription', () => {
      beforeEach(fakeAsync(() => {
        spyOnProperty(document.documentElement, 'clientWidth', 'get').and.returnValue(1024);
        component.ngOnInit();
        tick(10);
        authServiceMock.setSideBarState.calls.reset();
      }));

      it('should set interQualEnabled and always open the sidebar when status is true', () => {
        interQualSidebar$.next(true);
        expect(component.interQualEnabled).toBeTrue();
        expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(true, false);
      });

      it('should reopen favourites when InterQual closes after a pending favourites-open request', () => {
        component['pendingFavouritesOpen'] = true;
        interQualSidebar$.next(false);
        expect(component['pendingFavouritesOpen']).toBeFalse();
        expect(component['sidebarPrevEnabled']).toBeTrue();
        expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(true, false);
      });

      it('should close favourites when InterQual closes with no pending request and sidebarPrevEnabled is false', () => {
        component['sidebarPrevEnabled'] = false;
        interQualSidebar$.next(false);
        expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(false, false);
      });

      it('should do nothing when InterQual closes with no pending request and sidebarPrevEnabled is already true', () => {
        component['sidebarPrevEnabled'] = true;
        interQualSidebar$.next(false);
        expect(authServiceMock.setSideBarState).not.toHaveBeenCalled();
      });
    });

    describe('indicator definition sidebar subscription', () => {
      beforeEach(fakeAsync(() => {
        spyOnProperty(document.documentElement, 'clientWidth', 'get').and.returnValue(1024);
        component.ngOnInit();
        tick(10);
        authServiceMock.setSideBarState.calls.reset();
      }));

      it('should track the panel and open the sidebar when status is true', () => {
        indicatorDefinitionSidebar$.next(true);
        expect(component['smartrackDefinitionEnabled']).toBeTrue();
        expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(true, false);
      });

      it('should keep sidebarPrevEnabled when the panel opens over an open sidebar', () => {
        component['sidebarPrevEnabled'] = true;
        indicatorDefinitionSidebar$.next(true);
        expect(component['sidebarPrevEnabled']).toBeTrue();
      });

      it('should close the sidebar when the panel closes and the sidebar was not open before', () => {
        indicatorDefinitionSidebar$.next(true);
        component['sidebarPrevEnabled'] = false;
        authServiceMock.setSideBarState.calls.reset();
        indicatorDefinitionSidebar$.next(false);
        expect(component['smartrackDefinitionEnabled']).toBeFalse();
        expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(false, false);
        expect(component['sidebarPrevEnabled']).toBeFalse();
      });

      it('should leave the sidebar open (Favorites) when the panel closes and the sidebar was open before', () => {
        indicatorDefinitionSidebar$.next(true);
        component['sidebarPrevEnabled'] = true;
        authServiceMock.setSideBarState.calls.reset();
        indicatorDefinitionSidebar$.next(false);
        expect(component['smartrackDefinitionEnabled']).toBeFalse();
        expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(true, false);
        expect(authServiceMock.setSideBarState).not.toHaveBeenCalledWith(false, false);
        expect(component['sidebarPrevEnabled']).toBeTrue();
      });

      it('should show Favorites on the first toggler click while the panel is open', () => {
        indicatorDefinitionSidebar$.next(true);
        component['sidebarPrevEnabled'] = false;
        sidebarCommentServiceMock.requestSmarTrackDefinitionAction.and.callFake(() => indicatorDefinitionSidebar$.next(false));
        authServiceMock.setSideBarState.calls.reset();

        component.onSidebarTogglerClicked();

        expect(sidebarCommentServiceMock.requestSmarTrackDefinitionAction).toHaveBeenCalledWith({ type: 'close' });
        expect(component['smartrackDefinitionEnabled']).toBeFalse();
        expect(component['sidebarPrevEnabled']).toBeTrue();
        expect(authServiceMock.setSideBarState).not.toHaveBeenCalledWith(false, false);
        expect(authServiceMock.setSideBarState.calls.mostRecent().args).toEqual([true, false]);
      });
    });

    describe('updateRouteFlags on init and navigation', () => {
      it('should set isQualityManagementRoute when URL includes qualitymanagement', fakeAsync(() => {
        routerMock.url = '/qualitymanagement/review';
        spyOnProperty(document.documentElement, 'clientWidth', 'get').and.returnValue(1024);
        component.ngOnInit();
        tick(10);
        expect(component.isQualityManagementRoute).toBeTrue();
      }));

      it('should set isQualityReviewRoute when URL includes qualityreview', fakeAsync(() => {
        routerMock.url = '/qualityreview/123';
        spyOnProperty(document.documentElement, 'clientWidth', 'get').and.returnValue(1024);
        component.ngOnInit();
        tick(10);
        expect(component.isQualityReviewRoute).toBeTrue();
      }));

      it('should set isHCMRoute for avoidable-denied URL', fakeAsync(() => {
        routerMock.url = '/avoidable-denied/1';
        spyOnProperty(document.documentElement, 'clientWidth', 'get').and.returnValue(1024);
        component.ngOnInit();
        tick(10);
        expect(component.isHCMRoute).toBeTrue();
      }));

      it('should set isHCMRoute for concurrentreview URL', fakeAsync(() => {
        routerMock.url = '/concurrentreview/1';
        spyOnProperty(document.documentElement, 'clientWidth', 'get').and.returnValue(1024);
        component.ngOnInit();
        tick(10);
        expect(component.isHCMRoute).toBeTrue();
      }));

      it('should set isHCMRoute for certification URL', fakeAsync(() => {
        routerMock.url = '/certification/1';
        spyOnProperty(document.documentElement, 'clientWidth', 'get').and.returnValue(1024);
        component.ngOnInit();
        tick(10);
        expect(component.isHCMRoute).toBeTrue();
      }));

      it('should set isHCMRoute for discharge-planning URL', fakeAsync(() => {
        routerMock.url = '/discharge-planning/1';
        spyOnProperty(document.documentElement, 'clientWidth', 'get').and.returnValue(1024);
        component.ngOnInit();
        tick(10);
        expect(component.isHCMRoute).toBeTrue();
      }));

      it('should set isHCMRoute for support-services URL', fakeAsync(() => {
        routerMock.url = '/support-services/1';
        spyOnProperty(document.documentElement, 'clientWidth', 'get').and.returnValue(1024);
        component.ngOnInit();
        tick(10);
        expect(component.isHCMRoute).toBeTrue();
      }));

      it('should set all route flags to false for /home URL', fakeAsync(() => {
        routerMock.url = '/home';
        spyOnProperty(document.documentElement, 'clientWidth', 'get').and.returnValue(1024);
        component.ngOnInit();
        tick(10);
        expect(component.isQualityManagementRoute).toBeFalse();
        expect(component.isQualityReviewRoute).toBeFalse();
        expect(component.isHCMRoute).toBeFalse();
      }));

      it('should update route flags on NavigationEnd event', fakeAsync(() => {
        routerMock.url = '/home';
        spyOnProperty(document.documentElement, 'clientWidth', 'get').and.returnValue(1024);
        component.ngOnInit();
        tick(10);
        expect(component.isQualityManagementRoute).toBeFalse();

        routerMock.url = '/qualitymanagement/review';
        routerEvents$.next(new NavigationEnd(2, '/qualitymanagement/review', '/qualitymanagement/review'));
        expect(component.isQualityManagementRoute).toBeTrue();
      }));
    });
  });

  // ============================================================
  // ngOnDestroy
  // ============================================================
  describe('ngOnDestroy', () => {
    it('should unsubscribe from notifyFormHeader', fakeAsync(() => {
      spyOnProperty(document.documentElement, 'clientWidth', 'get').and.returnValue(1024);
      component.ngOnInit();
      tick(10);
      spyOn(rdeServiceMock.notifyFormHeader, 'unsubscribe');
      component.ngOnDestroy();
      expect(rdeServiceMock.notifyFormHeader.unsubscribe).toHaveBeenCalled();
    }));
  });

  // ============================================================
  // resizeForm
  // ============================================================
  describe('resizeForm', () => {
    it('should execute without error', () => {
      expect(() => component.resizeForm()).not.toThrow();
    });
  });

  // ============================================================
  // isAuthenticated
  // ============================================================
  describe('isAuthenticated', () => {
    it('should return true when authenticated', () => {
      authServiceMock.isAuthenticated.and.returnValue(true);
      expect(component.isAuthenticated()).toBeTrue();
    });

    it('should return false when not authenticated', () => {
      authServiceMock.isAuthenticated.and.returnValue(false);
      expect(component.isAuthenticated()).toBeFalse();
    });
  });

  // ============================================================
  // isDocumentViewerActive
  // ============================================================
  describe('isDocumentViewerActive', () => {
    it('should return true when URL includes document-viewer', () => {
      routerMock.url = '/some/document-viewer/path';
      expect(component.isDocumentViewerActive()).toBeTrue();
    });

    it('should return false when URL does not include document-viewer', () => {
      routerMock.url = '/home';
      expect(component.isDocumentViewerActive()).toBeFalse();
    });
  });

  // ============================================================
  // isPDFViewerActive
  // ============================================================
  describe('isPDFViewerActive', () => {
    it('should return true when URL includes pdf-viewer', () => {
      routerMock.url = '/some/pdf-viewer/path';
      expect(component.isPDFViewerActive()).toBeTrue();
    });

    it('should return false when URL does not include pdf-viewer', () => {
      routerMock.url = '/home';
      expect(component.isPDFViewerActive()).toBeFalse();
    });
  });

  // ============================================================
  // isPatientSelected
  // ============================================================
  describe('isPatientSelected', () => {
    it('should return true when authenticated and patient selected', () => {
      authServiceMock.isAuthenticated.and.returnValue(true);
      patientServiceMock.isPatientSelected.and.returnValue(true);
      expect(component.isPatientSelected()).toBeTrue();
    });

    it('should return false when not authenticated', () => {
      authServiceMock.isAuthenticated.and.returnValue(false);
      patientServiceMock.isPatientSelected.and.returnValue(true);
      expect(component.isPatientSelected()).toBeFalse();
    });

    it('should return false when authenticated but no patient selected', () => {
      authServiceMock.isAuthenticated.and.returnValue(true);
      patientServiceMock.isPatientSelected.and.returnValue(false);
      expect(component.isPatientSelected()).toBeFalse();
    });
  });

  // ============================================================
  // toggleSideNav
  // ============================================================
  describe('toggleSideNav', () => {
    it('should toggle sidebar from closed to open', () => {
      authServiceMock.getSideBarState.and.returnValue(false);
      component.toggleSideNav();
      expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(true, true);
    });

    it('should toggle sidebar from open to closed', () => {
      authServiceMock.getSideBarState.and.returnValue(true);
      component.toggleSideNav();
      expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(false, true);
    });
  });

  // ============================================================
  // onSidebarTogglerClicked
  // ============================================================
  describe('onSidebarTogglerClicked', () => {
    it('should close comment sidebar and set sidebarPrevEnabled when comments enabled and prev was false', () => {
      component.commentsEnabled = true;
      component['sidebarPrevEnabled'] = false;
      component.onSidebarTogglerClicked();
      expect(component['sidebarPrevEnabled']).toBeTrue();
      expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(true, false);
      expect(sidebarCommentServiceMock.setCommentSidebarStatus).toHaveBeenCalledWith(false);
    });

    it('should close comment sidebar without changing sidebarPrevEnabled when prev was true', () => {
      component.commentsEnabled = true;
      component['sidebarPrevEnabled'] = true;
      component.onSidebarTogglerClicked();
      expect(sidebarCommentServiceMock.setCommentSidebarStatus).toHaveBeenCalledWith(false);
      // setSideBarState should NOT be called in this path (sidebarPrevEnabled was already true)
    });

    it('should close document sidebar when document enabled and prev was false', () => {
      component.commentsEnabled = false;
      component.documentEnabled = true;
      component['sidebarPrevEnabled'] = false;
      component.onSidebarTogglerClicked();
      expect(component['sidebarPrevEnabled']).toBeTrue();
      expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(true, false);
      expect(sidebarCommentServiceMock.setDocumentSidebarStatus).toHaveBeenCalledWith(false);
    });

    it('should close document sidebar without changing sidebarPrevEnabled when prev was true', () => {
      component.commentsEnabled = false;
      component.documentEnabled = true;
      component['sidebarPrevEnabled'] = true;
      component.onSidebarTogglerClicked();
      expect(sidebarCommentServiceMock.setDocumentSidebarStatus).toHaveBeenCalledWith(false);
    });

    // AB#1779855: Comment Template sidebar (HCM/QM/Blood Review Templates) follows the same
    // close pattern as comments/documents above, checked after crossTab/interQual in the chain.
    it('should close commentTemplate sidebar and set sidebarPrevEnabled when enabled and prev was false', () => {
      component.commentsEnabled = false;
      component.documentEnabled = false;
      component.crossTabEnabled = false;
      component.commentTemplateEnabled = true;
      component['sidebarPrevEnabled'] = false;
      component.onSidebarTogglerClicked();
      expect(component['sidebarPrevEnabled']).toBeTrue();
      expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(true, false);
      expect(sidebarCommentServiceMock.setCommentTemplateSidebarStatus).toHaveBeenCalledWith(false);
    });

    it('should close commentTemplate sidebar without changing sidebarPrevEnabled when prev was true', () => {
      component.commentsEnabled = false;
      component.documentEnabled = false;
      component.crossTabEnabled = false;
      component.commentTemplateEnabled = true;
      component['sidebarPrevEnabled'] = true;
      component.onSidebarTogglerClicked();
      expect(authServiceMock.setSideBarState).not.toHaveBeenCalled();
      expect(sidebarCommentServiceMock.setCommentTemplateSidebarStatus).toHaveBeenCalledWith(false);
    });

    it('should close crossTab sidebar when crossTab enabled and prev was false', () => {
      component.commentsEnabled = false;
      component.documentEnabled = false;
      component.crossTabEnabled = true;
      component['sidebarPrevEnabled'] = false;
      component.onSidebarTogglerClicked();
      expect(component['pendingFavouritesOpen']).toBeTrue();
      expect(sidebarCommentServiceMock.requestCloseCrossTabSidebar).toHaveBeenCalled();
    });

    it('should close crossTab sidebar without changing sidebarPrevEnabled when prev was true', () => {
      component.commentsEnabled = false;
      component.documentEnabled = false;
      component.crossTabEnabled = true;
      component['sidebarPrevEnabled'] = true;
      component.onSidebarTogglerClicked();
      expect(component['pendingFavouritesOpen']).toBeTrue();
      expect(sidebarCommentServiceMock.requestCloseCrossTabSidebar).toHaveBeenCalled();
    });

    it('should request-close the Move Encounter panel when it is enabled and no earlier sidebar is', () => {
      component.commentsEnabled = false;
      component.documentEnabled = false;
      component.crossTabEnabled = false;
      component['scheduleEnabled'] = false;
      component.moveEncounterEnabled = true;
      component['sidebarPrevEnabled'] = false;
      component.onSidebarTogglerClicked();
      expect(component['pendingFavouritesOpen']).toBeTrue();
      expect(sidebarCommentServiceMock.requestCloseMoveEncounterSidebar).toHaveBeenCalled();
    });

    it('should request-close the Change Encounter Facility panel when it is enabled and no earlier sidebar is', () => {
      component.commentsEnabled = false;
      component.documentEnabled = false;
      component.crossTabEnabled = false;
      component['scheduleEnabled'] = false;
      component.moveEncounterEnabled = false;
      component.encFacilityChangeEnabled = true;
      component['sidebarPrevEnabled'] = false;
      component.onSidebarTogglerClicked();
      expect(component['pendingFavouritesOpen']).toBeTrue();
      expect(sidebarCommentServiceMock.requestCloseEncFacilityChangeSidebar).toHaveBeenCalled();
    });

    it('should open the sidebar and request an indicator definition close when the panel is open and prev was false', () => {
      component.commentsEnabled = false;
      component.documentEnabled = false;
      component.crossTabEnabled = false;
      component['smartrackDefinitionEnabled'] = true;
      component['sidebarPrevEnabled'] = false;
      component.onSidebarTogglerClicked();
      expect(component['sidebarPrevEnabled']).toBeTrue();
      expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(true, false);
      expect(sidebarCommentServiceMock.requestSmarTrackDefinitionAction).toHaveBeenCalledWith({ type: 'close' });
      expect(component['pendingFavouritesOpen']).toBeFalse();
    });

    it('should only request an indicator definition close when the panel is open and prev was true', () => {
      component.commentsEnabled = false;
      component.documentEnabled = false;
      component.crossTabEnabled = false;
      component['smartrackDefinitionEnabled'] = true;
      component['sidebarPrevEnabled'] = true;
      authServiceMock.setSideBarState.calls.reset();
      component.onSidebarTogglerClicked();
      expect(authServiceMock.setSideBarState).not.toHaveBeenCalled();
      expect(sidebarCommentServiceMock.requestSmarTrackDefinitionAction).toHaveBeenCalledWith({ type: 'close' });
      expect(component['sidebarPrevEnabled']).toBeTrue();
    });

    it('should not touch the indicator definition panel when it is closed', () => {
      component.commentsEnabled = false;
      component.documentEnabled = false;
      component.crossTabEnabled = false;
      component['smartrackDefinitionEnabled'] = false;
      component.onSidebarTogglerClicked();
      expect(sidebarCommentServiceMock.requestSmarTrackDefinitionAction).not.toHaveBeenCalled();
    });

    it('should call toggleSideNav and flip sidebarPrevEnabled when no sidebars are enabled', () => {
      component.commentsEnabled = false;
      component.documentEnabled = false;
      component.crossTabEnabled = false;
      component['sidebarPrevEnabled'] = false;
      authServiceMock.getSideBarState.and.returnValue(false);
      component.onSidebarTogglerClicked();
      expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(true, true);
      expect(component['sidebarPrevEnabled']).toBeTrue();
    });

    it('should toggle sidebarPrevEnabled from true to false when no sidebars enabled', () => {
      component.commentsEnabled = false;
      component.documentEnabled = false;
      component.crossTabEnabled = false;
      component['sidebarPrevEnabled'] = true;
      authServiceMock.getSideBarState.and.returnValue(true);
      component.onSidebarTogglerClicked();
      expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(false, true);
      expect(component['sidebarPrevEnabled']).toBeFalse();
    });

    it('should set sidebarPrevEnabled and open the sidebar when reassignedReviews is enabled and prev was false', () => {
      component.reassignedReviewsEnabled = true;
      component['sidebarPrevEnabled'] = false;
      component.onSidebarTogglerClicked();
      expect(component['sidebarPrevEnabled']).toBeTrue();
      expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(true, false);
    });

    it('should do nothing further when reassignedReviews is enabled and prev was already true', () => {
      component.reassignedReviewsEnabled = true;
      component['sidebarPrevEnabled'] = true;
      component.onSidebarTogglerClicked();
      expect(authServiceMock.setSideBarState).not.toHaveBeenCalled();
    });

    it('should close assignmentRules sidebar and set sidebarPrevEnabled when enabled and prev was false', () => {
      component.assignmentRulesEnabled = true;
      component['sidebarPrevEnabled'] = false;
      component.onSidebarTogglerClicked();
      expect(component['sidebarPrevEnabled']).toBeTrue();
      expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(true, false);
      expect(sidebarCommentServiceMock.setAssignmentRulesSidebarStatus).toHaveBeenCalledWith(false);
    });

    it('should close assignmentRules sidebar without changing sidebarPrevEnabled when prev was true', () => {
      component.assignmentRulesEnabled = true;
      component['sidebarPrevEnabled'] = true;
      component.onSidebarTogglerClicked();
      expect(authServiceMock.setSideBarState).not.toHaveBeenCalled();
      expect(sidebarCommentServiceMock.setAssignmentRulesSidebarStatus).toHaveBeenCalledWith(false);
    });

    it('should close workAssignment sidebar and set sidebarPrevEnabled when enabled and prev was false', () => {
      component.workAssignmentEnabled = true;
      component['sidebarPrevEnabled'] = false;
      component.onSidebarTogglerClicked();
      expect(component['sidebarPrevEnabled']).toBeTrue();
      expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(true, false);
      expect(sidebarCommentServiceMock.setWorkAssignmentSidebarStatus).toHaveBeenCalledWith(false);
    });

    it('should close workAssignment sidebar without changing sidebarPrevEnabled when prev was true', () => {
      component.workAssignmentEnabled = true;
      component['sidebarPrevEnabled'] = true;
      component.onSidebarTogglerClicked();
      expect(authServiceMock.setSideBarState).not.toHaveBeenCalled();
      expect(sidebarCommentServiceMock.setWorkAssignmentSidebarStatus).toHaveBeenCalledWith(false);
    });

    it('should request-close the schedule sidebar when enabled', () => {
      component['scheduleEnabled'] = true;
      component.onSidebarTogglerClicked();
      expect(component['pendingFavouritesOpen']).toBeTrue();
      expect(sidebarCommentServiceMock.requestCloseScheduleSidebar).toHaveBeenCalled();
    });

    it('should request-close InterQual when enabled', () => {
      component.interQualEnabled = true;
      component.onSidebarTogglerClicked();
      expect(component['pendingFavouritesOpen']).toBeTrue();
      expect(sidebarCommentServiceMock.setInterQualSidebarStatus).toHaveBeenCalledWith(false);
    });

    it('should close messageBoard sidebar and set sidebarPrevEnabled when enabled and prev was false', () => {
      component['messageBoardEnabled'] = true;
      component['sidebarPrevEnabled'] = false;
      component.onSidebarTogglerClicked();
      expect(component['sidebarPrevEnabled']).toBeTrue();
      expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(true, false);
      expect(sidebarCommentServiceMock.setMessageBoardSidebarStatus).toHaveBeenCalledWith(false);
    });

    it('should close messageBoard sidebar without changing sidebarPrevEnabled when prev was true', () => {
      component['messageBoardEnabled'] = true;
      component['sidebarPrevEnabled'] = true;
      component.onSidebarTogglerClicked();
      expect(authServiceMock.setSideBarState).not.toHaveBeenCalled();
      expect(sidebarCommentServiceMock.setMessageBoardSidebarStatus).toHaveBeenCalledWith(false);
    });

    it('should request-close the displayJobsSession panel when enabled', () => {
      component.displayJobsSessionPanelEnabled = true;
      component.onSidebarTogglerClicked();
      expect(component['pendingFavouritesOpen']).toBeTrue();
      expect(sidebarCommentServiceMock.requestCloseDisplayJobsSessionSidebar).toHaveBeenCalled();
    });
  });

  // ============================================================
  // layoutTextFocusOut
  // ============================================================
  describe('layoutTextFocusOut', () => {
    it('should call dictService.focusOutObsMethod with false', () => {
      component.layoutTextFocusOut();
      expect(dictServiceMock.focusOutObsMethod).toHaveBeenCalledWith(false);
    });
  });
});
