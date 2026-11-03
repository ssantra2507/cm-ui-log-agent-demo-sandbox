import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { SidebarComponent } from './sidebar.component';
import { NO_ERRORS_SCHEMA, ElementRef, EventEmitter } from '@angular/core';
import { Router } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { CoreService } from 'src/cm-services/core/core.service';
import { FormBuilder, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { BehaviorSubject, of, Subject, EMPTY, Observable } from 'rxjs';
import { AuthenticationService, DictionaryService, FavoritesService, OpenitemsService, HomeService } from 'src/cm-services/public-api';
import { RemindernoteService } from 'src/cm-services/app/remindernote.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { MenuService } from 'src/cm-services/core/menu.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { SidebarCommentsService, WorkAssignmentSidebarDetails } from 'src/cm-services/app/sidebar-comments.service';
import { CMValidators } from 'src/cm-core/classes/validators';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { DashboardService } from 'src/cm-services/app/dashboard.service';
import { CareManagementFunctions, CMFunction } from 'src/cm-model/classes/care-management-functions';
import { FunctionListItem, HCMService, MidasFunctions, ReporTrackService } from 'projects/cm-midas-api';
import { MidasUser, ReminderNote } from 'src/cm-model/user';
import { Utilities, MAX_WINDOW_WIDTH_IPAD } from 'src/cm-core/classes/utilities';

type UICMFunction = FunctionListItem & CMFunction;

describe('SidebarComponent', () => {
  let component: SidebarComponent;
  let fixture: ComponentFixture<SidebarComponent>;

  // ── Mock services ──
  const mockMidasUser: Partial<MidasUser> = {
    OID: 1,
    Name: 'test',
    Favorites: {
      Items: [
        { ButtonText: 'Registration', FunctionCode: MidasFunctions.REG, FunctionOID: 1 },
        { ButtonText: 'Worklist', FunctionCode: MidasFunctions.AUE, FunctionOID: 2 },
      ],
      WorklistRule: '',
    },
  };

  const authServiceMock = {
    getUser: jasmine.createSpy('getUser').and.returnValue(mockMidasUser),
    isAppModeCM: jasmine.createSpy('isAppModeCM').and.returnValue(true),
    isFunctionSupported: jasmine.createSpy('isFunctionSupported').and.returnValue(true),
    setSideBarState: jasmine.createSpy('setSideBarState'),
    // AB#1780622: ngOnInit subscribes to this to re-run getUserFavorites() once the site auth mode
    // resolves, since Favorites renders on shell init and may run before that HTTP round trip lands.
    siteAuthTypeResolved: new EventEmitter<void>(),
  };

  const reminderNoteServiceMock = {
    getAllReminderNotes: jasmine.createSpy('getAllReminderNotes'),
    areThereReminderNotes: jasmine.createSpy('areThereReminderNotes').and.returnValue(2),
    reminderNotes: {
      Notes: [
        { OID: 1, UserOID: 1, Subject: 'Note1', Message: 'msg1', CreationDateTime: '', CreationDate: '01/01', CreationTime: '10:00', Select: false },
        { OID: 2, UserOID: 1, Subject: 'Note2', Message: 'msg2', CreationDateTime: '', CreationDate: '01/02', CreationTime: '11:00', Select: true },
      ],
    },
    deleteNoteDisabled: jasmine.createSpy('deleteNoteDisabled').and.returnValue(false),
    reminderClick: jasmine.createSpy('reminderClick'),
    deleteReminderNote: jasmine.createSpy('deleteReminderNote'),
    deleteReminder: jasmine.createSpy('deleteReminder'),
  };

  const favoriteServiceMock = {
    getFocusName: jasmine.createSpy('getFocusName').and.returnValue('FocusName'),
    getFavoriteText: jasmine.createSpy('getFavoriteText').and.callFake((text, code, focus) => text),
  };

  const modalOnHideSubject = new Subject<void>();
  const modalServiceMock = {
    show: jasmine.createSpy('show').and.returnValue({ hide: jasmine.createSpy('hide') } as any),
    onHidden: of(null),
    onHide: modalOnHideSubject.asObservable(),
  };

  const routerMock = {
    navigate: jasmine.createSpy('navigate'),
    navigateByUrl: jasmine.createSpy('navigateByUrl'),
  };

  const commonPropertiesMock = {
    getShowFavorites: jasmine.createSpy('getShowFavorites').and.returnValue(true),
    getShowReminderNotes: jasmine.createSpy('getShowReminderNotes').and.returnValue(true),
  };

  const menuServiceMock = {
    checkFooterTabsItem: jasmine.createSpy('checkFooterTabsItem').and.returnValue(true),
    openDefaultRouteFunction: jasmine.createSpy('openDefaultRouteFunction'),
    openEmployeeLookup: jasmine.createSpy('openEmployeeLookup'),
    openSmartReport: jasmine.createSpy('openSmartReport'),
  };

  const helpServiceMock = {
    loadHelpDocument: jasmine.createSpy('loadHelpDocument'),
  };

  const openitemsServiceMock = {};

  const commentSidebarStatusSubject = new BehaviorSubject<boolean>(false);
  const commentDetailsSubject = new Subject<any>();
  const documentSidebarStatusSubject = new BehaviorSubject<boolean>(false);
  const documentDetailsSubject = new Subject<any>();
  const doclistCommentsSubject = new BehaviorSubject<boolean>(null);
  const messageBoardSidebarStatusSubject = new BehaviorSubject<boolean>(false);
  const messageBoardDetailsSubject = new Subject<any>();
  const messageBoardCloseRequestSubject = new Subject<void>();
  const interQualSidebarStatusSubject = new BehaviorSubject<boolean>(false);
  const interQualDetailsSubject = new Subject<any>();

  const reassignedReviewsSidebarStatusSubject = new BehaviorSubject<boolean>(false);
  const assignmentRulesSidebarStatusSubject = new BehaviorSubject<boolean>(false);
  const assignmentRuleFlushSubject = new Subject<void>();
  const sysRuleFunctionsSidebarStatusSubject = new BehaviorSubject<boolean>(false);
  const rescheduleDetailsSidebarStatusSubject = new BehaviorSubject<boolean>(false);
  const rescheduleReviewSidebarStatusSubject = new BehaviorSubject<boolean>(false);
  const workAssignmentSidebarStatusSubject = new BehaviorSubject<boolean>(false);
  const commentTemplateSidebarStatusSubject = new BehaviorSubject<boolean>(false);
  const commentTemplateDetailsSubject = new Subject<any>();
  const commentTemplateSaveSubject = new Subject<any>();
  const commentTemplateCodeAssignedSubject = new Subject<string>();
  const facilityAssignmentSidebarStatusSubject = new BehaviorSubject<boolean>(false);
  const facilityAssignmentValidateSubject = new Subject<void>();

  const sidebarCommentsServiceMock = {
    getCommentSidebarStatus: jasmine.createSpy('getCommentSidebarStatus').and.returnValue(commentSidebarStatusSubject.asObservable()),
    setCommentSidebarStatus: jasmine.createSpy('setCommentSidebarStatus'),
    getCommentDetails: jasmine.createSpy('getCommentDetails').and.returnValue(commentDetailsSubject.asObservable()),
    setCommentDetails: jasmine.createSpy('setCommentDetails'),
    getDocumentSidebarStatus: jasmine.createSpy('getDocumentSidebarStatus').and.returnValue(documentSidebarStatusSubject.asObservable()),
    setDocumentSidebarStatus: jasmine.createSpy('setDocumentSidebarStatus'),
    getDocumentDetails: jasmine.createSpy('getDocumentDetails').and.returnValue(documentDetailsSubject.asObservable()),
    getInterQualSidebarStatus: jasmine.createSpy('getInterQualSidebarStatus').and.returnValue(interQualSidebarStatusSubject.asObservable()),
    getInterQualDetails: jasmine.createSpy('getInterQualDetails').and.returnValue(interQualDetailsSubject.asObservable()),
    setInterQualDetails: jasmine.createSpy('setInterQualDetails'),
    getReassignedReviewsSidebarStatus: jasmine.createSpy('getReassignedReviewsSidebarStatus').and.returnValue(reassignedReviewsSidebarStatusSubject.asObservable()),
    setReassignedReviewsSidebarStatus: jasmine.createSpy('setReassignedReviewsSidebarStatus'),
    getReassignedReviewsDetails: jasmine.createSpy('getReassignedReviewsDetails').and.returnValue(EMPTY),
    getAssignmentRulesSidebarStatus: jasmine.createSpy('getAssignmentRulesSidebarStatus').and.returnValue(assignmentRulesSidebarStatusSubject.asObservable()),
    setAssignmentRulesSidebarStatus: jasmine.createSpy('setAssignmentRulesSidebarStatus'),
    getAssignmentRulesDetails: jasmine.createSpy('getAssignmentRulesDetails').and.returnValue(EMPTY),
    assignmentRuleFlush$: assignmentRuleFlushSubject.asObservable(),
    requestAssignmentRuleAdd: jasmine.createSpy('requestAssignmentRuleAdd'),
    requestAssignmentRuleDelete: jasmine.createSpy('requestAssignmentRuleDelete'),
    requestAssignmentRuleUpdate: jasmine.createSpy('requestAssignmentRuleUpdate'),
    getSysRuleFunctionsSidebarStatus: jasmine.createSpy('getSysRuleFunctionsSidebarStatus').and.returnValue(sysRuleFunctionsSidebarStatusSubject.asObservable()),
    setSysRuleFunctionsSidebarStatus: jasmine.createSpy('setSysRuleFunctionsSidebarStatus'),
    getSysRuleFunctionsDetails: jasmine.createSpy('getSysRuleFunctionsDetails').and.returnValue(EMPTY),
    setSysRuleFunctionsDetails: jasmine.createSpy('setSysRuleFunctionsDetails'),
    getRescheduleDetailsSidebarStatus: jasmine.createSpy('getRescheduleDetailsSidebarStatus').and.returnValue(rescheduleDetailsSidebarStatusSubject.asObservable()),
    setRescheduleDetailsSidebarStatus: jasmine.createSpy('setRescheduleDetailsSidebarStatus'),
    getRescheduleDetails: jasmine.createSpy('getRescheduleDetails').and.returnValue(EMPTY),
    requestRescheduleDetailUpdate: jasmine.createSpy('requestRescheduleDetailUpdate'),
    getRescheduleReviewSidebarStatus: jasmine.createSpy('getRescheduleReviewSidebarStatus').and.returnValue(rescheduleReviewSidebarStatusSubject.asObservable()),
    setRescheduleReviewSidebarStatus: jasmine.createSpy('setRescheduleReviewSidebarStatus'),
    getRescheduleReviewDetails: jasmine.createSpy('getRescheduleReviewDetails').and.returnValue(EMPTY),
    updateRescheduleReviewDraft: jasmine.createSpy('updateRescheduleReviewDraft'),
    requestReassignmentProcessingReassign: jasmine.createSpy('requestReassignmentProcessingReassign'),
    requestAssignmentRuleAddFromLookup: jasmine.createSpy('requestAssignmentRuleAddFromLookup'),
    requestAssignmentRuleDeleteSilent: jasmine.createSpy('requestAssignmentRuleDeleteSilent'),
    getWorkAssignmentSidebarStatus: jasmine.createSpy('getWorkAssignmentSidebarStatus').and.returnValue(workAssignmentSidebarStatusSubject.asObservable()),
    setWorkAssignmentSidebarStatus: jasmine.createSpy('setWorkAssignmentSidebarStatus'),
    getWorkAssignmentDetails: jasmine.createSpy('getWorkAssignmentDetails').and.returnValue(EMPTY),
    requestWorkAssignmentNavigate: jasmine.createSpy('requestWorkAssignmentNavigate'),
    requestWorkAssignmentNodesChange: jasmine.createSpy('requestWorkAssignmentNodesChange'),
    requestWorkAssignmentFacilityChange: jasmine.createSpy('requestWorkAssignmentFacilityChange'),
    requestRescheduleReviewSave: jasmine.createSpy('requestRescheduleReviewSave'),
    getCommentTemplateSidebarStatus: jasmine.createSpy('getCommentTemplateSidebarStatus').and.returnValue(commentTemplateSidebarStatusSubject.asObservable()),
    setCommentTemplateSidebarStatus: jasmine.createSpy('setCommentTemplateSidebarStatus'),
    getCommentTemplateDetails: jasmine.createSpy('getCommentTemplateDetails').and.returnValue(commentTemplateDetailsSubject.asObservable()),
    setCommentTemplateDetails: jasmine.createSpy('setCommentTemplateDetails'),
    commentTemplateSave$: commentTemplateSaveSubject.asObservable(),
    requestCommentTemplateSave: jasmine.createSpy('requestCommentTemplateSave'),
    commentTemplateCodeAssigned$: commentTemplateCodeAssignedSubject.asObservable(),
    requestCommentTemplateCode: jasmine.createSpy('requestCommentTemplateCode'),
    getFacilityAssignmentSidebarStatus: jasmine.createSpy('getFacilityAssignmentSidebarStatus').and.returnValue(facilityAssignmentSidebarStatusSubject.asObservable()),
    setFacilityAssignmentSidebarStatus: jasmine.createSpy('setFacilityAssignmentSidebarStatus'),
    getFacilityAssignmentDetails: jasmine.createSpy('getFacilityAssignmentDetails').and.returnValue(EMPTY),
    requestFacilityAssignmentUpdate: jasmine.createSpy('requestFacilityAssignmentUpdate'),
    setFacilityAssignmentDraft: jasmine.createSpy('setFacilityAssignmentDraft'),
    facilityAssignmentValidate$: facilityAssignmentValidateSubject.asObservable(),
    doclistComments: doclistCommentsSubject,
    getMessageBoardSidebarStatus: jasmine
      .createSpy('getMessageBoardSidebarStatus')
      .and.returnValue(messageBoardSidebarStatusSubject.asObservable()),
    setMessageBoardSidebarStatus: jasmine.createSpy('setMessageBoardSidebarStatus'),
    getMessageBoardDetails: jasmine
      .createSpy('getMessageBoardDetails')
      .and.returnValue(messageBoardDetailsSubject.asObservable()),
    messageBoardCloseRequest$: messageBoardCloseRequestSubject.asObservable(),
    notifyMessageBoardSaved: jasmine.createSpy('notifyMessageBoardSaved'),
    notifyMessageBoardCloseDeclined: jasmine.createSpy('notifyMessageBoardCloseDeclined'),
    adjustCommentSectionHeight: jasmine.createSpy('adjustCommentSectionHeight').and.returnValue({
      hostElem: null, elemHeight: 100, elemWidth: 200,
    }),
  };

  const customValidatorsMock = {
    noInvalidCacheCharacters: jasmine.createSpy('noInvalidCacheCharacters').and.returnValue(() => null),
    noPastDateValidator: jasmine.createSpy('noPastDateValidator').and.returnValue(() => null),
    dateSyntaxValidator: jasmine.createSpy('dateSyntaxValidator').and.returnValue(() => null),
  };

  let rendererSpies: {
    listen: jasmine.Spy;
    setStyle: jasmine.Spy;
    addClass: jasmine.Spy;
    removeClass: jasmine.Spy;
  };

  const uiControlServiceMock = {
    setTemplateParams: jasmine.createSpy('setTemplateParams'),
  };

  const dictionaryServiceMock = {
    updateFavoriteList: jasmine.createSpy('updateFavoriteList').and.callFake((items) => items),
  };

  const holdLatestHomePageSubject = new BehaviorSubject<any>(null);
  const holdLatestRSSFeedsSubject = new BehaviorSubject<string>('<div>Loading...</div>');

  const homeServiceMock = {
    holdLatestHomePage: holdLatestHomePageSubject,
    holdLatestRSSFeeds: holdLatestRSSFeedsSubject,
    activeIcon: '',
    sidebarRSSFeedOn: false,
    getWorkListLabel: jasmine.createSpy('getWorkListLabel').and.returnValue(''),
    worklistButtonShown: jasmine.createSpy('worklistButtonShown').and.returnValue(false),
  };

  const hcmServiceMock = {
    hCMAssignMethByRulesGetRuleInfo: jasmine.createSpy('hCMAssignMethByRulesGetRuleInfo').and.returnValue(EMPTY),
    hCMReschReviewSet: jasmine.createSpy('hCMReschReviewSet').and.returnValue(of({})),
    reportListGet: jasmine.createSpy('reportListGet').and.returnValue(of({ Reports: [] })),
    hCMAssignWorkByRulesValidate: jasmine.createSpy('hCMAssignWorkByRulesValidate').and.returnValue(of('')),
    hCMStaffAssignValid: jasmine.createSpy('hCMStaffAssignValid').and.returnValue(of('')),
  };

  const coreServiceMock = {
    getSiteParameter: jasmine.createSpy('getSiteParameter').and.returnValue(of('')),
  };

  const toastrServiceMock = {
    success: jasmine.createSpy('success'),
    error: jasmine.createSpy('error'),
    warning: jasmine.createSpy('warning'),
    info: jasmine.createSpy('info'),
  };

  const toastNotificationServiceMock = {
    successToast: jasmine.createSpy('successToast'),
    ErrorToast: jasmine.createSpy('ErrorToast'),
    warningToast: jasmine.createSpy('warningToast'),
    infoToast: jasmine.createSpy('infoToast'),
    genericToast: jasmine.createSpy('genericToast'),
  };

  const dashboardSidebarStatusSubject = new BehaviorSubject<boolean>(false);
  const resetSidebarListSubject = new Subject<boolean>();

  const dashboardServiceMock = {
    getDashboardSidebarStatus: jasmine.createSpy('getDashboardSidebarStatus').and.returnValue(dashboardSidebarStatusSubject.asObservable()),
    setDashboardSidebarStatus: jasmine.createSpy('setDashboardSidebarStatus'),
    updateDashboardList: jasmine.createSpy('updateDashboardList'),
    selectedDashboardOID: 5,
    resetSidebarList$: resetSidebarListSubject.asObservable(),
    dashboardList: [],
    selectDashboard: jasmine.createSpy('selectDashboard'),
  };

  let mockDocBody: { querySelector: jasmine.Spy; classList: { add: jasmine.Spy; remove: jasmine.Spy } };

  const mockElementRef = {
    nativeElement: document.createElement('div'),
  };

  beforeEach(async () => {
    // Reset spies
    Object.values(authServiceMock).forEach(spy => (spy as jasmine.Spy).calls?.reset());
    Object.values(reminderNoteServiceMock).forEach(spy => {
      if ((spy as any)?.calls) (spy as jasmine.Spy).calls.reset();
    });
    Object.values(favoriteServiceMock).forEach(spy => (spy as jasmine.Spy).calls?.reset());
    Object.values(modalServiceMock).forEach(spy => {
      if ((spy as any)?.calls) (spy as jasmine.Spy).calls.reset();
    });
    // A test that overrides show()'s return value (e.g. to stub modal `content`) must not leak that
    // stub into the next test, which may rely on the plain { hide } default.
    modalServiceMock.show.and.returnValue({ hide: jasmine.createSpy('hide') } as any);
    Object.values(routerMock).forEach(spy => (spy as jasmine.Spy).calls?.reset());
    Object.values(menuServiceMock).forEach(spy => (spy as jasmine.Spy).calls?.reset());
    Object.values(toastNotificationServiceMock).forEach(spy => (spy as jasmine.Spy).calls?.reset());
    // rendererSpies will be set up after fixture creation

    authServiceMock.getUser.and.returnValue(mockMidasUser);
    authServiceMock.isAppModeCM.and.returnValue(true);
    menuServiceMock.checkFooterTabsItem.and.returnValue(true);
    commonPropertiesMock.getShowFavorites.and.returnValue(true);
    commonPropertiesMock.getShowReminderNotes.and.returnValue(true);

    await TestBed.configureTestingModule({
      declarations: [SidebarComponent],
      imports: [FormsModule, ReactiveFormsModule],
      providers: [
        { provide: AuthenticationService, useValue: authServiceMock },
        { provide: FavoritesService, useValue: favoriteServiceMock },
        { provide: BsModalService, useValue: modalServiceMock },
        { provide: Router, useValue: routerMock },
        { provide: RemindernoteService, useValue: reminderNoteServiceMock },
        { provide: MenuService, useValue: menuServiceMock },
        { provide: CommonPropertiesService, useValue: commonPropertiesMock },
        { provide: HelpService, useValue: helpServiceMock },
        { provide: OpenitemsService, useValue: openitemsServiceMock },
        { provide: SidebarCommentsService, useValue: sidebarCommentsServiceMock },
        { provide: CMValidators, useValue: customValidatorsMock },
        { provide: ElementRef, useValue: mockElementRef },
        { provide: UIControlComponentService, useValue: uiControlServiceMock },
        { provide: DictionaryService, useValue: dictionaryServiceMock },
        { provide: HomeService, useValue: homeServiceMock },
        { provide: DashboardService, useValue: dashboardServiceMock },
        { provide: HCMService, useValue: hcmServiceMock },
        { provide: ReporTrackService, useValue: { getUserProccessingReports: jasmine.createSpy('getUserProccessingReports').and.returnValue(of({ Reports: [] })) } },
        { provide: ToastrService, useValue: toastrServiceMock },
        { provide: ToastNotificationService, useValue: toastNotificationServiceMock },
        { provide: CoreService, useValue: coreServiceMock },
        FormBuilder,
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(SidebarComponent);
    component = fixture.componentInstance;

    // Spy on the component's actual renderer (Angular creates its own, not from providers)
    const renderer = component['renderer'];
    rendererSpies = {
      listen: spyOn(renderer, 'listen').and.returnValue(() => {}),
      setStyle: spyOn(renderer, 'setStyle'),
      addClass: spyOn(renderer, 'addClass'),
      removeClass: spyOn(renderer, 'removeClass'),
    };

    // Replace the component's injected document with a mock to avoid affecting real DOM
    mockDocBody = {
      querySelector: jasmine.createSpy('querySelector').and.returnValue(null),
      classList: { add: jasmine.createSpy('add'), remove: jasmine.createSpy('remove') },
    };
    component['document'] = { body: mockDocBody } as any;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // ════════════════════════════════════════════
  // INITIAL STATE
  // ════════════════════════════════════════════
  describe('INITIAL STATE', () => {
    it('should have default property values', () => {
      expect(component.showComments).toBeTrue();
      expect(component.showDashboards).toBeTrue();
      expect(component.showDocument).toBeTrue();
      expect(component.sidebarState).toBeFalse();
      expect(component.takeChange).toBeTrue();
      expect(component.spellCheckerInit).toBeFalse();
      expect(component['isFavoritesCollapsed']).toBeFalse();
      expect(component['isNotesCollapsed']).toBeFalse();
    });

    it('should have dashboardSortByList with 4 options', () => {
      expect(component.dashboardSortByList.length).toBe(4);
      expect(component.dashboardSortByList[0].key).toBe('nameAZ');
      expect(component.dashboardSortByList[3].key).toBe('oidAZ');
    });

    it('should have @Output sidebarTogglerClicked', () => {
      expect(component.sidebarTogglerClicked).toBeDefined();
    });
  });

  // ════════════════════════════════════════════
  // ngOnInit
  // ════════════════════════════════════════════
  describe('ngOnInit', () => {
    it('should set midasUser and call getAllReminderNotes when user exists and isAppModeCM', () => {
      component.ngOnInit();
      expect(authServiceMock.getUser).toHaveBeenCalled();
      expect(authServiceMock.isAppModeCM).toHaveBeenCalled();
      expect(reminderNoteServiceMock.getAllReminderNotes).toHaveBeenCalled();
    });

    it('should NOT call getAllReminderNotes when midasUser is null', () => {
      authServiceMock.getUser.and.returnValue(null);
      reminderNoteServiceMock.getAllReminderNotes.calls.reset();
      component.ngOnInit();
      expect(reminderNoteServiceMock.getAllReminderNotes).not.toHaveBeenCalled();
    });

    it('should NOT call getAllReminderNotes when isAppModeCM is false', () => {
      authServiceMock.isAppModeCM.and.returnValue(false);
      reminderNoteServiceMock.getAllReminderNotes.calls.reset();
      component.ngOnInit();
      expect(reminderNoteServiceMock.getAllReminderNotes).not.toHaveBeenCalled();
    });

    it('should set editReminderNotes to false', () => {
      component.ngOnInit();
      expect(component['editReminderNotes']).toBeFalse();
    });

    it('should create CareManagementFunctions instance', () => {
      component.ngOnInit();
      expect(component.cmFunctions).toBeInstanceOf(CareManagementFunctions);
    });

    it('should register resize listener', () => {
      component.ngOnInit();
      expect(rendererSpies.listen).toHaveBeenCalledWith(window, 'resize', jasmine.any(Function));
    });

    it('should recompute and apply the comment section size on window resize', () => {
      component.ngOnInit();
      const details = { hostElem: document.createElement('div'), elemHeight: 120, elemWidth: 240 };
      sidebarCommentsServiceMock.adjustCommentSectionHeight.and.returnValue(details);
      spyOn(component, 'adjustCommentHeight').and.callThrough();
      const onResize = rendererSpies.listen.calls.mostRecent().args[2] as () => void;

      onResize();

      expect(sidebarCommentsServiceMock.adjustCommentSectionHeight).toHaveBeenCalled();
      expect(component.elemDetails).toBe(details);
      expect(component.adjustCommentHeight).toHaveBeenCalled();
      expect(rendererSpies.setStyle).toHaveBeenCalledWith(details.hostElem, 'top', '120px');
      sidebarCommentsServiceMock.adjustCommentSectionHeight.and.returnValue({ hostElem: null, elemHeight: 100, elemWidth: 200 });
    });

    it('should subscribe to holdLatestHomePage', () => {
      component.ngOnInit();
      holdLatestHomePageSubject.next({ MessageBoardMessages: { Messages: [] } } as any);
      expect(component.homePageUpdate).toEqual({ MessageBoardMessages: { Messages: [] } } as any);
    });

    it('should subscribe to holdLatestRSSFeeds', () => {
      component.ngOnInit();
      holdLatestRSSFeedsSubject.next('<div>Test Feed</div>');
      let value: string;
      component.accessRSSList.subscribe(v => value = v);
      expect(value).toBe('<div>Test Feed</div>');
    });

    it('should subscribe to doclistComments', () => {
      component.ngOnInit();
      doclistCommentsSubject.next(true);
      expect(component.docCommentValid).toBeTrue();
    });

    it('should subscribe to resetSidebarList$ and reset selectedKey on true', fakeAsync(() => {
      component.ngOnInit();
      component.listRefDashboards = { nativeElement: { selectedKey: null } } as any;
      resetSidebarListSubject.next(true);
      tick(200);
      expect(component.listRefDashboards.nativeElement.selectedKey).toBe(5);
    }));

    // AB#1780622: Favorites renders on shell init, which can run before the site auth mode's own HTTP
    // round trip resolves — re-running getUserFavorites() once siteAuthTypeResolved fires is what
    // lets a Security Parameters favorite present at that first, too-early pass still get dropped.
    it('re-runs getUserFavorites() when siteAuthTypeResolved emits', () => {
      component.ngOnInit();
      spyOn(component, 'getUserFavorites');

      authServiceMock.siteAuthTypeResolved.emit();

      expect(component.getUserFavorites).toHaveBeenCalled();
    });
  });

  // ════════════════════════════════════════════
  // adjustCommentHeight
  // ════════════════════════════════════════════
  describe('commentIsMissing (CF-001)', () => {
    it('should be false unless the host opts in with isMandatory', () => {
      component.commentsDetails = undefined;
      expect(component.commentIsMissing).toBeFalse();
      component.commentsDetails = { id: 'sidebarComment' };
      component.commentsForm.setValue('');
      expect(component.commentIsMissing).toBeFalse();
    });

    it('should be false in inquiry mode or with disabled fields', () => {
      component.commentsForm.setValue('');
      component.commentsDetails = { id: 'sidebarComment', isMandatory: true, isInquiryMode: true };
      expect(component.commentIsMissing).toBeFalse();
      component.commentsDetails = { id: 'sidebarComment', isMandatory: true, disableFields: true };
      expect(component.commentIsMissing).toBeFalse();
    });

    it('should be true for a mandatory comment that is empty, blank or null', () => {
      component.commentsDetails = { id: 'sidebarComment', isMandatory: true };
      component.commentsForm.setValue('');
      expect(component.commentIsMissing).toBeTrue();
      component.commentsForm.setValue('   ');
      expect(component.commentIsMissing).toBeTrue();
      component.commentsForm.setValue(null);
      expect(component.commentIsMissing).toBeTrue();
    });

    it('should be false once a mandatory comment has text', () => {
      component.commentsDetails = { id: 'sidebarComment', isMandatory: true };
      component.commentsForm.setValue('note');
      expect(component.commentIsMissing).toBeFalse();
    });
  });

  describe('adjustCommentHeight', () => {
    it('should set styles when hostElem is truthy', () => {
      const mockElem = document.createElement('div');
      component.elemDetails = { hostElem: mockElem, elemHeight: 150, elemWidth: 300 };
      component.adjustCommentHeight();
      expect(rendererSpies.setStyle).toHaveBeenCalledWith(mockElem, 'top', '150px');
      expect(rendererSpies.setStyle).toHaveBeenCalledWith(mockElem, 'width', '300px');
      expect(rendererSpies.setStyle).toHaveBeenCalledWith(mockElem, 'opacity', 1);
    });

    it('should NOT set styles when hostElem is falsy', () => {
      rendererSpies.setStyle.calls.reset();
      component.elemDetails = { hostElem: null, elemHeight: 100, elemWidth: 200 };
      component.adjustCommentHeight();
      expect(rendererSpies.setStyle).not.toHaveBeenCalled();
    });
  });

  // ════════════════════════════════════════════
  // ngAfterContentInit
  // ════════════════════════════════════════════
  describe('ngAfterContentInit', () => {
    it('should call getUserFavorites', () => {
      spyOn(component, 'getUserFavorites');
      component.ngAfterContentInit();
      expect(component.getUserFavorites).toHaveBeenCalled();
    });
  });

  // ════════════════════════════════════════════
  // ngOnDestroy
  // ════════════════════════════════════════════
  describe('ngOnDestroy', () => {
    it('should hide bsModalRef if it exists', () => {
      const mockRef = { hide: jasmine.createSpy('hide') } as any;
      component.bsModalRef = mockRef;
      component.ngOnDestroy();
      expect(mockRef.hide).toHaveBeenCalled();
    });

    it('should NOT throw when bsModalRef is falsy', () => {
      component.bsModalRef = null;
      expect(() => component.ngOnDestroy()).not.toThrow();
    });

    it('should unsubscribe finishedSubscriber if it exists', () => {
      const mockSub = { unsubscribe: jasmine.createSpy('unsubscribe') } as any;
      component['finishedSubscriber'] = mockSub;
      component.ngOnDestroy();
      expect(mockSub.unsubscribe).toHaveBeenCalled();
    });

    it('should NOT throw when finishedSubscriber is falsy', () => {
      component['finishedSubscriber'] = null;
      expect(() => component.ngOnDestroy()).not.toThrow();
    });

    it('should call subSink.unsubscribe', () => {
      spyOn(component['subSink'], 'unsubscribe');
      component.ngOnDestroy();
      expect(component['subSink'].unsubscribe).toHaveBeenCalled();
    });
  });

  // ════════════════════════════════════════════
  // functionItemHasSubFields
  // ════════════════════════════════════════════
  describe('functionItemHasSubFields', () => {
    it('should return false for SR (Standard Reports is a regular clickable favourite)', () => {
      expect(component.functionItemHasSubFields({ FunctionCode: 'SR' })).toBeFalse();
    });

    it('should return true when Focus.Name contains ~ (multi-line focus item)', () => {
      expect(component.functionItemHasSubFields({ FunctionCode: 'FPRE', Focus: { Name: 'Focus~SubField', OID: 1 } })).toBeTrue();
    });

    it('should return false when Focus.Name has no ~ separator', () => {
      expect(component.functionItemHasSubFields({ FunctionCode: 'FPRE', Focus: { Name: 'FocusOnly', OID: 1 } })).toBeFalse();
    });

    it('should return false when there is no Focus', () => {
      expect(component.functionItemHasSubFields({ FunctionCode: 'REG' })).toBeFalse();
      expect(component.functionItemHasSubFields({ FunctionCode: 'FPRE' })).toBeFalse();
    });
  });

  // ════════════════════════════════════════════
  // getItemText
  // ════════════════════════════════════════════
  describe('getItemText', () => {
    it('should return first part before ~ when ButtonText has tilde', () => {
      expect(component.getItemText({ ButtonText: 'Abc~Def' })).toBe('Abc');
    });

    it('should return full text when no tilde', () => {
      expect(component.getItemText({ ButtonText: 'AbcDef' })).toBe('AbcDef');
    });

    it('should return empty string when ButtonText is empty', () => {
      expect(component.getItemText({ ButtonText: '' })).toBe('');
    });

    it('should return empty string when functionItem is null', () => {
      expect(component.getItemText(null)).toBe('');
    });

    it('should return empty string when functionItem is undefined', () => {
      expect(component.getItemText(undefined)).toBe('');
    });

    it('should return empty string when ButtonText is undefined', () => {
      expect(component.getItemText({ FunctionCode: 'REG' })).toBe('');
    });
  });

  // ════════════════════════════════════════════
  // getFunctionItemSubFields
  // ════════════════════════════════════════════
  describe('getFunctionItemSubFields', () => {
    it('should return subfields when Focus.Name has multiple tilde-separated values', () => {
      const item = { Focus: { OID: 1, Name: 'Header~Sub1~Sub2' } };
      expect(component.getFunctionItemSubFields(item)).toEqual(['Sub1', 'Sub2']);
    });

    it('should return null when Focus.Name has only one value (no subfields after shift)', () => {
      const item = { Focus: { OID: 1, Name: 'HeaderOnly' } };
      expect(component.getFunctionItemSubFields(item)).toBeNull();
    });

    it('should return null when Focus is undefined', () => {
      const item = {} as FunctionListItem;
      expect(component.getFunctionItemSubFields(item)).toBeNull();
    });

    it('should return null when Focus.Name is falsy', () => {
      const item = { Focus: { OID: 1, Name: '' } };
      expect(component.getFunctionItemSubFields(item)).toBeNull();
    });
  });

  // ════════════════════════════════════════════
  // toggleReminderNotesMode
  // ════════════════════════════════════════════
  describe('toggleReminderNotesMode', () => {
    it('should toggle editReminderNotes from false to true', () => {
      component['editReminderNotes'] = false;
      component.toggleReminderNotesMode();
      expect(component['editReminderNotes']).toBeTrue();
    });

    it('should toggle editReminderNotes from true to false', () => {
      component['editReminderNotes'] = true;
      component.toggleReminderNotesMode();
      expect(component['editReminderNotes']).toBeFalse();
    });
  });

  // ════════════════════════════════════════════
  // areThereReminderNotes
  // ════════════════════════════════════════════
  describe('areThereReminderNotes', () => {
    it('should delegate to reminderNoteService', () => {
      const result = component.areThereReminderNotes();
      expect(reminderNoteServiceMock.areThereReminderNotes).toHaveBeenCalled();
      expect(result).toBe(2);
    });
  });

  // ════════════════════════════════════════════
  // getReminderNotes
  // ════════════════════════════════════════════
  describe('getReminderNotes', () => {
    it('should return reminderNotes from service', () => {
      const result = component.getReminderNotes();
      expect(result).toBe(reminderNoteServiceMock.reminderNotes as any);
    });
  });

  // ════════════════════════════════════════════
  // deleteNoteDisabled
  // ════════════════════════════════════════════
  describe('deleteNoteDisabled', () => {
    it('should delegate to reminderNoteService', () => {
      const result = component.deleteNoteDisabled();
      expect(reminderNoteServiceMock.deleteNoteDisabled).toHaveBeenCalled();
      expect(result).toBeFalse();
    });
  });

  // ════════════════════════════════════════════
  // reminderClick
  // ════════════════════════════════════════════
  describe('reminderClick', () => {
    it('should delegate to reminderNoteService.reminderClick', () => {
      const event = new MouseEvent('click');
      component.reminderClick(1, event);
      expect(reminderNoteServiceMock.reminderClick).toHaveBeenCalledWith(1, event);
    });
  });

  // ════════════════════════════════════════════
  // openModal
  // ════════════════════════════════════════════
  describe('openModal', () => {
    it('should show FavoritelookupComponent modal and subscribe to onHidden', () => {
      spyOn(component, 'getUserFavorites');
      component.openModal();
      expect(modalServiceMock.show).toHaveBeenCalled();
      expect(component.bsModalRef).toBeDefined();
      // onHidden emits synchronously via of(null), so getUserFavorites should be called
      expect(component.getUserFavorites).toHaveBeenCalled();
    });
  });

  // ════════════════════════════════════════════
  // FavoritesEnabled / RemindersEnabled
  // ════════════════════════════════════════════
  describe('FavoritesEnabled', () => {
    it('should return true when commonProperties.getShowFavorites returns true', () => {
      commonPropertiesMock.getShowFavorites.and.returnValue(true);
      expect(component.FavoritesEnabled()).toBeTrue();
    });

    it('should return false when commonProperties.getShowFavorites returns false', () => {
      commonPropertiesMock.getShowFavorites.and.returnValue(false);
      expect(component.FavoritesEnabled()).toBeFalse();
    });
  });

  describe('RemindersEnabled', () => {
    it('should return true when commonProperties.getShowReminderNotes returns true', () => {
      commonPropertiesMock.getShowReminderNotes.and.returnValue(true);
      expect(component.RemindersEnabled()).toBeTrue();
    });

    it('should return false when commonProperties.getShowReminderNotes returns false', () => {
      commonPropertiesMock.getShowReminderNotes.and.returnValue(false);
      expect(component.RemindersEnabled()).toBeFalse();
    });
  });

  // ════════════════════════════════════════════
  // checkFavoritesEnabled / checkRemindersEnabled
  // ════════════════════════════════════════════
  describe('checkFavoritesEnabled', () => {
    it('should delegate to FavoritesEnabled', () => {
      spyOn(component, 'FavoritesEnabled').and.returnValue(true);
      expect(component.checkFavoritesEnabled()).toBeTrue();
    });
  });

  describe('checkRemindersEnabled', () => {
    it('should delegate to RemindersEnabled', () => {
      spyOn(component, 'RemindersEnabled').and.returnValue(false);
      expect(component.checkRemindersEnabled()).toBeFalse();
    });
  });

  // ════════════════════════════════════════════
  // getUserFavorites
  // ════════════════════════════════════════════
  describe('getUserFavorites', () => {
    beforeEach(() => {
      component.cmFunctions = new CareManagementFunctions();
    });

    it('should populate favoriteList when midasUser has Favorites.Items', () => {
      component['midasUser'] = mockMidasUser as any;
      component.getUserFavorites();
      expect(dictionaryServiceMock.updateFavoriteList).toHaveBeenCalled();
      expect(component['favoriteList'].length).toBeGreaterThan(0);
    });

    it('should set favoriteList to empty when midasUser is null', () => {
      component['midasUser'] = null;
      component.getUserFavorites();
      expect(component['favoriteList']).toEqual([]);
    });

    it('should set favoriteList to empty when Favorites is null', () => {
      component['midasUser'] = { Favorites: null } as any;
      component.getUserFavorites();
      expect(component['favoriteList']).toEqual([]);
    });

    it('should set favoriteList to empty when cmFunctions is null', () => {
      component.cmFunctions = null;
      component['midasUser'] = mockMidasUser as any;
      component.getUserFavorites();
      expect(component['favoriteList']).toEqual([]);
    });

    it('should skip items where getUserFavoriteObject returns null', () => {
      component['midasUser'] = mockMidasUser as any;
      spyOn(component, 'getUserFavoriteObject').and.returnValue(null);
      component.getUserFavorites();
      expect(component['favoriteList']).toEqual([]);
    });
  });

  // ════════════════════════════════════════════
  // getUserFavoriteObject
  // ════════════════════════════════════════════
  describe('getUserFavoriteObject', () => {
    beforeEach(() => {
      component.cmFunctions = new CareManagementFunctions();
      component['favoriteList'] = [];
    });

    it('should return a merged object for a valid item', () => {
      const item: FunctionListItem = { ButtonText: 'Test Item', FunctionCode: MidasFunctions.REG };
      const result = component.getUserFavoriteObject(item);
      expect(result).toBeDefined();
      expect(result.FunctionCode).toBe(MidasFunctions.REG);
    });

    it('should set Focus on obj when midasItem has Focus', () => {
      const item: FunctionListItem = { ButtonText: 'Focus Item', FunctionCode: MidasFunctions.REG, Focus: { OID: 5, Name: 'MyFocus' } };
      const result = component.getUserFavoriteObject(item);
      expect(result.Focus).toEqual({ OID: 5, Name: 'MyFocus' });
    });

    it('should return null when item with same ButtonText already exists in favoriteList', () => {
      const existingItem = { ButtonText: 'Duplicate', FunctionCode: MidasFunctions.REG } as UICMFunction;
      component['favoriteList'] = [existingItem];
      favoriteServiceMock.getFavoriteText.and.returnValue('Duplicate');
      const item: FunctionListItem = { ButtonText: 'Duplicate', FunctionCode: MidasFunctions.REG };
      const result = component.getUserFavoriteObject(item);
      expect(result).toBeNull();
    });
  });

  // ════════════════════════════════════════════
  // deleteReminderNote
  // ════════════════════════════════════════════
  describe('deleteReminderNote', () => {
    it('should delegate to reminderNoteService.deleteReminderNote', () => {
      component.deleteReminderNote(5);
      expect(reminderNoteServiceMock.deleteReminderNote).toHaveBeenCalledWith(5);
    });
  });

  // ════════════════════════════════════════════
  // deleteReminder
  // ════════════════════════════════════════════
  describe('deleteReminder', () => {
    it('should delegate to reminderNoteService.deleteReminder', () => {
      component.deleteReminder();
      expect(reminderNoteServiceMock.deleteReminder).toHaveBeenCalled();
    });
  });

  // ════════════════════════════════════════════
  // AddEditReminderNote
  // ════════════════════════════════════════════
  describe('AddEditReminderNote', () => {
    it('should navigate to new route when NoteIndex < 0', () => {
      component['windowWidth'] = 1200;
      component.AddEditReminderNote(-1);
      expect(routerMock.navigate).toHaveBeenCalledWith(['/remindernote/new/-1']);
    });

    it('should navigate to edit route when NoteIndex >= 0', () => {
      component['windowWidth'] = 1200;
      component.AddEditReminderNote(3);
      expect(routerMock.navigate).toHaveBeenCalledWith(['/remindernote/edit/3']);
    });

    it('should emit sidebarTogglerClicked(false) when windowWidth < MAX_WINDOW_WIDTH_IPAD', () => {
      component['windowWidth'] = 800;
      spyOn(component.sidebarTogglerClicked, 'emit');
      component.AddEditReminderNote(-1);
      expect(component.sidebarTogglerClicked.emit).toHaveBeenCalledWith(false);
    });

    it('should NOT emit sidebarTogglerClicked when windowWidth >= MAX_WINDOW_WIDTH_IPAD', () => {
      component['windowWidth'] = 1200;
      spyOn(component.sidebarTogglerClicked, 'emit');
      component.AddEditReminderNote(-1);
      expect(component.sidebarTogglerClicked.emit).not.toHaveBeenCalled();
    });
  });

  // ════════════════════════════════════════════
  // getNumberOfSections
  // ════════════════════════════════════════════
  describe('getNumberOfSections', () => {
    it('should return 2 when both Favorites and Reminders are enabled', () => {
      commonPropertiesMock.getShowFavorites.and.returnValue(true);
      commonPropertiesMock.getShowReminderNotes.and.returnValue(true);
      expect(component.getNumberOfSections()).toBe(2);
    });

    it('should return 1 when only Favorites is enabled', () => {
      commonPropertiesMock.getShowFavorites.and.returnValue(true);
      commonPropertiesMock.getShowReminderNotes.and.returnValue(false);
      expect(component.getNumberOfSections()).toBe(1);
    });

    it('should return 1 when only Reminders is enabled', () => {
      commonPropertiesMock.getShowFavorites.and.returnValue(false);
      commonPropertiesMock.getShowReminderNotes.and.returnValue(true);
      expect(component.getNumberOfSections()).toBe(1);
    });

    it('should return 0 when neither is enabled', () => {
      commonPropertiesMock.getShowFavorites.and.returnValue(false);
      commonPropertiesMock.getShowReminderNotes.and.returnValue(false);
      expect(component.getNumberOfSections()).toBe(0);
    });
  });

  // ════════════════════════════════════════════
  // toggleFavorites / toggleNotes
  // ════════════════════════════════════════════
  describe('toggleFavorites', () => {
    it('should toggle isFavoritesCollapsed', () => {
      component['isFavoritesCollapsed'] = false;
      component.toggleFavorites();
      expect(component['isFavoritesCollapsed']).toBeTrue();
      component.toggleFavorites();
      expect(component['isFavoritesCollapsed']).toBeFalse();
    });
  });

  describe('toggleNotes', () => {
    it('should toggle isNotesCollapsed', () => {
      component['isNotesCollapsed'] = false;
      component.toggleNotes();
      expect(component['isNotesCollapsed']).toBeTrue();
      component.toggleNotes();
      expect(component['isNotesCollapsed']).toBeFalse();
    });
  });

  // ════════════════════════════════════════════
  // getRNState
  // ════════════════════════════════════════════
  describe('getRNState', () => {
    it('should return null when getReminderNotes returns null', () => {
      spyOn(component, 'getReminderNotes').and.returnValue(null);
      expect(component.getRNState()).toBeNull();
    });

    it('should return true when all notes are selected', () => {
      spyOn(component, 'getReminderNotes').and.returnValue({
        Notes: [
          { OID: 1, UserOID: 1, Subject: 'A', Message: '', CreationDateTime: '', CreationDate: '', CreationTime: '', Select: true },
          { OID: 2, UserOID: 1, Subject: 'B', Message: '', CreationDateTime: '', CreationDate: '', CreationTime: '', Select: true },
        ],
      } as any);
      expect(component.getRNState()).toBeTrue();
    });

    it('should return false when all notes are unselected', () => {
      spyOn(component, 'getReminderNotes').and.returnValue({
        Notes: [
          { OID: 1, UserOID: 1, Subject: 'A', Message: '', CreationDateTime: '', CreationDate: '', CreationTime: '', Select: false },
          { OID: 2, UserOID: 1, Subject: 'B', Message: '', CreationDateTime: '', CreationDate: '', CreationTime: '', Select: false },
        ],
      } as any);
      expect(component.getRNState()).toBeFalse();
    });

    it('should return null when notes are mixed (some selected, some not)', () => {
      spyOn(component, 'getReminderNotes').and.returnValue({
        Notes: [
          { OID: 1, UserOID: 1, Subject: 'A', Message: '', CreationDateTime: '', CreationDate: '', CreationTime: '', Select: true },
          { OID: 2, UserOID: 1, Subject: 'B', Message: '', CreationDateTime: '', CreationDate: '', CreationTime: '', Select: false },
        ],
      } as any);
      expect(component.getRNState()).toBeNull();
    });
  });

  // ════════════════════════════════════════════
  // toggleRNState
  // ════════════════════════════════════════════
  describe('toggleRNState', () => {
    it('should set all notes Select to true when current state is false (all unselected)', () => {
      const notes = [
        { OID: 1, UserOID: 1, Subject: 'A', Message: '', CreationDateTime: '', CreationDate: '', CreationTime: '', Select: false },
        { OID: 2, UserOID: 1, Subject: 'B', Message: '', CreationDateTime: '', CreationDate: '', CreationTime: '', Select: false },
      ];
      spyOn(component, 'getReminderNotes').and.returnValue({ Notes: notes } as any);
      spyOn(component, 'getRNState').and.returnValue(false);
      component.toggleRNState();
      expect((notes[0] as ReminderNote).Select).toBeTrue();
      expect((notes[1] as ReminderNote).Select).toBeTrue();
    });

    it('should set all notes Select to false when current state is true (all selected)', () => {
      const notes = [
        { OID: 1, UserOID: 1, Subject: 'A', Message: '', CreationDateTime: '', CreationDate: '', CreationTime: '', Select: true },
        { OID: 2, UserOID: 1, Subject: 'B', Message: '', CreationDateTime: '', CreationDate: '', CreationTime: '', Select: true },
      ];
      spyOn(component, 'getReminderNotes').and.returnValue({ Notes: notes } as any);
      spyOn(component, 'getRNState').and.returnValue(true);
      component.toggleRNState();
      expect((notes[0] as ReminderNote).Select).toBeFalse();
      expect((notes[1] as ReminderNote).Select).toBeFalse();
    });
  });

  // ════════════════════════════════════════════
  // clickEventHandler
  // ════════════════════════════════════════════
  describe('clickEventHandler', () => {
    let event: any;
    let mockArgs: UICMFunction;

    beforeEach(() => {
      event = jasmine.createSpyObj('event', ['preventDefault']);
      mockArgs = {
        FunctionCode: MidasFunctions.REG,
        ClickAction: 'routerLink',
        ActionArgs: ['/registration'],
      } as any;
      component['windowWidth'] = 1200;
    });

    it('should emit sidebarTogglerClicked(false) when windowWidth < MAX_WINDOW_WIDTH_IPAD', () => {
      component['windowWidth'] = 800;
      spyOn(component.sidebarTogglerClicked, 'emit');
      component.clickEventHandler('routerLink', event, mockArgs);
      expect(component.sidebarTogglerClicked.emit).toHaveBeenCalledWith(false);
    });

    it('should NOT process when isNewTabItem is false', () => {
      menuServiceMock.checkFooterTabsItem.and.returnValue(false);
      component.clickEventHandler('routerLink', event, mockArgs);
      expect(routerMock.navigateByUrl).not.toHaveBeenCalled();
    });

    it('should navigate via routerLink case', () => {
      component.clickEventHandler('routerLink', event, mockArgs);
      expect(routerMock.navigateByUrl).toHaveBeenCalledWith('/registration');
    });

    it('should call openPatientLookup for openPatientLookup case', () => {
      spyOn(component, 'openPatientLookup');
      component.clickEventHandler('openPatientLookup', event, mockArgs);
      expect(component.openPatientLookup).toHaveBeenCalledWith(mockArgs, event, null);
    });

    it('should call openPatientLookup with focus for openPatientLookup when Focus exists', () => {
      mockArgs.Focus = { OID: 1, Name: 'test' };
      spyOn(component, 'openPatientLookup');
      component.clickEventHandler('openPatientLookup', event, mockArgs);
      expect(component.openPatientLookup).toHaveBeenCalledWith(mockArgs, event, mockArgs.Focus);
    });

    describe('openFocusStudy case', () => {
      it('should call openProcessFocusLookup when Focus exists and FunctionCode is FPRE', () => {
        mockArgs.FunctionCode = 'FPRE' as any;
        mockArgs.Focus = { OID: 1, Name: 'Focus' };
        spyOn(component, 'openProcessFocusLookup');
        component.clickEventHandler('openFocusStudy', event, mockArgs);
        expect(component.openProcessFocusLookup).toHaveBeenCalledWith(mockArgs);
      });

      it('should call openProcessFocusLookup when Focus exists and FunctionCode is FPRI', () => {
        mockArgs.FunctionCode = 'FPRI' as any;
        mockArgs.Focus = { OID: 1, Name: 'Focus' };
        spyOn(component, 'openProcessFocusLookup');
        component.clickEventHandler('openFocusStudy', event, mockArgs);
        expect(component.openProcessFocusLookup).toHaveBeenCalledWith(mockArgs);
      });

      it('should call openPatientLookup when Focus exists and FunctionCode is not FPRE/FPRI', () => {
        mockArgs.FunctionCode = 'FEE' as any;
        mockArgs.Focus = { OID: 1, Name: 'Focus' };
        spyOn(component, 'openPatientLookup');
        component.clickEventHandler('openFocusStudy', event, mockArgs);
        expect(component.openPatientLookup).toHaveBeenCalledWith(mockArgs, event, mockArgs.Focus);
      });

      it('should set FunctionCode to ANGFE and call openDefaultRouteFunction when no Focus and code is FEE', () => {
        mockArgs.FunctionCode = 'FEE' as any;
        mockArgs.Focus = null;
        component.clickEventHandler('openFocusStudy', event, mockArgs);
        expect(mockArgs.FunctionCode).toBe('ANGFE' as any);
        expect(menuServiceMock.openDefaultRouteFunction).toHaveBeenCalledWith(mockArgs);
      });

      it('should set FunctionCode to ANGFE when code is FPE', () => {
        mockArgs.FunctionCode = 'FPE' as any;
        mockArgs.Focus = null;
        component.clickEventHandler('openFocusStudy', event, mockArgs);
        expect(mockArgs.FunctionCode).toBe('ANGFE' as any);
      });

      it('should set FunctionCode to ANGFE when code is FPRE', () => {
        mockArgs.FunctionCode = 'FPRE' as any;
        mockArgs.Focus = null;
        component.clickEventHandler('openFocusStudy', event, mockArgs);
        expect(mockArgs.FunctionCode).toBe('ANGFE' as any);
      });

      it('should set FunctionCode to ANGFE when code is ANGFE', () => {
        mockArgs.FunctionCode = 'ANGFE' as any;
        mockArgs.Focus = null;
        component.clickEventHandler('openFocusStudy', event, mockArgs);
        expect(mockArgs.FunctionCode).toBe('ANGFE' as any);
      });

      it('should set FunctionCode to ANGFI for non-FEE/FPE/FPRE/ANGFE codes without Focus', () => {
        mockArgs.FunctionCode = 'FIE' as any;
        mockArgs.Focus = null;
        component.clickEventHandler('openFocusStudy', event, mockArgs);
        expect(mockArgs.FunctionCode).toBe('ANGFI' as any);
        expect(menuServiceMock.openDefaultRouteFunction).toHaveBeenCalledWith(mockArgs);
      });
    });

    it('should call openFormDefinitionLookup for openFormDefinitionLookup case', () => {
      spyOn(component, 'openFormDefinitionLookup');
      component.clickEventHandler('openFormDefinitionLookup', event, mockArgs);
      expect(component.openFormDefinitionLookup).toHaveBeenCalledWith(mockArgs, event, null);
    });

    it('should open the combined RDED listing for a per-type openRdeDefinition favorite (CF-023)', () => {
      mockArgs.FunctionCode = MidasFunctions.RDEDR;
      component.clickEventHandler('openRdeDefinition', event, mockArgs);
      expect(mockArgs.FunctionCode).toBe(MidasFunctions.RDED);
      expect(menuServiceMock.openDefaultRouteFunction).toHaveBeenCalledWith(mockArgs);
    });

    it('should call menuService.openDefaultRouteFunction for openDefaultRouteFunction case', () => {
      component.clickEventHandler('openDefaultRouteFunction', event, mockArgs);
      expect(menuServiceMock.openDefaultRouteFunction).toHaveBeenCalledWith(mockArgs);
    });

    it('should call menuService.openEmployeeLookup for openEmployeeLookup case', () => {
      mockArgs.FunctionCode = MidasFunctions.EMHE;
      component.clickEventHandler('openEmployeeLookup', event, mockArgs);
      expect(menuServiceMock.openEmployeeLookup).toHaveBeenCalledWith(mockArgs, event);
    });

    it('should call menuService.openEmployeeLookup for the Workers Comp entry favorite', () => {
      mockArgs.FunctionCode = MidasFunctions.WKCPE;
      component.clickEventHandler('openEmployeeLookup', event, mockArgs);
      expect(menuServiceMock.openEmployeeLookup).toHaveBeenCalledWith(mockArgs, event);
    });

    it('should call menuService.openSmartReport for openSmartReport case', () => {
      component.clickEventHandler('openSmartReport', event, mockArgs);
      expect(menuServiceMock.openSmartReport).toHaveBeenCalled();
    });

    it('should delegate an unlisted ClickAction to the matching MenuService method', () => {
      component.clickEventHandler('checkFooterTabsItem', event, mockArgs);
      // once for the isNewTabItem guard, once via the default delegation arm
      expect(menuServiceMock.checkFooterTabsItem).toHaveBeenCalledTimes(2);
      expect(toastNotificationServiceMock.genericToast).not.toHaveBeenCalled();
    });

    it('should warn via toast when the ClickAction names no MenuService method', () => {
      component.clickEventHandler('openNotARealThing', event, mockArgs);
      expect(toastNotificationServiceMock.genericToast).toHaveBeenCalledWith(
        'openNotARealThing is not a valid function.',
        '',
        'warning'
      );
    });

    it('should refuse to dispatch Object.prototype members named by a ClickAction', () => {
      toastNotificationServiceMock.genericToast.calls.reset();
      component.clickEventHandler('toString', event, mockArgs);
      expect(toastNotificationServiceMock.genericToast).toHaveBeenCalledWith('toString is not a valid function.', '', 'warning');
    });
  });

  // ════════════════════════════════════════════
  // openPatientLookup
  // ════════════════════════════════════════════
  describe('openPatientLookup', () => {
    it('should preventDefault and show PatientlookupComponent modal', () => {
      const event = jasmine.createSpyObj('event', ['preventDefault']);
      const cmFunc: CMFunction = { FunctionCode: MidasFunctions.REG };
      component.openPatientLookup(cmFunc, event);
      expect(event.preventDefault).toHaveBeenCalled();
      expect(modalServiceMock.show).toHaveBeenCalled();
      expect(component.bsModalRef).toBeDefined();
    });

    it('should pass focus when provided', () => {
      const event = jasmine.createSpyObj('event', ['preventDefault']);
      const cmFunc: CMFunction = { FunctionCode: MidasFunctions.REG };
      const focus = { OID: 1, Name: 'test' };
      component.openPatientLookup(cmFunc, event, focus);
      expect(modalServiceMock.show).toHaveBeenCalled();
    });
  });

  // ════════════════════════════════════════════
  // openProcessFocusLookup
  // ════════════════════════════════════════════
  describe('openProcessFocusLookup', () => {
    it('should show ProcesslookupComponent modal and return false', () => {
      const args = { FunctionCode: 'FPRE', Focus: { OID: 1, Name: 'test' } } as UICMFunction;
      const result = component.openProcessFocusLookup(args);
      expect(modalServiceMock.show).toHaveBeenCalled();
      expect(component.bsModalRef).toBeDefined();
      expect(result).toBeFalse();
    });
  });

  // ════════════════════════════════════════════
  // openFormDefinitionLookup
  // ════════════════════════════════════════════
  describe('openFormDefinitionLookup', () => {
    it('should preventDefault and show RemoteDataentryLookupComponent modal', () => {
      const event = jasmine.createSpyObj('event', ['preventDefault']);
      const cmFunc: CMFunction = { FunctionCode: MidasFunctions.RDEEHE };
      const result = component.openFormDefinitionLookup(cmFunc, event);
      expect(event.preventDefault).toHaveBeenCalled();
      expect(modalServiceMock.show).toHaveBeenCalled();
      expect(result).toBeFalse();
    });

    it('should pass remote param when provided', () => {
      const event = jasmine.createSpyObj('event', ['preventDefault']);
      const cmFunc: CMFunction = { FunctionCode: MidasFunctions.RDEEHE };
      const remote = { OID: 1, Name: 'remote' };
      component.openFormDefinitionLookup(cmFunc, event, remote);
      expect(modalServiceMock.show).toHaveBeenCalled();
    });
  });

  // ════════════════════════════════════════════
  // loadHelpDocument
  // ════════════════════════════════════════════
  describe('loadHelpDocument', () => {
    it('should call helpService.loadHelpDocument with correct key', () => {
      component.loadHelpDocument();
      expect(helpServiceMock.loadHelpDocument).toHaveBeenCalledWith('ReminderNoteDefinition_ReminderNote');
    });
  });

  // ════════════════════════════════════════════
  // closeSideBar
  // ════════════════════════════════════════════
  describe('closeSideBar', () => {
    it('should remove side-bar-popout class and set sidebarState false when popout elem exists', fakeAsync(() => {
      const popoutElem = document.createElement('div');
      mockDocBody.querySelector.and.callFake((selector: string) => {
        if (selector === '.side-bar-popout') return popoutElem;
        return null;
      });
      component.sidebarState = true;
      component.closeSideBar();
      expect(rendererSpies.removeClass).toHaveBeenCalledWith(popoutElem, 'side-bar-popout');
      expect(component.sidebarState).toBeFalse();
      tick(200);
      expect(sidebarCommentsServiceMock.adjustCommentSectionHeight).toHaveBeenCalled();
    }));

    it('should call setCommentSidebarStatus(false) when no popout, showComments true and form valid', () => {
      mockDocBody.querySelector.and.returnValue(null);
      component.showComments = true;
      component.commentsForm.setValue('valid text');
      component.showDocument = false;
      component.closeSideBar();
      expect(sidebarCommentsServiceMock.setCommentSidebarStatus).toHaveBeenCalledWith(false);
    });

    it('should call setDocumentSidebarStatus(false) when no popout, showDocument true and docCommentValid is false', () => {
      mockDocBody.querySelector.and.returnValue(null);
      component.showComments = false;
      component.showDocument = true;
      component.docCommentValid = false;
      component.closeSideBar();
      expect(sidebarCommentsServiceMock.setDocumentSidebarStatus).toHaveBeenCalledWith(false);
    });

    it('should NOT call setDocumentSidebarStatus when docCommentValid is true', () => {
      sidebarCommentsServiceMock.setDocumentSidebarStatus.calls.reset();
      mockDocBody.querySelector.and.returnValue(null);
      component.showComments = false;
      component.showDocument = true;
      component.docCommentValid = true;
      component.closeSideBar();
      expect(sidebarCommentsServiceMock.setDocumentSidebarStatus).not.toHaveBeenCalled();
    });

    it('should NOT call setCommentSidebarStatus when showComments is false', () => {
      sidebarCommentsServiceMock.setCommentSidebarStatus.calls.reset();
      mockDocBody.querySelector.and.returnValue(null);
      component.showComments = false;
      component.showDocument = false;
      component.closeSideBar();
      expect(sidebarCommentsServiceMock.setCommentSidebarStatus).not.toHaveBeenCalled();
    });
  });

  // ════════════════════════════════════════════
  // commentValueChange
  // ════════════════════════════════════════════
  describe('commentValueChange', () => {
    it('should call setCommentDetails when event has value and no old comments', () => {
      component.commentsDetails = { hasOldComments: false } as any;
      component.spellCheckerInit = true;
      component.commentValueChange('new comment');
      expect(sidebarCommentsServiceMock.setCommentDetails).toHaveBeenCalledWith('new comment');
    });

    it('should call setCommentDetails when event has value and has old comments', () => {
      component.commentsDetails = { hasOldComments: true } as any;
      component.spellCheckerInit = true;
      component.commentValueChange('updated comment');
      expect(sidebarCommentsServiceMock.setCommentDetails).toHaveBeenCalledWith('updated comment');
    });

    it('should NOT call setCommentDetails when event is empty and hasOldComments is true', () => {
      sidebarCommentsServiceMock.setCommentDetails.calls.reset();
      component.commentsDetails = { hasOldComments: true } as any;
      component.commentValueChange('');
      expect(sidebarCommentsServiceMock.setCommentDetails).not.toHaveBeenCalled();
    });

    it('should initialize spellChecker on first call', () => {
      const spellCheckSpy = spyOn(Utilities, 'refreshKeyotiControls').and.callFake(() => {});
      component.spellCheckerInit = false;
      component.commentsDetails = { hasOldComments: false } as any;
      component.commentValueChange('text');
      expect(spellCheckSpy).toHaveBeenCalled();
      expect(component.spellCheckerInit).toBeTrue();
    });

    it('should NOT re-initialize spellChecker when already initialized', () => {
      const spellCheckSpy = spyOn(Utilities, 'refreshKeyotiControls');
      component.spellCheckerInit = true;
      component.commentsDetails = { hasOldComments: false } as any;
      component.commentValueChange('text');
      expect(spellCheckSpy).not.toHaveBeenCalled();
    });
  });

  // ════════════════════════════════════════════
  // registerSidebarComments
  // ════════════════════════════════════════════
  describe('registerSidebarComments', () => {
    it('should set showComments to false when status is false', () => {
      sidebarCommentsServiceMock.getCommentSidebarStatus.and.returnValue(of(false));
      component.registerSidebarComments();
      expect(component.showComments).toBeFalse();
    });

    it('should set showComments to true and process comment details when status is true', () => {
      sidebarCommentsServiceMock.getCommentSidebarStatus.and.returnValue(of(true));
      sidebarCommentsServiceMock.getCommentDetails.and.returnValue(of({
        id: 'sidebarComment',
        commentsData: 'test data',
        showTemplateSelection: false,
        isSecure: false,
        templateOrigin: null,
        filterTemplates: null,
        templateFunction: '',
        overrideSecure: false,
        inSidebar: true,
      }));
      component.registerSidebarComments();
      expect(component.showComments).toBeTrue();
      expect(component.commentsDetails).toBeDefined();
      expect(component.commentsDetails.id).toBe('sidebarComment');
      expect(uiControlServiceMock.setTemplateParams).toHaveBeenCalled();
    });

    it('should NOT set commentsDetails when comment id is not sidebarComment', () => {
      sidebarCommentsServiceMock.getCommentSidebarStatus.and.returnValue(of(true));
      sidebarCommentsServiceMock.getCommentDetails.and.returnValue(of({
        id: 'otherComment',
        commentsData: 'other',
      }));
      component.commentsDetails = undefined;
      component.registerSidebarComments();
      expect(component.commentsDetails).toBeUndefined();
    });

    it('should reset the comment control to empty when the details carry no commentsData', () => {
      component.commentsForm.setValue('stale');
      sidebarCommentsServiceMock.getCommentSidebarStatus.and.returnValue(of(true));
      sidebarCommentsServiceMock.getCommentDetails.and.returnValue(of({ id: 'sidebarComment' }));
      component.registerSidebarComments();
      expect(component.commentsForm.value).toBe('');
    });

    it('should remove sidebar-section-visible class when status is false and element exists', () => {
      const mockElem = document.createElement('div');
      mockDocBody.querySelector.and.callFake((selector: string) => {
        if (selector === '.sidebar-section-visible') return mockElem;
        return null;
      });
      sidebarCommentsServiceMock.getCommentSidebarStatus.and.returnValue(of(false));
      component.registerSidebarComments();
      expect(rendererSpies.removeClass).toHaveBeenCalledWith(mockElem, 'sidebar-section-visible');
    });
  });

  // ════════════════════════════════════════════
  // registerSidebarDocument
  // ════════════════════════════════════════════
  describe('registerSidebarDocument', () => {
    it('should set showDocument false when status is false', () => {
      sidebarCommentsServiceMock.getDocumentSidebarStatus.and.returnValue(of(false));
      component.registerSidebarDocument();
      expect(component.showDocument).toBeFalse();
    });

    it('should set documentDetails when status true and details id is sidebarDocument', () => {
      sidebarCommentsServiceMock.getDocumentSidebarStatus.and.returnValue(of(true));
      sidebarCommentsServiceMock.getDocumentDetails.and.returnValue(of({
        id: 'sidebarDocument',
        documentList: [],
        patientOID: 1,
        encounterOID: 2,
      }));
      component.registerSidebarDocument();
      expect(component.showDocument).toBeTrue();
      expect(component.documentDetails).toBeDefined();
      expect(component.documentDetails.id).toBe('sidebarDocument');
    });

    it('should NOT set documentDetails when details id is not sidebarDocument', () => {
      sidebarCommentsServiceMock.getDocumentSidebarStatus.and.returnValue(of(true));
      sidebarCommentsServiceMock.getDocumentDetails.and.returnValue(of({
        id: 'otherDocument',
        documentList: [],
      }));
      component.documentDetails = undefined;
      component.registerSidebarDocument();
      expect(component.documentDetails).toBeUndefined();
    });
  });

  // ════════════════════════════════════════════
  // toggleSidebarVisibility
  // ════════════════════════════════════════════
  describe('toggleSidebarVisibility', () => {
    it('should add sidebar-section-visible class when show is true and element found', () => {
      const mockElem = document.createElement('div');
      mockDocBody.querySelector.and.callFake((selector: string) => {
        if (selector === '.layout-container-div') return mockElem;
        return null;
      });
      component['toggleSidebarVisibility'](true);
      expect(rendererSpies.addClass).toHaveBeenCalledWith(mockElem, 'sidebar-section-visible');
    });

    it('should remove sidebar-section-visible class when show is false and element found', () => {
      const mockElem = document.createElement('div');
      mockDocBody.querySelector.and.callFake((selector: string) => {
        if (selector === '.sidebar-section-visible') return mockElem;
        return null;
      });
      component['toggleSidebarVisibility'](false);
      expect(rendererSpies.removeClass).toHaveBeenCalledWith(mockElem, 'sidebar-section-visible');
    });

    it('should do nothing when element is not found', () => {
      rendererSpies.addClass.calls.reset();
      rendererSpies.removeClass.calls.reset();
      mockDocBody.querySelector.and.returnValue(null);
      component['toggleSidebarVisibility'](true);
      expect(rendererSpies.addClass).not.toHaveBeenCalled();
      expect(rendererSpies.removeClass).not.toHaveBeenCalled();
    });
  });

  // ════════════════════════════════════════════
  // popOutCommentSection
  // ════════════════════════════════════════════
  describe('popOutCommentSection', () => {
    it('should add side-bar-popout class, set sidebarState true, and adjust height', fakeAsync(() => {
      const mockElem = document.createElement('div');
      mockDocBody.querySelector.and.returnValue(mockElem);
      component.popOutCommentSection();
      expect(rendererSpies.addClass).toHaveBeenCalledWith(mockElem, 'side-bar-popout');
      expect(component.sidebarState).toBeTrue();
      tick(200);
      expect(sidebarCommentsServiceMock.adjustCommentSectionHeight).toHaveBeenCalled();
    }));
  });

  // ════════════════════════════════════════════
  // registerSidebarDashboards
  // ════════════════════════════════════════════
  describe('registerSidebarDashboards', () => {
    it('should set showDashboards based on status', () => {
      dashboardServiceMock.getDashboardSidebarStatus.and.returnValue(of(true));
      component.registerSidebarDashboards();
      expect(component.showDashboards).toBeTrue();
    });

    it('should set showDashboards to false when status is false', () => {
      dashboardServiceMock.getDashboardSidebarStatus.and.returnValue(of(false));
      component.registerSidebarDashboards();
      expect(component.showDashboards).toBeFalse();
    });
  });

  // ════════════════════════════════════════════
  // closeDashboards
  // ════════════════════════════════════════════
  describe('closeDashboards', () => {
    it('should call dashboardService.setDashboardSidebarStatus(false)', () => {
      component.closeDashboards();
      expect(dashboardServiceMock.setDashboardSidebarStatus).toHaveBeenCalledWith(false);
    });
  });

  // ════════════════════════════════════════════
  // changeDashboardSortBy
  // ════════════════════════════════════════════
  describe('changeDashboardSortBy', () => {
    it('should call updateDashboardList with name/asc for nameAZ', () => {
      component.changeDashboardSortBy('nameAZ');
      expect(dashboardServiceMock.updateDashboardList).toHaveBeenCalledWith('name', 'asc');
    });

    it('should call updateDashboardList with name/desc for nameZA', () => {
      component.changeDashboardSortBy('nameZA');
      expect(dashboardServiceMock.updateDashboardList).toHaveBeenCalledWith('name', 'desc');
    });

    it('should call updateDashboardList with oid/asc for oidAZ', () => {
      component.changeDashboardSortBy('oidAZ');
      expect(dashboardServiceMock.updateDashboardList).toHaveBeenCalledWith('oid', 'asc');
    });

    it('should call updateDashboardList with oid/desc for oidZA', () => {
      component.changeDashboardSortBy('oidZA');
      expect(dashboardServiceMock.updateDashboardList).toHaveBeenCalledWith('oid', 'desc');
    });
  });

  // ════════════════════════════════════════════
  // setHomePageUpdate
  // ════════════════════════════════════════════
  describe('setHomePageUpdate', () => {
    it('should set homePageUpdate property', () => {
      const mockUpdate = { MessageBoardMessages: { Messages: [] } } as any;
      component.setHomePageUpdate(mockUpdate);
      expect(component.homePageUpdate).toBe(mockUpdate);
    });
  });

  // ════════════════════════════════════════════
  // checkNotificationsEnabled
  // ════════════════════════════════════════════
  describe('checkNotificationsEnabled', () => {
    it('should return true when activeIcon is Notifications', () => {
      homeServiceMock.activeIcon = 'Notifications';
      expect(component.checkNotificationsEnabled()).toBeTrue();
    });

    it('should return false when activeIcon is not Notifications', () => {
      homeServiceMock.activeIcon = 'Other';
      expect(component.checkNotificationsEnabled()).toBeFalse();
    });
  });

  // ════════════════════════════════════════════
  // checkRSSFeedEnabled
  // ════════════════════════════════════════════
  describe('checkRSSFeedEnabled', () => {
    it('should return true when sidebarRSSFeedOn is true', () => {
      homeServiceMock.sidebarRSSFeedOn = true;
      expect(component.checkRSSFeedEnabled()).toBeTrue();
    });

    it('should return false when sidebarRSSFeedOn is false', () => {
      homeServiceMock.sidebarRSSFeedOn = false;
      expect(component.checkRSSFeedEnabled()).toBeFalse();
    });
  });

  // ════════════════════════════════════════════
  // Comments Template Definition drawer
  // ════════════════════════════════════════════
  // The drawer itself is CommentTemplateDefnComponent and is covered by its own spec. What is left
  // here is the sidebar's share: showing it, and putting the sidebar container back afterwards.
  describe('COMMENTS TEMPLATE DRAWER', () => {
    afterEach(() => {
      commentTemplateSidebarStatusSubject.next(false);
      authServiceMock.setSideBarState.calls.reset();
    });

    it('shows the drawer while the screen has it open', () => {
      component.registerSidebarCommentTemplate();

      commentTemplateSidebarStatusSubject.next(true);
      expect(component.showCommentTemplate).toBeTrue();

      commentTemplateSidebarStatusSubject.next(false);
      expect(component.showCommentTemplate).toBeFalse();
    });

    // AB#1779855: layout.component now owns the open/closed decision (it has to tell "switching to
    // Favorites" apart from "just closing the panel"), so the sidebar itself must no longer close the
    // container on its own — doing so here as well would race layout.component's own setSideBarState
    // call and could leave the sidebar collapsed when the user was actually switching to Favorites.
    it('no longer closes the sidebar container itself — leaves that decision to layout.component', () => {
      component.registerSidebarCommentTemplate();
      expect(authServiceMock.setSideBarState).not.toHaveBeenCalled();

      commentTemplateSidebarStatusSubject.next(true);
      commentTemplateSidebarStatusSubject.next(false);

      expect(authServiceMock.setSideBarState).not.toHaveBeenCalled();
    });
  });

  // ════════════════════════════════════════════
  // Reschedule Review drawer
  // ════════════════════════════════════════════
  describe('RESCHEDULE REVIEW DRAWER', () => {
    // Comments are stored in Cache, so ^ ~ \ are rejected here the same way the Comments drawer
    // rejects them. The real validator is swapped in - the shared mock always passes.
    beforeEach(() => {
      customValidatorsMock.noInvalidCacheCharacters.and.returnValue(new CMValidators().noInvalidCacheCharacters());
      component.registerSidebarRescheduleReview();
    });

    afterEach(() => {
      customValidatorsMock.noInvalidCacheCharacters.and.returnValue(() => null);
      sidebarCommentsServiceMock.requestRescheduleReviewSave.calls.reset();
    });

    it('flags invalid Cache characters in Comments', () => {
      const comments = component.rescheduleReviewForm.get('Comments');

      comments.setValue('Rescheduled ~ per payer');
      expect(comments.errors['invalidCacheCharacters']).toEqual('~');

      comments.setValue('Rescheduled per payer');
      expect(comments.valid).toBeTrue();
    });

    it('does not reschedule while Comments hold an invalid character', () => {
      component.rescheduleReviewForm.get('Comments').setValue('bad ^ comment');

      component.saveRescheduleReview();

      expect(sidebarCommentsServiceMock.requestRescheduleReviewSave).not.toHaveBeenCalled();
    });
  });

  // ════════════════════════════════════════════
  // Work Assignment drawer
  // ════════════════════════════════════════════
  // The drawer is presentation only — the Work Assignment tab owns the data and every API call — so
  // what is covered here is the state the drawer keeps for itself: the unassign toggle and the
  // "Assign facility" callout.
  describe('WORK ASSIGNMENT DRAWER', () => {
    const workAssignmentDetailsSubject = new Subject<WorkAssignmentSidebarDetails>();

    /** Details as the tab pushes them, with only the fields the facility list reads filled in. */
    const detailsFor = (
      view: 'facilities' | 'rules' | 'rule',
      facilityOIDs: number[],
      assignableOIDs: number[] = []
    ): WorkAssignmentSidebarDetails => ({
      employeeOID: 1,
      employeeName: 'Reviewer, One',
      employeeNo: 'E1',
      jobTitle: '',
      department: '',
      view,
      facilities: facilityOIDs.map((facilityOID) => ({
        facilityOID,
        name: `Facility ${facilityOID}`,
        rules: [],
      })),
      assignableFacilities: assignableOIDs.map((facilityOID) => ({
        facilityOID,
        name: `Facility ${facilityOID}`,
        ruleCount: 1,
      })),
    });

    beforeEach(() => {
      sidebarCommentsServiceMock.getWorkAssignmentDetails.and.returnValue(
        workAssignmentDetailsSubject.asObservable()
      );
      component.registerSidebarWorkAssignment();
      workAssignmentSidebarStatusSubject.next(true);
    });

    afterEach(() => {
      workAssignmentSidebarStatusSubject.next(false);
      sidebarCommentsServiceMock.getWorkAssignmentDetails.and.returnValue(EMPTY);
      sidebarCommentsServiceMock.requestWorkAssignmentFacilityChange.calls.reset();
      authServiceMock.setSideBarState.calls.reset();
    });

    it('keeps unassign mode while the employee still holds a facility', () => {
      workAssignmentDetailsSubject.next(detailsFor('facilities', [10, 20]));
      component.toggleWorkAssignmentUnassignMode();

      workAssignmentDetailsSubject.next(detailsFor('facilities', [20]));

      expect(component.workAssignmentUnassignMode).toBeTrue();
    });

    // AB#1750611: the "Done" toggle only renders while the list has a facility, so a mode left on over
    // an empty list could not be turned off — and it also hides "Assign facility", leaving no way to
    // add the facility back.
    it('leaves unassign mode once the last facility is unassigned', () => {
      workAssignmentDetailsSubject.next(detailsFor('facilities', [10]));
      component.toggleWorkAssignmentUnassignMode();
      expect(component.workAssignmentUnassignMode).toBeTrue();

      component.unassignWorkAssignmentFacility(10);
      expect(sidebarCommentsServiceMock.requestWorkAssignmentFacilityChange).toHaveBeenCalledWith({
        action: 'unassign',
        facilityOIDs: [10],
      });

      // The tab drops the facility and pushes the list back, still on the facility view.
      workAssignmentDetailsSubject.next(detailsFor('facilities', [], [10]));

      expect(component.workAssignmentUnassignMode).toBeFalse();
      expect(component.canAssignWorkAssignmentFacility).toBeTrue();
    });

    it('offers the unassigned facility again in the callout', () => {
      workAssignmentDetailsSubject.next(detailsFor('facilities', [], [10, 20]));

      component.toggleWorkAssignmentAssignCallout();
      expect(component.showWorkAssignmentAssignCallout).toBeTrue();
      expect(component.workAssignmentAssignableRows.map((row) => row.facilityOID)).toEqual([10, 20]);

      component.toggleWorkAssignmentAssignSelection(10);
      component.confirmWorkAssignmentAssign();

      expect(sidebarCommentsServiceMock.requestWorkAssignmentFacilityChange).toHaveBeenCalledWith({
        action: 'assign',
        facilityOIDs: [10],
      });
      // Assigning closes the callout, so reopening it does not come back pre-ticked.
      expect(component.showWorkAssignmentAssignCallout).toBeFalse();
      expect(component.workAssignmentAssignCount).toBe(0);
    });

    it('drops the callout and unassign mode on the way into a facility', () => {
      workAssignmentDetailsSubject.next(detailsFor('facilities', [10], [20]));
      component.toggleWorkAssignmentUnassignMode();
      component.toggleWorkAssignmentAssignCallout();

      workAssignmentDetailsSubject.next(detailsFor('rules', [10], [20]));

      expect(component.workAssignmentUnassignMode).toBeFalse();
      expect(component.showWorkAssignmentAssignCallout).toBeFalse();
    });

    it('hides "Assign facility" only when the definition has nothing left to offer', () => {
      workAssignmentDetailsSubject.next(detailsFor('facilities', [10]));
      expect(component.canAssignWorkAssignmentFacility).toBeFalse();

      // Kept while the definition is still being read, so the button does not flash in after it lands.
      workAssignmentDetailsSubject.next({ ...detailsFor('facilities', [10]), loadingAssignable: true });
      expect(component.canAssignWorkAssignmentFacility).toBeTrue();
    });

    it('does not act on either facility request in read-only mode', () => {
      workAssignmentDetailsSubject.next({ ...detailsFor('facilities', [10], [20]), isReadOnly: true });

      component.toggleWorkAssignmentAssignSelection(20);
      component.confirmWorkAssignmentAssign();
      component.unassignWorkAssignmentFacility(10);

      expect(sidebarCommentsServiceMock.requestWorkAssignmentFacilityChange).not.toHaveBeenCalled();
    });
  });

  describe('FACILITY ASSIGNMENT DRAWER — Second Assignment', () => {
    beforeEach(() => {
      // Registered by hand, the way the Work Assignment suite does it, so the drawer is listening to the
      // status subject before the facility below is put in front of it.
      component.registerSidebarFacilityAssignment();
      facilityAssignmentSidebarStatusSubject.next(true);

      component.facilityAssignmentDetails = {
        index: 0,
        facilityOID: 10,
        facilityName: 'Midas General Hospital',
        numberOfAssignVars: 1,
        firstAssignment: 1,
        secondAssignment: null,
        assignmentOptions: [
          { key: 1, text: 'Location' },
          { key: 2, text: 'Attending Physician' },
        ],
      } as never;
      component.facilityAssignBy = 1;
      component.facilityFirstAssignment = 1;
      component.facilitySecondAssignment = null;
      component.facilitySecondAssignmentTouched = false;
    });

    afterEach(() => {
      facilityAssignmentSidebarStatusSubject.next(false);
      authServiceMock.setSideBarState.calls.reset();
    });

    it('says nothing on the field when two encounter fields have only just been picked', () => {
      component.onFacilityAssignByChange(2);

      expect(component.facilityAssignmentSecondRequired).toBeTrue();
      expect(component.facilitySecondAssignmentError).toBe('');
    });

    it('reports "Required" on the field once it has been left empty', () => {
      component.onFacilityAssignByChange(2);
      component.onFacilitySecondAssignmentBlur();

      expect(component.facilitySecondAssignmentError).toBe('Required');
    });

    it('says nothing once the field is answered', () => {
      component.onFacilityAssignByChange(2);
      component.onFacilitySecondAssignmentBlur();
      component.onFacilityAssignmentFieldChange(2, 2);

      expect(component.facilitySecondAssignmentError).toBe('');
    });

    it('starts clean again after dropping back to one encounter field', () => {
      component.onFacilityAssignByChange(2);
      component.onFacilitySecondAssignmentBlur();

      component.onFacilityAssignByChange(1);
      expect(component.facilitySecondAssignmentTouched).toBeFalse();

      // Back on two fields the field is unanswered again, but not by this user's doing.
      component.onFacilityAssignByChange(2);
      expect(component.facilitySecondAssignmentError).toBe('');
    });

    it('does not carry the empty field over to the next facility the drawer opens on', () => {
      component.onFacilityAssignByChange(2);
      component.onFacilitySecondAssignmentBlur();
      expect(component.facilitySecondAssignmentError).toBe('Required');

      // Closing the drawer drops everything of the facility it was on.
      facilityAssignmentSidebarStatusSubject.next(false);

      expect(component.facilitySecondAssignmentTouched).toBeFalse();
      expect(component.facilitySecondAssignmentError).toBe('');
    });
  });

  // ════════════════════════════════════════════
  // Message Board drawer
  // ════════════════════════════════════════════
  describe('MESSAGE BOARD DRAWER', () => {
    afterEach(() => {
      messageBoardSidebarStatusSubject.next(false);
      messageBoardDetailsSubject.next({ id: 'other' });
    });

    it('shows the drawer and toggles sidebar visibility on status change', () => {
      component.registerSidebarMessageBoard();
      mockDocBody.querySelector.and.returnValue(document.createElement('div'));

      messageBoardSidebarStatusSubject.next(true);
      expect(component.showMessageBoard).toBeTrue();

      messageBoardSidebarStatusSubject.next(false);
      expect(component.showMessageBoard).toBeFalse();
    });

    it('stores message board details once the status is on and the id matches', () => {
      component.registerSidebarMessageBoard();
      messageBoardSidebarStatusSubject.next(true);
      const details = { id: 'sidebarMessageBoard', title: 'x' };
      messageBoardDetailsSubject.next(details as any);
      expect(component.messageBoardDetails).toBe(details as any);
    });

    it('ignores a payload whose id does not match', () => {
      component.registerSidebarMessageBoard();
      messageBoardSidebarStatusSubject.next(true);
      component.messageBoardDetails = undefined;
      messageBoardDetailsSubject.next({ id: 'notThis' } as any);
      expect(component.messageBoardDetails).toBeUndefined();
    });

    it('calls onMessageBoardClose when the close-request stream fires while shown', () => {
      component.registerSidebarMessageBoard();
      spyOn(component, 'onMessageBoardClose');
      component.showMessageBoard = true;
      messageBoardCloseRequestSubject.next();
      expect(component.onMessageBoardClose).toHaveBeenCalled();
    });

    it('does not call onMessageBoardClose when the drawer is not shown', () => {
      component.registerSidebarMessageBoard();
      spyOn(component, 'onMessageBoardClose');
      component.showMessageBoard = false;
      messageBoardCloseRequestSubject.next();
      expect(component.onMessageBoardClose).not.toHaveBeenCalled();
    });

    it('onMessageBoardSaved notifies the service and closes the sidebar', () => {
      spyOn(component, 'closeSideBar');
      component.onMessageBoardSaved();
      expect(sidebarCommentsServiceMock.notifyMessageBoardSaved).toHaveBeenCalled();
      expect(component.closeSideBar).toHaveBeenCalled();
    });

    it('onMessageBoardClose delegates to the panel when it exists', () => {
      const panel = jasmine.createSpyObj('panel', ['onCancel']);
      component.messageBoardPanel = panel;
      component.onMessageBoardClose();
      expect(panel.onCancel).toHaveBeenCalled();
    });

    it('onMessageBoardClose falls back to closeSideBar when no panel', () => {
      component.messageBoardPanel = undefined;
      spyOn(component, 'closeSideBar');
      component.onMessageBoardClose();
      expect(component.closeSideBar).toHaveBeenCalled();
    });

    it('onMessageBoardCloseDeclined notifies the service', () => {
      component.onMessageBoardCloseDeclined();
      expect(sidebarCommentsServiceMock.notifyMessageBoardCloseDeclined).toHaveBeenCalled();
    });
  });

  // ════════════════════════════════════════════
  // InterQual drawer
  // ════════════════════════════════════════════
  describe('INTERQUAL DRAWER', () => {
    afterEach(() => {
      interQualSidebarStatusSubject.next(false);
      component['interQualPanelRef'] = undefined;
      component['interQualPanelLoading'] = false;
      if (component['interQualHideTimer']) {
        clearTimeout(component['interQualHideTimer']);
        component['interQualHideTimer'] = null;
      }
    });

    it('shows the panel and plays the open transition', fakeAsync(() => {
      spyOn(window, 'requestAnimationFrame').and.callFake((cb: any) => { cb(); return 0; });
      component.registerSidebarInterQual();
      interQualSidebarStatusSubject.next(true);
      expect(component.showInterQual).toBeTrue();
      expect(component.interQualRendered).toBeTrue();
      expect(component.interQualVisible).toBeTrue();
    }));

    it('plays the close transition and hides the panel after the timeout', fakeAsync(() => {
      component.registerSidebarInterQual();
      component['interQualRendered'] = true;
      component['interQualVisible'] = true;
      interQualSidebarStatusSubject.next(false);
      expect(component.showInterQual).toBeFalse();
      expect(component.interQualVisible).toBeFalse();
      expect(component.interQualRendered).toBeTrue();
      tick(300);
      expect(component.interQualRendered).toBeFalse();
    }));

    it('clears a pending hide timer when reopened quickly', fakeAsync(() => {
      component.registerSidebarInterQual();
      interQualSidebarStatusSubject.next(false);
      tick(50);
      spyOn(window, 'clearTimeout').and.callThrough();
      interQualSidebarStatusSubject.next(true);
      expect(window.clearTimeout).toHaveBeenCalled();
      tick(300);
    }));

    it('does not load the panel for a string payload', () => {
      component.registerSidebarInterQual();
      spyOn<any>(component, 'loadInterQualPanel');
      interQualDetailsSubject.next('Loading...' as any);
      expect(component['loadInterQualPanel']).not.toHaveBeenCalled();
    });

    it('does not load the panel when physicianGroup is missing', () => {
      component.registerSidebarInterQual();
      spyOn<any>(component, 'loadInterQualPanel');
      interQualDetailsSubject.next({ physicianGroup: null } as any);
      expect(component['loadInterQualPanel']).not.toHaveBeenCalled();
    });

    it('loads the panel once when physicianGroup is present and no panel exists yet', () => {
      component.registerSidebarInterQual();
      spyOn<any>(component, 'loadInterQualPanel');
      const details = { physicianGroup: 'Group A' };
      interQualDetailsSubject.next(details as any);
      expect(component['loadInterQualPanel']).toHaveBeenCalledWith(details as any);
    });

    it('does not reload the panel once one already exists', () => {
      component.registerSidebarInterQual();
      component['interQualPanelRef'] = {} as any;
      spyOn<any>(component, 'loadInterQualPanel');
      interQualDetailsSubject.next({ physicianGroup: 'Group A' } as any);
      expect(component['loadInterQualPanel']).not.toHaveBeenCalled();
    });

    it('loadInterQualPanel returns early while already loading', fakeAsync(() => {
      component['interQualPanelLoading'] = true;
      component['loadInterQualPanel']({ physicianGroup: 'A' } as any);
      tick();
      expect(sidebarCommentsServiceMock.setInterQualDetails).not.toHaveBeenCalled();
    }));

    it('loadInterQualPanel returns early when a panel already exists', fakeAsync(() => {
      component['interQualPanelRef'] = {} as any;
      component['loadInterQualPanel']({ physicianGroup: 'A' } as any);
      tick();
      expect(sidebarCommentsServiceMock.setInterQualDetails).not.toHaveBeenCalled();
    }));

    it('loadInterQualPanel returns early when the host is not yet available', fakeAsync(() => {
      component['interQualHost'] = undefined;
      component['loadInterQualPanel']({ physicianGroup: 'A' } as any);
      tick();
      expect(sidebarCommentsServiceMock.setInterQualDetails).not.toHaveBeenCalled();
    }));

    // Not covered: loadInterQualPanel's success path past the `await import(...)` — the dynamic
    // import of InterqualReviewComponent resolves to a real lazy webpack chunk that Karma's test
    // bundle does not build, so it always rejects with a ChunkLoadError under test. The early-return
    // guards above exercise everything else in this method.
  });

  // ════════════════════════════════════════════
  // Sys Rule Functions drawer registration
  // ════════════════════════════════════════════
  describe('registerSidebarSysRuleFunctions', () => {
    const detailsSubject = new Subject<any>();

    beforeEach(() => {
      sidebarCommentsServiceMock.getSysRuleFunctionsDetails.and.returnValue(detailsSubject.asObservable());
      component.registerSidebarSysRuleFunctions();
    });

    afterEach(() => {
      sysRuleFunctionsSidebarStatusSubject.next(false);
      sidebarCommentsServiceMock.getSysRuleFunctionsDetails.and.returnValue(EMPTY);
    });

    it('adds the srf-sidebar-open class and fetches details while shown', () => {
      sysRuleFunctionsSidebarStatusSubject.next(true);
      expect(component.showSysRuleFunctions).toBeTrue();
      expect(mockDocBody.classList.add).toHaveBeenCalledWith('srf-sidebar-open');

      const details = { title: 'Rules', functions: [{ Function: 'SR', FunctionDictTerm: { Code: 'SR' } }] };
      detailsSubject.next(details as any);
      expect(component.sysRuleFunctionsDetails).toEqual(details as any);
    });

    it('removes the srf-sidebar-open class when hidden', () => {
      sysRuleFunctionsSidebarStatusSubject.next(true);
      sysRuleFunctionsSidebarStatusSubject.next(false);
      expect(component.showSysRuleFunctions).toBeFalse();
      expect(mockDocBody.classList.remove).toHaveBeenCalledWith('srf-sidebar-open');
    });
  });

  // ════════════════════════════════════════════
  // Reschedule Details drawer
  // ════════════════════════════════════════════
  describe('REGISTER SIDEBAR RESCHEDULE DETAILS', () => {
    const detailsSubject = new Subject<any>();

    beforeEach(() => {
      sidebarCommentsServiceMock.getRescheduleDetails.and.returnValue(detailsSubject.asObservable());
      component.registerSidebarRescheduleDetails();
    });

    afterEach(() => {
      rescheduleDetailsSidebarStatusSubject.next(false);
      sidebarCommentsServiceMock.getRescheduleDetails.and.returnValue(EMPTY);
      sidebarCommentsServiceMock.requestRescheduleDetailUpdate.calls.reset();
    });

    it('shows the drawer and resets the form from the pushed details', () => {
      rescheduleDetailsSidebarStatusSubject.next(true);
      expect(component.showRescheduleDetails).toBeTrue();

      const details = { index: 2, reviewDate: '1/1', rescheduleDate: '1/2', reschReason: { OID: 1 }, comments: 'hi' };
      detailsSubject.next(details as any);
      expect(component.rescheduleDetails).toEqual(details as any);
      expect(component.rescheduleForm.get('RescheduleDate').value).toBe('1/2');
    });

    it('resets the form to blank defaults when details lack values', () => {
      rescheduleDetailsSidebarStatusSubject.next(true);
      detailsSubject.next({} as any);
      expect(component.rescheduleForm.get('RescheduleDate').value).toBe('');
      expect(component.rescheduleForm.get('ReschReason').value).toBeNull();
    });

    it('pushes form edits back through requestRescheduleDetailUpdate', () => {
      rescheduleDetailsSidebarStatusSubject.next(true);
      detailsSubject.next({ index: 5 } as any);
      sidebarCommentsServiceMock.requestRescheduleDetailUpdate.calls.reset();

      component.rescheduleForm.get('Comments').setValue('new comment');

      expect(sidebarCommentsServiceMock.requestRescheduleDetailUpdate).toHaveBeenCalledWith({
        index: 5,
        rescheduleDate: '',
        reschReason: null,
        comments: 'new comment',
      });
    });

    it('onRescheduleFieldChange is a no-op when there are no reschedule details', () => {
      component['rescheduleDetails'] = null;
      sidebarCommentsServiceMock.requestRescheduleDetailUpdate.calls.reset();
      component.onRescheduleFieldChange();
      expect(sidebarCommentsServiceMock.requestRescheduleDetailUpdate).not.toHaveBeenCalled();
    });

    it('closeRescheduleDetails sets the sidebar status to false', () => {
      component.closeRescheduleDetails();
      expect(sidebarCommentsServiceMock.setRescheduleDetailsSidebarStatus).toHaveBeenCalledWith(false);
    });
  });

  // ════════════════════════════════════════════
  // Reschedule Review drawer — additional branches
  // ════════════════════════════════════════════
  describe('RESCHEDULE REVIEW DRAWER — additional branches', () => {
    const detailsSubject = new Subject<any>();

    beforeEach(() => {
      sidebarCommentsServiceMock.getRescheduleReviewDetails.and.returnValue(detailsSubject.asObservable());
      component.registerSidebarRescheduleReview();
    });

    afterEach(() => {
      rescheduleReviewSidebarStatusSubject.next(false);
      sidebarCommentsServiceMock.getRescheduleReviewDetails.and.returnValue(EMPTY);
      sidebarCommentsServiceMock.updateRescheduleReviewDraft.calls.reset();
      sidebarCommentsServiceMock.requestRescheduleReviewSave.calls.reset();
      authServiceMock.setSideBarState.calls.reset();
    });

    it('collapses the sidebar container once the drawer that forced it open closes', () => {
      rescheduleReviewSidebarStatusSubject.next(true);
      rescheduleReviewSidebarStatusSubject.next(false);
      expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(false, false);
    });

    it('does not collapse the sidebar on the initial false before anything was opened', () => {
      rescheduleReviewSidebarStatusSubject.next(false);
      expect(authServiceMock.setSideBarState).not.toHaveBeenCalled();
    });

    it('patches ReviewDate from PreviousReviewDate first, falling back to ReviewDate', () => {
      rescheduleReviewSidebarStatusSubject.next(true);
      detailsSubject.next({ PreviousReviewDate: '2/1', ReviewDate: '2/2' } as any);
      expect(component.rescheduleReviewForm.get('ReviewDate').value).toBe('2/1');

      detailsSubject.next({ PreviousReviewDate: null, ReviewDate: '2/2' } as any);
      expect(component.rescheduleReviewForm.get('ReviewDate').value).toBe('2/2');
    });

    it('does not push a draft update when the form is pristine', () => {
      rescheduleReviewSidebarStatusSubject.next(true);
      detailsSubject.next({ index: 1 } as any);
      sidebarCommentsServiceMock.updateRescheduleReviewDraft.calls.reset();
      component.rescheduleReviewForm.patchValue({ RescheduledReason: null }, { emitEvent: false });
      expect(sidebarCommentsServiceMock.updateRescheduleReviewDraft).not.toHaveBeenCalled();
    });

    it('pushes a draft update once the user actually edits the form', () => {
      rescheduleReviewSidebarStatusSubject.next(true);
      detailsSubject.next({ index: 1 } as any);
      sidebarCommentsServiceMock.updateRescheduleReviewDraft.calls.reset();

      const commentsCtrl = component.rescheduleReviewForm.get('Comments');
      commentsCtrl.markAsDirty();
      commentsCtrl.setValue('user typed this');

      expect(sidebarCommentsServiceMock.updateRescheduleReviewDraft).toHaveBeenCalledWith({
        index: 1,
        rescheduleDate: '',
        reschReason: null,
        comments: 'user typed this',
      });
    });

    it('does not push a draft update while the drawer is not shown', () => {
      rescheduleReviewSidebarStatusSubject.next(true);
      detailsSubject.next({ index: 1 } as any);
      rescheduleReviewSidebarStatusSubject.next(false);
      sidebarCommentsServiceMock.updateRescheduleReviewDraft.calls.reset();
      component.rescheduleReviewForm.get('Comments').setValue('late edit');
      expect(sidebarCommentsServiceMock.updateRescheduleReviewDraft).not.toHaveBeenCalled();
    });

    it('rescheduleReviewEmpty is true when every field is blank', () => {
      component.rescheduleReviewForm.reset({ RescheduledDate: null, RescheduledReason: null, Comments: null });
      expect(component.rescheduleReviewEmpty).toBeTrue();
    });

    it('rescheduleReviewEmpty is false once a reason with a real OID is chosen', () => {
      component.rescheduleReviewForm.reset({ RescheduledDate: null, RescheduledReason: { OID: 5 }, Comments: null });
      expect(component.rescheduleReviewEmpty).toBeFalse();
    });

    it('rescheduleReviewEmpty treats an unselected dictionary term (OID 0) as empty', () => {
      component.rescheduleReviewForm.reset({ RescheduledDate: null, RescheduledReason: { OID: 0 }, Comments: '  ' });
      expect(component.rescheduleReviewEmpty).toBeTrue();
    });

    it('closeRescheduleReview collapses a popout instead of the drawer, when popped out', fakeAsync(() => {
      const popoutElem = document.createElement('div');
      mockDocBody.querySelector.and.callFake((selector: string) => (selector === '.side-bar-popout' ? popoutElem : null));
      component.sidebarState = true;
      component.closeRescheduleReview();
      expect(rendererSpies.removeClass).toHaveBeenCalledWith(popoutElem, 'side-bar-popout');
      expect(component.sidebarState).toBeFalse();
      tick(200);
      mockDocBody.querySelector.and.returnValue(null);
    }));

    it('closeRescheduleReview sets the sidebar status to false when not popped out', () => {
      mockDocBody.querySelector.and.returnValue(null);
      component.closeRescheduleReview();
      expect(sidebarCommentsServiceMock.setRescheduleReviewSidebarStatus).toHaveBeenCalledWith(false);
    });

    it('hasRescheduleReviewError / rescheduleReviewValidationError proxy Utilities helpers', () => {
      component.rescheduleReviewSubmittedInvalid = true;
      component.rescheduleReviewForm.get('RescheduledDate').markAsTouched();
      const field = component.rescheduleReviewForm.get('RescheduledDate');
      expect(component.hasRescheduleReviewError(field)).toBe(Utilities.hasError(field, true));
      expect(component.rescheduleReviewValidationError(field, 'Rescheduled date')).toEqual(
        Utilities.validationError(field, 'Rescheduled date', true)
      );
    });

    it('saveRescheduleReview marks the form invalid and does not save when required fields are empty', () => {
      component.rescheduleReviewForm.reset({ RescheduledDate: null, RescheduledReason: null, Comments: null });
      component.saveRescheduleReview();
      expect(component.rescheduleReviewSubmittedInvalid).toBeTrue();
      expect(sidebarCommentsServiceMock.requestRescheduleReviewSave).not.toHaveBeenCalled();
    });

    it('saveRescheduleReview saves and closes when the form is valid', () => {
      rescheduleReviewSidebarStatusSubject.next(true);
      detailsSubject.next({ index: 3 } as any);
      mockDocBody.querySelector.and.returnValue(null);
      component.rescheduleReviewForm.get('RescheduledDate').setValue('12/31/2099');

      component.saveRescheduleReview();

      expect(sidebarCommentsServiceMock.requestRescheduleReviewSave).toHaveBeenCalledWith({
        index: 3,
        rescheduleDate: '12/31/2099',
        reschReason: null,
        comments: '',
      });
      expect(sidebarCommentsServiceMock.setRescheduleReviewSidebarStatus).toHaveBeenCalledWith(false);
    });
  });

  // ════════════════════════════════════════════
  // Assignment Rules drawer
  // ════════════════════════════════════════════
  describe('ASSIGNMENT RULES DRAWER', () => {
    const detailsSubject = new Subject<any>();

    const ruleTerm = (oid: number) => ({ OID: oid, Name: `Rule ${oid}`, Code: `R${oid}` });

    beforeEach(() => {
      // showRuleInfo() triggers a real ChangeDetectorRef.detectChanges() to refresh the popover -
      // stubbed out so this spec never actually renders the component's template (which this suite,
      // unlike the rest of the file, would otherwise be the first to do).
      spyOn(component['sysRuleCdRef'], 'detectChanges');
      sidebarCommentsServiceMock.getAssignmentRulesDetails.and.returnValue(detailsSubject.asObservable());
      component.registerSidebarAssignmentRules();
      assignmentRulesSidebarStatusSubject.next(true);
      detailsSubject.next({
        rules: [
          { AssignOID: 1, Rule: ruleTerm(10), Priority: '1', Active: true },
          { AssignOID: 0, Rule: null, Priority: '', Active: false },
        ],
      } as any);
    });

    afterEach(() => {
      assignmentRulesSidebarStatusSubject.next(false);
      sidebarCommentsServiceMock.getAssignmentRulesDetails.and.returnValue(EMPTY);
      sidebarCommentsServiceMock.requestAssignmentRuleUpdate.calls.reset();
      sidebarCommentsServiceMock.requestAssignmentRuleDelete.calls.reset();
      sidebarCommentsServiceMock.requestAssignmentRuleDeleteSilent.calls.reset();
      sidebarCommentsServiceMock.requestAssignmentRuleAddFromLookup.calls.reset();
      authServiceMock.setSideBarState.calls.reset();
      hcmServiceMock.hCMAssignMethByRulesGetRuleInfo.and.returnValue(EMPTY);
    });

    it('collapses the sidebar container once closed, when it was open', () => {
      assignmentRulesSidebarStatusSubject.next(false);
      expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(false, false);
    });

    it('rebuilds the rules form array from the pushed rules, disabling the saved row’s Rule field', () => {
      expect(component.getRulesControls().length).toBe(2);
      expect(component.rulesFormArray.at(0).get('Rule').disabled).toBeTrue();
      expect(component.rulesFormArray.at(1).get('Rule').disabled).toBeFalse();
    });

    it('flushes flush-all requests from assignmentRuleFlush$', () => {
      spyOn(component, 'flushAllRuleChanges');
      assignmentRuleFlushSubject.next();
      expect(component.flushAllRuleChanges).toHaveBeenCalled();
    });

    it('addAssignmentRule does nothing when the drawer is read-only', () => {
      component.assignmentRulesDetails = { ...component.assignmentRulesDetails, isReadOnly: true } as any;
      component.addAssignmentRule();
      expect(modalServiceMock.show).not.toHaveBeenCalled();
    });

    it('addAssignmentRule opens the dictionary lookup and forwards a non-empty selection', () => {
      const selectedData = [ruleTerm(99)];
      modalServiceMock.show.and.returnValue({
        hide: jasmine.createSpy('hide'),
        content: { selectedData } } as any);
      component.addAssignmentRule();
      modalOnHideSubject.next();
      expect(sidebarCommentsServiceMock.requestAssignmentRuleAddFromLookup).toHaveBeenCalledWith(selectedData as any);
    });

    it('addAssignmentRule ignores an empty selection', () => {
      modalServiceMock.show.and.returnValue({
        hide: jasmine.createSpy('hide'),
        content: { selectedData: [] } } as any);
      component.addAssignmentRule();
      modalOnHideSubject.next();
      expect(sidebarCommentsServiceMock.requestAssignmentRuleAddFromLookup).not.toHaveBeenCalled();
    });

    it('deleteAssignmentRule is a no-op when read-only, otherwise requests the delete', () => {
      component.assignmentRulesDetails = { ...component.assignmentRulesDetails, isReadOnly: true } as any;
      component.deleteAssignmentRule(0);
      expect(sidebarCommentsServiceMock.requestAssignmentRuleDelete).not.toHaveBeenCalled();

      component.assignmentRulesDetails = { ...component.assignmentRulesDetails, isReadOnly: false } as any;
      component.activeRuleMenuIndex = 0;
      component.deleteAssignmentRule(0);
      expect(sidebarCommentsServiceMock.requestAssignmentRuleDelete).toHaveBeenCalledWith(0);
      expect(component.activeRuleMenuIndex).toBeNull();
    });

    it('toggleRuleMenu opens then closes the menu for the same row', () => {
      const btn = document.createElement('button');
      spyOn(btn, 'getBoundingClientRect').and.returnValue({ bottom: 10, right: 20 } as any);
      const event = { stopPropagation: jasmine.createSpy('stopPropagation'), currentTarget: btn } as any;

      component.toggleRuleMenu(0, event);
      expect(component.activeRuleMenuIndex).toBe(0);

      component.toggleRuleMenu(0, event);
      expect(component.activeRuleMenuIndex).toBeNull();
    });

    it('closeRuleMenu clears the active menu', () => {
      component.activeRuleMenuIndex = 1;
      component.closeRuleMenu();
      expect(component.activeRuleMenuIndex).toBeNull();
    });

    it('drag/drop reorders rows and reports each row’s new priority', () => {
      component.onRuleDragStart(0);
      expect(component.dragRuleIndex).toBe(0);

      const dragEvent = { preventDefault: jasmine.createSpy('preventDefault') } as any;
      component.onRuleDragOver(dragEvent, 1);
      expect(dragEvent.preventDefault).toHaveBeenCalled();
      expect(component.dragOverRuleIndex).toBe(1);

      component.onRuleDrop(dragEvent, 1);
      expect(sidebarCommentsServiceMock.requestAssignmentRuleUpdate).toHaveBeenCalled();
      expect(component.dragRuleIndex).toBeNull();
      expect(component.dragOverRuleIndex).toBeNull();

      component.onRuleDragEnd();
      expect(component.dragRuleIndex).toBeNull();
    });

    it('onRuleDrop is a no-op when dropped on its own position or nothing was being dragged', () => {
      sidebarCommentsServiceMock.requestAssignmentRuleUpdate.calls.reset();
      component.dragRuleIndex = null;
      component.onRuleDrop({ preventDefault: () => {} } as any, 0);
      expect(sidebarCommentsServiceMock.requestAssignmentRuleUpdate).not.toHaveBeenCalled();
    });

    it('drag handlers are no-ops while read-only', () => {
      component.assignmentRulesDetails = { ...component.assignmentRulesDetails, isReadOnly: true } as any;
      component.onRuleDragStart(0);
      expect(component.dragRuleIndex).toBeNull();
      const dragEvent = { preventDefault: jasmine.createSpy('preventDefault') } as any;
      component.onRuleDragOver(dragEvent, 0);
      expect(dragEvent.preventDefault).not.toHaveBeenCalled();
      component.onRuleDrop(dragEvent, 0);
      expect(sidebarCommentsServiceMock.requestAssignmentRuleUpdate).not.toHaveBeenCalled();
    });

    it('getRulePriority counts only Active rows, ahead of the inactive placeholder', () => {
      expect(component.getRulePriority(0)).toBe('1');
      expect(component.getRulePriority(1)).toBe('—');
    });

    it('showRuleInfo toggles the tooltip closed when clicking the same row twice', () => {
      component.showRuleInfo(0);
      expect(component.isRuleInfoVisible(0)).toBeTrue();
      component.showRuleInfo(0);
      expect(component.isRuleInfoVisible(0)).toBeFalse();
    });

    it('showRuleInfo returns immediately when the row has no rule chosen', () => {
      component.showRuleInfo(1);
      expect(component.isRuleInfoVisible(1)).toBeTrue();
      expect(component.getRuleInfo(1)).toEqual({ fields: [], message: 'Loading...' });
    });

    it('showRuleInfo fetches and caches rule info on success', () => {
      hcmServiceMock.hCMAssignMethByRulesGetRuleInfo.and.returnValue(
        of({ Field: [{ Prompt: 'Payer', Value: 'Medicare' }, { Prompt: '', Value: 'x' }] })
      );
      component.showRuleInfo(0, { stopPropagation: jasmine.createSpy('stopPropagation') } as any);
      expect(component.getRuleInfo(0).fields).toEqual([
        { label: 'Payer', value: 'Medicare' },
        { label: 'Field 2', value: 'x' },
      ]);
    });

    it('showRuleInfo reports "No information available." when the server returns nothing', () => {
      hcmServiceMock.hCMAssignMethByRulesGetRuleInfo.and.returnValue(of({ Field: [] }));
      component.showRuleInfo(0);
      expect(component.getRuleInfo(0).message).toBe('No information available.');
    });

    it('showRuleInfo caches a failure message on error', () => {
      hcmServiceMock.hCMAssignMethByRulesGetRuleInfo.and.returnValue(
        new Observable((subscriber) => subscriber.error('boom'))
      );
      component.showRuleInfo(0);
      expect(component.getRuleInfo(0).message).toBe('Failed to retrieve rule info.');
    });

    it('onRuleActiveChanged ignores an echoed value matching the row already', () => {
      sidebarCommentsServiceMock.requestAssignmentRuleUpdate.calls.reset();
      component.onRuleActiveChanged(0, true);
      expect(sidebarCommentsServiceMock.requestAssignmentRuleUpdate).not.toHaveBeenCalled();
    });

    it('onRuleActiveChanged accepts a plain boolean toggle', () => {
      component.onRuleActiveChanged(0, false);
      expect(component.rulesFormArray.at(0).get('Active').value).toBeFalse();
      expect(sidebarCommentsServiceMock.requestAssignmentRuleUpdate).toHaveBeenCalled();
    });

    it('onRuleActiveChanged unwraps a custom-event-shaped payload', () => {
      component.onRuleActiveChanged(0, { detail: false });
      expect(component.rulesFormArray.at(0).get('Active').value).toBeFalse();
    });

    it('onRuleActiveChanged coerces any other truthy/falsy payload', () => {
      component.onRuleActiveChanged(0, 0 as any);
      expect(component.rulesFormArray.at(0).get('Active').value).toBeFalse();
    });

    it('onRuleActiveChanged is a no-op while read-only', () => {
      component.assignmentRulesDetails = { ...component.assignmentRulesDetails, isReadOnly: true } as any;
      sidebarCommentsServiceMock.requestAssignmentRuleUpdate.calls.reset();
      component.onRuleActiveChanged(0, false);
      expect(sidebarCommentsServiceMock.requestAssignmentRuleUpdate).not.toHaveBeenCalled();
    });

    it('flushAllRuleChanges drops empty unsaved rows and republishes the rest', () => {
      component.flushAllRuleChanges();
      expect(component.ruleSaveAttempted).toBeTrue();
      expect(sidebarCommentsServiceMock.requestAssignmentRuleDeleteSilent).toHaveBeenCalledWith(1);
      expect(component.getRulesControls().length).toBe(1);
      expect(sidebarCommentsServiceMock.requestAssignmentRuleUpdate).toHaveBeenCalled();
    });

    it('closeAssignmentRules collapses a popout instead of closing the drawer', fakeAsync(() => {
      const popoutElem = document.createElement('div');
      mockDocBody.querySelector.and.callFake((selector: string) => (selector === '.side-bar-popout' ? popoutElem : null));
      component.closeAssignmentRules();
      expect(rendererSpies.removeClass).toHaveBeenCalledWith(popoutElem, 'side-bar-popout');
      tick(200);
      mockDocBody.querySelector.and.returnValue(null);
    }));

    it('closeAssignmentRules sets the sidebar status to false when not popped out', () => {
      mockDocBody.querySelector.and.returnValue(null);
      component.closeAssignmentRules();
      expect(sidebarCommentsServiceMock.setAssignmentRulesSidebarStatus).toHaveBeenCalledWith(false);
    });

    it('ruleRowValidator flags a saved row that lost its rule, and an unsaved row missing one', () => {
      const savedEmpty = new FormBuilder().group({ AssignOID: [1], Rule: [null] });
      expect(component['ruleRowValidator'](savedEmpty)).toEqual({ savedRowEmpty: true });

      const incomplete = new FormBuilder().group({ AssignOID: [0], Rule: [null] });
      expect(component['ruleRowValidator'](incomplete)).toEqual({ ruleRowIncomplete: true });

      const complete = new FormBuilder().group({ AssignOID: [0], Rule: [ruleTerm(1)] });
      expect(component['ruleRowValidator'](complete)).toBeNull();
    });
  });

  // ════════════════════════════════════════════
  // Facility Assignment drawer — getters & close
  // ════════════════════════════════════════════
  describe('FACILITY ASSIGNMENT DRAWER — getters & close', () => {
    beforeEach(() => {
      component.registerSidebarFacilityAssignment();
      facilityAssignmentSidebarStatusSubject.next(true);
      component.facilityAssignmentDetails = {
        index: 0,
        facilityOID: 77,
        facilityName: 'Hospital',
        numberOfAssignVars: 2,
        firstAssignment: 1,
        secondAssignment: 2,
        assignmentOptions: [
          { key: 1, text: 'Location' },
          { key: 2, text: 'Attending Physician' },
        ],
      } as any;
      component.facilityAssignBy = 2;
      component.facilityFirstAssignment = 1;
      component.facilitySecondAssignment = 2;
    });

    afterEach(() => {
      facilityAssignmentSidebarStatusSubject.next(false);
      authServiceMock.setSideBarState.calls.reset();
    });

    it('facilityAssignmentOptions reads straight off the pushed details', () => {
      expect(component.facilityAssignmentOptions.length).toBe(2);
    });

    it('facilitySecondAssignmentOptions excludes whatever is picked first', () => {
      expect(component.facilitySecondAssignmentOptions.map((o) => o.key)).toEqual([2]);
    });

    it('facilityAssignmentKey / facilitySecondAssignmentOptionsKey identify the open facility/first field', () => {
      expect(component.facilityAssignmentKey).toEqual(['77']);
      expect(component.facilitySecondAssignmentOptionsKey).toEqual(['1']);
    });

    it('facilityAssignmentDuplicate is true only when both fields collide on two-field mode', () => {
      component.facilitySecondAssignment = 1;
      expect(component.facilityAssignmentDuplicate).toBeTrue();
      component.facilityAssignBy = 1;
      expect(component.facilityAssignmentDuplicate).toBeFalse();
    });

    it('facilityFirstAssignmentError reports Required only once touched and still empty', () => {
      component.facilityFirstAssignment = null;
      expect(component.facilityFirstAssignmentError).toBe('');
      component.onFacilityFirstAssignmentBlur();
      expect(component.facilityFirstAssignmentError).toBe('Required');
    });

    it('onFacilityAssignmentFieldChange ignores an echoed value and applies a real pick', () => {
      sidebarCommentsServiceMock.requestFacilityAssignmentUpdate.calls.reset();
      component.onFacilityAssignmentFieldChange(1, 1);
      expect(sidebarCommentsServiceMock.requestFacilityAssignmentUpdate).not.toHaveBeenCalled();

      component.onFacilityAssignmentFieldChange(1, 3);
      expect(component.facilityFirstAssignment).toBe(3);
      expect(sidebarCommentsServiceMock.requestFacilityAssignmentUpdate).toHaveBeenCalled();
    });

    it('onFacilityAssignmentFieldChange drops a colliding second field when first takes its value', () => {
      component.onFacilityAssignmentFieldChange(1, 2);
      expect(component.facilitySecondAssignment).toBeNull();
    });

    it('onFacilityAssignmentFieldChange updates the second field directly', () => {
      component.onFacilityAssignmentFieldChange(2, 5);
      expect(component.facilitySecondAssignment).toBe(5);
    });

    it('closeFacilityAssignment collapses a popout instead of closing the drawer', fakeAsync(() => {
      const popoutElem = document.createElement('div');
      mockDocBody.querySelector.and.callFake((selector: string) => (selector === '.side-bar-popout' ? popoutElem : null));
      component.closeFacilityAssignment();
      expect(rendererSpies.removeClass).toHaveBeenCalledWith(popoutElem, 'side-bar-popout');
      tick(200);
      mockDocBody.querySelector.and.returnValue(null);
    }));

    it('closeFacilityAssignment sets the sidebar status to false when not popped out', () => {
      mockDocBody.querySelector.and.returnValue(null);
      component.closeFacilityAssignment();
      expect(sidebarCommentsServiceMock.setFacilityAssignmentSidebarStatus).toHaveBeenCalledWith(false);
    });
  });

  // ════════════════════════════════════════════
  // Work Assignment drawer — navigation, tree and Add Values
  // ════════════════════════════════════════════
  describe('WORK ASSIGNMENT DRAWER — navigation, tree & add values', () => {
    const waDetailsSubject = new Subject<any>();

    const baseDetails = (overrides: any = {}) => ({
      employeeOID: 1,
      facilityOID: 10,
      view: 'rules',
      fields: [
        { level: 1, prompt: 'Location', isDict: true, dictionary: 'Location_5' },
        { level: 2, prompt: 'Attending Physician', isDict: true, dictionary: 'AdmittingPhysician_101' },
      ],
      nodes: [
        { term: { OID: 100, Name: 'East Wing' }, children: [{ term: { OID: 200, Name: 'Dr. Smith' }, children: [] }] },
      ],
      facilities: [{ facilityOID: 10, name: 'Facility 10', rules: [{ index: 0, active: true, assignOID: 55 }] }],
      ...overrides,
    });

    beforeEach(() => {
      sidebarCommentsServiceMock.getWorkAssignmentDetails.and.returnValue(waDetailsSubject.asObservable());
      component.registerSidebarWorkAssignment();
      workAssignmentSidebarStatusSubject.next(true);
    });

    afterEach(() => {
      workAssignmentSidebarStatusSubject.next(false);
      sidebarCommentsServiceMock.getWorkAssignmentDetails.and.returnValue(EMPTY);
      sidebarCommentsServiceMock.requestWorkAssignmentNavigate.calls.reset();
      sidebarCommentsServiceMock.requestWorkAssignmentNodesChange.calls.reset();
      modalServiceMock.show.calls.reset();
      hcmServiceMock.hCMAssignWorkByRulesValidate.and.returnValue(of(''));
      hcmServiceMock.hCMStaffAssignValid.and.returnValue(of(''));
      coreServiceMock.getSiteParameter.and.returnValue(of(''));
      hcmServiceMock.hCMAssignWorkByRulesValidate.calls.reset();
      hcmServiceMock.hCMStaffAssignValid.calls.reset();
      coreServiceMock.getSiteParameter.calls.reset();
    });

    it('workAssignmentFacility / workAssignmentRule resolve against the open facility and rule index', () => {
      waDetailsSubject.next(baseDetails({ ruleIndex: 0 }));
      expect(component.workAssignmentFacility?.facilityOID).toBe(10);
      expect(component.workAssignmentRule?.assignOID).toBe(55);
    });

    it('workAssignmentFacility is null without an open facility, workAssignmentRule null without a rule index', () => {
      waDetailsSubject.next(baseDetails({ facilityOID: null, ruleIndex: null }));
      expect(component.workAssignmentFacility).toBeNull();
      expect(component.workAssignmentRule).toBeNull();
    });

    it('workAssignmentRootPrompt reads the first field prompt', () => {
      waDetailsSubject.next(baseDetails());
      expect(component.workAssignmentRootPrompt).toBe('Location');
    });

    it('workAssignmentTreeGroups flattens the node tree depth-first into cards', () => {
      waDetailsSubject.next(baseDetails());
      const groups = component.workAssignmentTreeGroups;
      expect(groups.length).toBe(1);
      expect(groups[0].rows.map((r) => r.name)).toEqual(['East Wing', 'Dr. Smith']);
      expect(groups[0].rows[0].removable).toBeTrue();
    });

    it('openWorkAssignmentFacility / backToWorkAssignmentFacilities / backToWorkAssignmentRules navigate', () => {
      waDetailsSubject.next(baseDetails());
      component.openWorkAssignmentFacility(10);
      expect(sidebarCommentsServiceMock.requestWorkAssignmentNavigate).toHaveBeenCalledWith({ view: 'rules', facilityOID: 10 });

      component.backToWorkAssignmentFacilities();
      expect(sidebarCommentsServiceMock.requestWorkAssignmentNavigate).toHaveBeenCalledWith({ view: 'facilities' });

      component.backToWorkAssignmentRules();
      expect(sidebarCommentsServiceMock.requestWorkAssignmentNavigate).toHaveBeenCalledWith({ view: 'rules', facilityOID: 10 });
    });

    it('openWorkAssignmentRule ignores an inactive rule and navigates for an active one', () => {
      waDetailsSubject.next(baseDetails());
      component.openWorkAssignmentRule({ index: 0, active: false } as any);
      expect(sidebarCommentsServiceMock.requestWorkAssignmentNavigate).not.toHaveBeenCalled();

      component.openWorkAssignmentRule({ index: 0, active: true } as any);
      expect(sidebarCommentsServiceMock.requestWorkAssignmentNavigate).toHaveBeenCalledWith({
        view: 'rule',
        facilityOID: 10,
        ruleIndex: 0,
      });
    });

    it('removeWorkAssignmentNode removes the targeted node and republishes the tree', () => {
      waDetailsSubject.next(baseDetails());
      component.removeWorkAssignmentNode('0');
      expect(sidebarCommentsServiceMock.requestWorkAssignmentNodesChange).toHaveBeenCalled();
    });

    it('removeWorkAssignmentNode is a no-op when read-only or the path cannot be found', () => {
      waDetailsSubject.next(baseDetails({ isReadOnly: true }));
      component.removeWorkAssignmentNode('0');
      expect(sidebarCommentsServiceMock.requestWorkAssignmentNodesChange).not.toHaveBeenCalled();

      waDetailsSubject.next(baseDetails());
      component.removeWorkAssignmentNode('9');
      expect(sidebarCommentsServiceMock.requestWorkAssignmentNodesChange).not.toHaveBeenCalled();
    });

    it('closeWorkAssignment collapses a popout instead of closing the drawer', fakeAsync(() => {
      const popoutElem = document.createElement('div');
      mockDocBody.querySelector.and.callFake((selector: string) => (selector === '.side-bar-popout' ? popoutElem : null));
      component.closeWorkAssignment();
      expect(rendererSpies.removeClass).toHaveBeenCalledWith(popoutElem, 'side-bar-popout');
      tick(200);
      mockDocBody.querySelector.and.returnValue(null);
    }));

    it('closeWorkAssignment sets the sidebar status to false when not popped out', () => {
      mockDocBody.querySelector.and.returnValue(null);
      component.closeWorkAssignment();
      expect(sidebarCommentsServiceMock.setWorkAssignmentSidebarStatus).toHaveBeenCalledWith(false);
    });

    describe('addWorkAssignmentValues', () => {
      beforeEach(() => {
        mockDocBody.querySelector.and.returnValue(null);
      });

      it('is a no-op while read-only', () => {
        waDetailsSubject.next(baseDetails({ isReadOnly: true }));
        component.addWorkAssignmentValues(null);
        expect(modalServiceMock.show).not.toHaveBeenCalled();
      });

      it('does nothing when there is no field defined at the requested level', () => {
        waDetailsSubject.next(baseDetails({ fields: [] }));
        component.addWorkAssignmentValues(null);
        expect(modalServiceMock.show).not.toHaveBeenCalled();
      });

      it('shows an "unable to add values" toast when the dictionary cannot be resolved', () => {
        waDetailsSubject.next(baseDetails({ fields: [{ level: 1, prompt: 'Mystery Field', isDict: true, dictionary: null }] }));
        component.addWorkAssignmentValues(null);
        expect(toastrServiceMock.error).toHaveBeenCalled();
        expect(modalServiceMock.show).not.toHaveBeenCalled();
      });

      it('shows a non-dictionary-specific toast when the field is not dictionary-backed', () => {
        waDetailsSubject.next(baseDetails({ fields: [{ level: 1, prompt: 'Free Text', isDict: false, dictionary: null }] }));
        component.addWorkAssignmentValues(null);
        expect(toastrServiceMock.error).toHaveBeenCalledWith(
          'Free Text is not picked from a dictionary, so its values cannot be looked up.',
          'Unable to add values'
        );
      });

      it('opens the picker at the root and commits directly for a non-root parent path', () => {
        waDetailsSubject.next(baseDetails());
        component.addWorkAssignmentValues('0');
        expect(modalServiceMock.show).toHaveBeenCalled();

        modalServiceMock.show.and.returnValue({
        hide: jasmine.createSpy('hide'),
        content: { selectedChain: [{ OID: 300, Name: 'Dr. Jones', Code: '' }] },
        } as any);
        component.addWorkAssignmentValues('0');
        modalOnHideSubject.next();
        expect(sidebarCommentsServiceMock.requestWorkAssignmentNodesChange).toHaveBeenCalled();
      });

      it('does nothing on hide when no chain was picked', () => {
        waDetailsSubject.next(baseDetails());
        modalServiceMock.show.and.returnValue({
        hide: jasmine.createSpy('hide'),
        content: { selectedChain: [] } } as any);
        component.addWorkAssignmentValues('0');
        modalOnHideSubject.next();
        expect(sidebarCommentsServiceMock.requestWorkAssignmentNodesChange).not.toHaveBeenCalled();
      });

      it('returns without committing when the parent path cannot be resolved', () => {
        waDetailsSubject.next(baseDetails());
        modalServiceMock.show.and.returnValue({
        hide: jasmine.createSpy('hide'),
        content: { selectedChain: [{ OID: 1, Name: 'x', Code: '' }] } } as any);
        component.addWorkAssignmentValues('9');
        modalOnHideSubject.next();
        expect(sidebarCommentsServiceMock.requestWorkAssignmentNodesChange).not.toHaveBeenCalled();
      });

      it('validates the primary value at the root before committing', fakeAsync(() => {
        waDetailsSubject.next(baseDetails({ ruleIndex: 0 }));
        coreServiceMock.getSiteParameter.and.returnValue(of('N'));
        hcmServiceMock.hCMStaffAssignValid.and.returnValue(of(''));
        modalServiceMock.show.and.returnValue({
        hide: jasmine.createSpy('hide'),
        content: { selectedChain: [{ OID: 400, Name: 'West Wing', Code: '' }] },
        } as any);

        component.addWorkAssignmentValues(null);
        modalOnHideSubject.next();
        tick();

        expect(sidebarCommentsServiceMock.requestWorkAssignmentNodesChange).toHaveBeenCalled();
      }));

      it('reports a conflict instead of committing when the primary value is already assigned', fakeAsync(() => {
        waDetailsSubject.next(baseDetails());
        coreServiceMock.getSiteParameter.and.returnValue(of('N'));
        hcmServiceMock.hCMStaffAssignValid.and.returnValue(of('Already assigned to Jane Doe'));
        modalServiceMock.show.and.returnValue({
        hide: jasmine.createSpy('hide'),
        content: { selectedChain: [{ OID: 400, Name: 'West Wing', Code: '' }] },
        } as any);

        component.addWorkAssignmentValues(null);
        modalOnHideSubject.next();
        tick();

        expect(toastNotificationServiceMock.ErrorToast).toHaveBeenCalledWith('Unable to add value', 'Already assigned to Jane Doe');
        expect(sidebarCommentsServiceMock.requestWorkAssignmentNodesChange).not.toHaveBeenCalled();
      }));

      it('surfaces a toast when the validation call itself fails', fakeAsync(() => {
        waDetailsSubject.next(baseDetails());
        coreServiceMock.getSiteParameter.and.returnValue(of('N'));
        hcmServiceMock.hCMStaffAssignValid.and.returnValue(new Observable((subscriber) => subscriber.error('network down')));
        modalServiceMock.show.and.returnValue({
        hide: jasmine.createSpy('hide'),
        content: { selectedChain: [{ OID: 400, Name: 'West Wing', Code: '' }] },
        } as any);

        component.addWorkAssignmentValues(null);
        modalOnHideSubject.next();
        tick();

        expect(toastNotificationServiceMock.ErrorToast).toHaveBeenCalled();
        expect(sidebarCommentsServiceMock.requestWorkAssignmentNodesChange).not.toHaveBeenCalled();
      }));

      it('routes through the rule-based validator when the site parameter is Y and a rule is open', fakeAsync(() => {
        waDetailsSubject.next(baseDetails({ ruleIndex: 0 }));
        coreServiceMock.getSiteParameter.and.returnValue(of('Y'));
        hcmServiceMock.hCMAssignWorkByRulesValidate.and.returnValue(of(''));
        modalServiceMock.show.and.returnValue({
        hide: jasmine.createSpy('hide'),
        content: { selectedChain: [{ OID: 400, Name: 'West Wing', Code: '' }] },
        } as any);

        component.addWorkAssignmentValues(null);
        modalOnHideSubject.next();
        tick();

        expect(hcmServiceMock.hCMAssignWorkByRulesValidate).toHaveBeenCalled();
        expect(sidebarCommentsServiceMock.requestWorkAssignmentNodesChange).toHaveBeenCalled();
      }));

      it('skips validation entirely when employee/facility/primary are missing', fakeAsync(() => {
        waDetailsSubject.next(baseDetails({ employeeOID: null }));
        modalServiceMock.show.and.returnValue({
        hide: jasmine.createSpy('hide'),
        content: { selectedChain: [{ OID: 400, Name: 'West Wing', Code: '' }] },
        } as any);

        component.addWorkAssignmentValues(null);
        modalOnHideSubject.next();
        tick();

        expect(coreServiceMock.getSiteParameter).not.toHaveBeenCalled();
        expect(sidebarCommentsServiceMock.requestWorkAssignmentNodesChange).toHaveBeenCalled();
      }));
    });
  });

  // ════════════════════════════════════════════
  // Comments Template Definition drawer — popout close
  // ════════════════════════════════════════════
  describe('COMMENTS TEMPLATE DRAWER — close', () => {
    afterEach(() => {
      mockDocBody.querySelector.and.returnValue(null);
    });

    it('resets popout state when the drawer closes while popped out', () => {
      const popoutElem = document.createElement('div');
      mockDocBody.querySelector.and.returnValue(popoutElem);
      component.registerSidebarCommentTemplate();
      component.sidebarState = true;

      commentTemplateSidebarStatusSubject.next(false);

      expect(rendererSpies.removeClass).toHaveBeenCalledWith(popoutElem, 'side-bar-popout');
      expect(component.sidebarState).toBeFalse();
      commentTemplateSidebarStatusSubject.next(false);
    });

    it('closeCommentTemplate collapses a popout instead of closing the drawer', fakeAsync(() => {
      const popoutElem = document.createElement('div');
      mockDocBody.querySelector.and.callFake((selector: string) => (selector === '.side-bar-popout' ? popoutElem : null));
      component.closeCommentTemplate();
      expect(rendererSpies.removeClass).toHaveBeenCalledWith(popoutElem, 'side-bar-popout');
      tick(200);
      mockDocBody.querySelector.and.returnValue(null);
    }));

    it('closeCommentTemplate sets the sidebar status to false when not popped out', () => {
      mockDocBody.querySelector.and.returnValue(null);
      component.closeCommentTemplate();
      expect(sidebarCommentsServiceMock.setCommentTemplateSidebarStatus).toHaveBeenCalledWith(false);
    });
  });

  // ════════════════════════════════════════════
  // getRNState — isAllUnselected branch
  // ════════════════════════════════════════════
  describe('getRNState — additional branch', () => {
    it('returns false when every note is unselected', () => {
      spyOn(component, 'getReminderNotes').and.returnValue({
        Notes: [
          { OID: 1, UserOID: 1, Subject: 'A', Message: '', CreationDateTime: '', CreationDate: '', CreationTime: '', Select: false },
          { OID: 2, UserOID: 1, Subject: 'B', Message: '', CreationDateTime: '', CreationDate: '', CreationTime: '', Select: false },
        ],
      } as any);
      expect(component.getRNState()).toBeFalse();
    });
  });

  // ════════════════════════════════════════════
  // AddEditReminderNote — small-viewport branch
  // ════════════════════════════════════════════
  describe('AddEditReminderNote — small viewport', () => {
    it('emits sidebarTogglerClicked(false) on a narrow window', () => {
      component['windowWidth'] = 500;
      spyOn(component.sidebarTogglerClicked, 'emit');
      component.AddEditReminderNote(2);
      expect(component.sidebarTogglerClicked.emit).toHaveBeenCalledWith(false);
    });
  });
});