import { NO_ERRORS_SCHEMA, ChangeDetectorRef } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ToastrService } from 'ngx-toastr';
import { BehaviorSubject, of, Subject } from 'rxjs';
import { MidasAuthType } from 'projects/cm-midas-api';
import { AuthenticationService, OpenitemsService, HomeService, LogoutReason } from 'src/cm-services/public-api';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { LocalStorageService } from 'src/cm-services/core/local-storage.service';
import { MenuService } from 'src/cm-services/core/menu.service';
import { RdeService } from 'src/cm-services/core/rde.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { DesktopIconService, HostOS } from 'src/cm-integration/service/desktop-icon.service';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { IndexDbService } from 'src/cm-form-definition/form-definition/formdefinition/service/index-db.service';
import { RemindernoteService } from 'src/cm-services/app/remindernote.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { DashboardService } from 'src/cm-services/app/dashboard.service';
import { Utilities } from 'src/cm-core/classes/utilities';
import { HeaderComponent } from './header.component';
import * as testData from '../../test-data/variables';

describe('HeaderComponent', () => {
  let component: HeaderComponent;
  let fixture: ComponentFixture<HeaderComponent>;

  const integrationTokenSubject = new BehaviorSubject<string>('');
  const remainingTimeSubject = new BehaviorSubject<string>('');
  const sideBarVisibilitySubject = new Subject<void>();
  const commentSidebarSubject = new BehaviorSubject<boolean>(false);
  const documentSidebarSubject = new BehaviorSubject<boolean>(false);
  const dashboardSidebarSubject = new BehaviorSubject<boolean>(false);
  const onHiddenSubject = new Subject<any>();

  const authServiceMock = {
    getUser: jasmine.createSpy('getUser').and.returnValue(testData.midasUser),
    getAuthType: jasmine.createSpy('getAuthType').and.returnValue(of(MidasAuthType.CMU)),
    getPasswordInfo: jasmine.createSpy('getPasswordInfo').and.returnValue(of({})),
    hasFunctionOrWorklistFunctionSecurity: jasmine.createSpy('hasFunctionOrWorklistFunctionSecurity').and.returnValue(false),
    isAppModeCM: jasmine.createSpy('isAppModeCM').and.returnValue(true),
    getSideBarState: jasmine.createSpy('getSideBarState').and.returnValue(false),
    generateToken: jasmine.createSpy('generateToken'),
    clearToken: jasmine.createSpy('clearToken'),
    logout: jasmine.createSpy('logout'),
    logoutCheck: jasmine.createSpy('logoutCheck'),
    loggingOut: false,
    integrationToken$: integrationTokenSubject.asObservable(),
    sideBarVisibilityChanged: sideBarVisibilitySubject.asObservable(),
    Config: { DisableDesktopIntegration: false },
  };

  const rdeServiceMock = {
    remainingTime: remainingTimeSubject.asObservable(),
    isReady: of(true),
    rdeAccess: true,
    formPreviewMode: false,
  };

  const homeServiceMock = {
    activeIcon: '',
    sidebarRSSFeedOn: false,
    getNotificationIndicator: jasmine.createSpy('getNotificationIndicator').and.returnValue(false),
  };

  const modalServiceMock = {
    show: jasmine.createSpy('show').and.returnValue({ content: { formclosed: false }, hide: jasmine.createSpy('hide') }),
    onHidden: onHiddenSubject.asObservable(),
  };

  const openItemsServiceMock = {
    getDirtyItemsCount: jasmine.createSpy('getDirtyItemsCount').and.returnValue(0),
    closeAllPills: jasmine.createSpy('closeAllPills'),
  };

  const toastrMock = {};

  const routerMock = {
    navigate: jasmine.createSpy('navigate'),
  };

  const menuUpdatedSubject = new Subject<void>();

  const menuServiceMock = {
    securityFilterMenus: jasmine.createSpy('securityFilterMenus'),
    getMegaMenuItems: jasmine.createSpy('getMegaMenuItems').and.returnValue([]),
    getMegaMenuSMItems: jasmine.createSpy('getMegaMenuSMItems').and.returnValue([]),
    menuUpdated$: menuUpdatedSubject.asObservable(),
  };

  const commonPropertiesMock = {
    getShowFavorites: jasmine.createSpy('getShowFavorites').and.returnValue(false),
    getShowReminderNotes: jasmine.createSpy('getShowReminderNotes').and.returnValue(false),
  };

  const helpServiceMock = {
    loadHelpDocument: jasmine.createSpy('loadHelpDocument'),
  };

  const desktopIconServiceMock = {
    getOS: jasmine.createSpy('getOS').and.returnValue(HostOS.Windows),
  };

  const localStorageMock = {};

  const cdMock = {
    detectChanges: jasmine.createSpy('detectChanges'),
  };

  const formDefinitionServiceMock = {
    triggerClassToggleFav: jasmine.createSpy('triggerClassToggleFav'),
  };

  const indexDbServiceMock = {
    deleteAllDataBase: jasmine.createSpy('deleteAllDataBase'),
  };

  const reminderServiceMock = {
    isChangePassVar: false,
  };

  const toastNotificationServiceMock = {
    genericToast: jasmine.createSpy('genericToast'),
  };

  const sidebarCommentServiceMock = {
    getCommentSidebarStatus: jasmine.createSpy('getCommentSidebarStatus').and.returnValue(commentSidebarSubject.asObservable()),
    getDocumentSidebarStatus: jasmine.createSpy('getDocumentSidebarStatus').and.returnValue(documentSidebarSubject.asObservable()),
    setCommentSidebarStatus: jasmine.createSpy('setCommentSidebarStatus'),
    setDocumentSidebarStatus: jasmine.createSpy('setDocumentSidebarStatus'),
    isInterQualCommentInvalid: jasmine.createSpy('isInterQualCommentInvalid').and.returnValue(false),
    isSmarTrackDefinitionSettingsBlocked: jasmine.createSpy('isSmarTrackDefinitionSettingsBlocked').and.returnValue(false),
    requestSmarTrackDefinitionAction: jasmine.createSpy('requestSmarTrackDefinitionAction'),
    setReassignedReviewsSidebarStatus: jasmine.createSpy('setReassignedReviewsSidebarStatus'),
    setAssignmentRulesSidebarStatus: jasmine.createSpy('setAssignmentRulesSidebarStatus'),
    setSysRuleFunctionsSidebarStatus: jasmine.createSpy('setSysRuleFunctionsSidebarStatus'),
    setWorkAssignmentSidebarStatus: jasmine.createSpy('setWorkAssignmentSidebarStatus'),
  };

  const dashboardServiceMock = {
    getDashboardSidebarStatus: jasmine.createSpy('getDashboardSidebarStatus').and.returnValue(dashboardSidebarSubject.asObservable()),
    setDashboardSidebarStatus: jasmine.createSpy('setDashboardSidebarStatus'),
  };

  beforeEach(async () => {
    // Reset subjects
    integrationTokenSubject.next('');
    remainingTimeSubject.next('');
    commentSidebarSubject.next(false);
    documentSidebarSubject.next(false);
    dashboardSidebarSubject.next(false);

    // Reset spies
    authServiceMock.getUser.calls.reset();
    authServiceMock.getUser.and.returnValue(testData.midasUser);
    authServiceMock.getAuthType.calls.reset();
    authServiceMock.getAuthType.and.returnValue(of(MidasAuthType.CMU));
    authServiceMock.getPasswordInfo.calls.reset();
    authServiceMock.getPasswordInfo.and.returnValue(of({}));
    authServiceMock.hasFunctionOrWorklistFunctionSecurity.calls.reset();
    authServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
    authServiceMock.isAppModeCM.calls.reset();
    authServiceMock.isAppModeCM.and.returnValue(true);
    authServiceMock.getSideBarState.calls.reset();
    authServiceMock.getSideBarState.and.returnValue(false);
    authServiceMock.generateToken.calls.reset();
    authServiceMock.clearToken.calls.reset();
    authServiceMock.logout.calls.reset();
    authServiceMock.logoutCheck.calls.reset();
    authServiceMock.loggingOut = false;
    openItemsServiceMock.getDirtyItemsCount.calls.reset();
    openItemsServiceMock.getDirtyItemsCount.and.returnValue(0);
    openItemsServiceMock.closeAllPills.calls.reset();
    modalServiceMock.show.calls.reset();
    modalServiceMock.show.and.returnValue({ content: { formclosed: false }, hide: jasmine.createSpy('hide') });
    routerMock.navigate.calls.reset();
    menuServiceMock.securityFilterMenus.calls.reset();
    menuServiceMock.getMegaMenuItems.calls.reset();
    menuServiceMock.getMegaMenuItems.and.returnValue([]);
    menuServiceMock.getMegaMenuSMItems.calls.reset();
    menuServiceMock.getMegaMenuSMItems.and.returnValue([]);
    commonPropertiesMock.getShowFavorites.calls.reset();
    commonPropertiesMock.getShowFavorites.and.returnValue(false);
    commonPropertiesMock.getShowReminderNotes.calls.reset();
    commonPropertiesMock.getShowReminderNotes.and.returnValue(false);
    helpServiceMock.loadHelpDocument.calls.reset();
    cdMock.detectChanges.calls.reset();
    formDefinitionServiceMock.triggerClassToggleFav.calls.reset();
    indexDbServiceMock.deleteAllDataBase.calls.reset();
    toastNotificationServiceMock.genericToast.calls.reset();
    sidebarCommentServiceMock.setCommentSidebarStatus.calls.reset();
    sidebarCommentServiceMock.setDocumentSidebarStatus.calls.reset();
    dashboardServiceMock.setDashboardSidebarStatus.calls.reset();
    homeServiceMock.activeIcon = '';
    homeServiceMock.sidebarRSSFeedOn = false;
    reminderServiceMock.isChangePassVar = false;

    await TestBed.configureTestingModule({
      declarations: [HeaderComponent],
      providers: [
        { provide: AuthenticationService, useValue: authServiceMock },
        { provide: RdeService, useValue: rdeServiceMock },
        { provide: HomeService, useValue: homeServiceMock },
        { provide: BsModalService, useValue: modalServiceMock },
        { provide: OpenitemsService, useValue: openItemsServiceMock },
        { provide: ToastrService, useValue: toastrMock },
        { provide: Router, useValue: routerMock },
        { provide: MenuService, useValue: menuServiceMock },
        { provide: CommonPropertiesService, useValue: commonPropertiesMock },
        { provide: HelpService, useValue: helpServiceMock },
        { provide: DesktopIconService, useValue: desktopIconServiceMock },
        { provide: LocalStorageService, useValue: localStorageMock },
        { provide: ChangeDetectorRef, useValue: cdMock },
        { provide: FormDefinitionService, useValue: formDefinitionServiceMock },
        { provide: IndexDbService, useValue: indexDbServiceMock },
        { provide: RemindernoteService, useValue: reminderServiceMock },
        { provide: ToastNotificationService, useValue: toastNotificationServiceMock },
        { provide: SidebarCommentsService, useValue: sidebarCommentServiceMock },
        { provide: DashboardService, useValue: dashboardServiceMock },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(HeaderComponent);
    component = fixture.componentInstance;
  });

  describe('INITIAL STATE', () => {
    it('should create the component', () => {
      expect(component).toBeTruthy();
    });

    it('should have default property values', () => {
      expect(component.timeoutDisplay).toBeUndefined();
      expect(component.homePageMaintenanceAccess).toBeFalse();
      expect(component.sidebarCommentOn).toBeFalse();
      expect(component.sidebarDocument).toBeFalse();
      expect(component.sidebarDashboardsOn).toBeFalse();
    });
  });

  describe('@Output BINDINGS', () => {
    it('should have sidebarTogglerClicked EventEmitter', () => {
      expect(component.sidebarTogglerClicked).toBeTruthy();
    });
  });

  describe('ngOnInit', () => {
    it('should get user from authenticationService', () => {
      component.ngOnInit();
      expect(authServiceMock.getUser).toHaveBeenCalled();
    });

    it('should call deleteAllDataBase on indexDbService', () => {
      component.ngOnInit();
      expect(indexDbServiceMock.deleteAllDataBase).toHaveBeenCalled();
    });

    it('should call setMenuItems (securityFilterMenus, getMegaMenuItems)', () => {
      component.ngOnInit();
      expect(menuServiceMock.securityFilterMenus).toHaveBeenCalled();
      expect(menuServiceMock.getMegaMenuItems).toHaveBeenCalled();
      expect(menuServiceMock.getMegaMenuSMItems).toHaveBeenCalled();
    });

    it('should set showChangePassword to true when authType is CMU and AllowPasswordChange is true', () => {
      authServiceMock.getAuthType.and.returnValue(of(MidasAuthType.CMU));
      authServiceMock.getUser.and.returnValue({ ...testData.midasUser, AllowPasswordChange: true });
      component.ngOnInit();
      expect(component['showChangePassword']).toBeTrue();
    });

    it('should set showChangePassword to false when authType is not CMU', () => {
      authServiceMock.getAuthType.and.returnValue(of(MidasAuthType.AD));
      authServiceMock.getUser.and.returnValue({ ...testData.midasUser, AllowPasswordChange: true });
      component.ngOnInit();
      expect(component['showChangePassword']).toBeFalse();
    });

    it('should show Change Password for a password (cmuser) login on an EUM site but not for an EUM (ssouser) login', () => {
      authServiceMock.getAuthType.and.returnValue(of(MidasAuthType.EUM));
      authServiceMock.getUser.and.returnValue({ ...testData.midasUser, AllowPasswordChange: true });
      sessionStorage.setItem('userType', 'cmuser');
      component.ngOnInit();
      expect(component['showChangePassword']).toBeTrue();
      sessionStorage.setItem('userType', 'ssouser');
      component.ngOnInit();
      expect(component['showChangePassword']).toBeFalse();
      sessionStorage.removeItem('userType');
    });

    it('should keep Change Password hidden on a SAML SSO site even for a cmuser login', () => {
      authServiceMock.getAuthType.and.returnValue(of(MidasAuthType.SSO));
      authServiceMock.getUser.and.returnValue({ ...testData.midasUser, AllowPasswordChange: true });
      sessionStorage.setItem('userType', 'cmuser');
      component.ngOnInit();
      expect(component['showChangePassword']).toBeFalse();
      sessionStorage.removeItem('userType');
    });

    it('should set showChangePassword to false when authType is CMU but AllowPasswordChange is false', () => {
      authServiceMock.getAuthType.and.returnValue(of(MidasAuthType.CMU));
      authServiceMock.getUser.and.returnValue({ ...testData.midasUser, AllowPasswordChange: false });
      component.ngOnInit();
      expect(component['showChangePassword']).toBeFalse();
    });

    it('should set showChangePassword to true when authType is CMU and AllowPasswordChange is undefined (treat missing flag as allowed)', () => {
      authServiceMock.getAuthType.and.returnValue(of(MidasAuthType.CMU));
      authServiceMock.getUser.and.returnValue({ ...testData.midasUser, AllowPasswordChange: undefined });
      component.ngOnInit();
      expect(component['showChangePassword']).toBeTrue();
    });

    it('should subscribe to comment sidebar status', () => {
      component.ngOnInit();
      commentSidebarSubject.next(true);
      expect(component.sidebarCommentOn).toBeTrue();
    });

    it('should set sidebarDocument to true when commentSidebar becomes true', () => {
      component.ngOnInit();
      component.sidebarDocument = false;
      commentSidebarSubject.next(true);
      expect(component.sidebarDocument).toBeTrue();
    });

    it('should keep sidebarDocument as-is when commentSidebar is false', () => {
      component.ngOnInit();
      component.sidebarDocument = true;
      commentSidebarSubject.next(false);
      // sidebarDocument stays true because ternary: false ? false : true
      expect(component.sidebarDocument).toBeTrue();
    });

    it('should subscribe to document sidebar status', () => {
      component.ngOnInit();
      documentSidebarSubject.next(true);
      expect(component.sidebarDocument).toBeTrue();
    });

    it('should set sidebarCommentOn to true when documentSidebar becomes true', () => {
      component.ngOnInit();
      component.sidebarCommentOn = false;
      documentSidebarSubject.next(true);
      expect(component.sidebarCommentOn).toBeTrue();
    });

    it('should keep sidebarCommentOn as-is when documentSidebar is false', () => {
      component.ngOnInit();
      component.sidebarCommentOn = true;
      documentSidebarSubject.next(false);
      expect(component.sidebarCommentOn).toBeTrue();
    });

    it('should subscribe to dashboard sidebar status', () => {
      component.ngOnInit();
      dashboardSidebarSubject.next(true);
      expect(component.sidebarDashboardsOn).toBeTrue();
    });

    it('should set homePageMaintenanceAccess from security check', () => {
      authServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      component.ngOnInit();
      expect(component.homePageMaintenanceAccess).toBeTrue();
      expect(authServiceMock.hasFunctionOrWorklistFunctionSecurity).toHaveBeenCalledWith('HPM', true, false, true, false);
    });

    it('should subscribe to integrationToken and not process empty values', () => {
      component.ngOnInit();
      // Emit empty token — should not trigger toast
      integrationTokenSubject.next('');
      expect(toastNotificationServiceMock.genericToast).not.toHaveBeenCalled();
      expect(authServiceMock.clearToken).not.toHaveBeenCalled();
    });

    it('should NOT process empty integrationToken', () => {
      component.ngOnInit();
      integrationTokenSubject.next('');
      expect(toastNotificationServiceMock.genericToast).not.toHaveBeenCalled();
    });

    it('should subscribe to remainingTime', () => {
      component.ngOnInit();
      remainingTimeSubject.next('05:00');
      expect(component.timeoutDisplay).toBe('05:00');
    });

    it('should subscribe to sideBarVisibilityChanged', () => {
      const cdSpy = spyOn(component['changeDetector'], 'detectChanges');
      component.ngOnInit();
      cdSpy.calls.reset();
      sideBarVisibilitySubject.next(undefined);
      expect(cdSpy).toHaveBeenCalled();
    });
  });

  describe('ngAfterViewInit', () => {
    it('should override onItemMouseEnter on functionMegaMenu if present', () => {
      component.functionMegaMenu = { onItemMouseEnter: () => 'original' } as any;
      component.ngAfterViewInit();
      expect(component.functionMegaMenu.onItemMouseEnter).toBeTruthy();
    });

    it('should override onItemMouseEnter on smMegaMenu if present', () => {
      component.smMegaMenu = { onItemMouseEnter: () => 'original' } as any;
      component.ngAfterViewInit();
      expect(component.smMegaMenu.onItemMouseEnter).toBeTruthy();
    });

    it('should not throw when functionMegaMenu is undefined', () => {
      component.functionMegaMenu = undefined;
      component.smMegaMenu = undefined;
      expect(() => component.ngAfterViewInit()).not.toThrow();
    });
  });

  describe('ngOnDestroy', () => {
    it('should hide bsModalRef when it exists', () => {
      const mockRef = { hide: jasmine.createSpy('hide') };
      component['bsModalRef'] = mockRef as any;
      component.ngOnDestroy();
      expect(mockRef.hide).toHaveBeenCalled();
    });

    it('should not throw when bsModalRef is undefined', () => {
      component['bsModalRef'] = undefined;
      expect(() => component.ngOnDestroy()).not.toThrow();
    });
  });

  describe('sidebarTogglerChange', () => {
    beforeEach(() => {
      component.ngOnInit();
      sidebarCommentServiceMock.isInterQualCommentInvalid.and.returnValue(false);
    });

    it('should do nothing when the InterQual sidebar has an invalid comment', () => {
      sidebarCommentServiceMock.isInterQualCommentInvalid.and.returnValue(true);
      spyOn(component.sidebarTogglerClicked, 'emit');
      component.sidebarTogglerChange('Favorites');
      expect(sidebarCommentServiceMock.setCommentSidebarStatus).not.toHaveBeenCalled();
      expect(component.sidebarTogglerClicked.emit).not.toHaveBeenCalled();
    });

    it('should do nothing, and re-surface the error, when Indicator Definition Settings has an error showing', () => {
      sidebarCommentServiceMock.isSmarTrackDefinitionSettingsBlocked.and.returnValue(true);
      spyOn(component.sidebarTogglerClicked, 'emit');
      component.sidebarTogglerChange('Favorites');
      expect(sidebarCommentServiceMock.requestSmarTrackDefinitionAction).toHaveBeenCalledWith({ type: 'close' });
      expect(sidebarCommentServiceMock.setCommentSidebarStatus).not.toHaveBeenCalled();
      expect(component.sidebarTogglerClicked.emit).not.toHaveBeenCalled();
      sidebarCommentServiceMock.isSmarTrackDefinitionSettingsBlocked.and.returnValue(false);
    });

    it('should reset all sidebar statuses', () => {
      component.sidebarTogglerChange('Favorites');
      expect(sidebarCommentServiceMock.setCommentSidebarStatus).toHaveBeenCalledWith(false);
      expect(sidebarCommentServiceMock.setDocumentSidebarStatus).toHaveBeenCalledWith(false);
      expect(dashboardServiceMock.setDashboardSidebarStatus).toHaveBeenCalledWith(false);
      expect(homeServiceMock.sidebarRSSFeedOn).toBeFalse();
    });

    it('should emit sidebarTogglerClicked when activeIcon is empty', () => {
      spyOn(component.sidebarTogglerClicked, 'emit');
      homeServiceMock.activeIcon = '';
      component.sidebarTogglerChange('Favorites');
      expect(component.sidebarTogglerClicked.emit).toHaveBeenCalledWith(true);
      expect(formDefinitionServiceMock.triggerClassToggleFav).toHaveBeenCalled();
    });

    it('should emit sidebarTogglerClicked when activeIcon matches clickedIcon', () => {
      spyOn(component.sidebarTogglerClicked, 'emit');
      homeServiceMock.activeIcon = 'Favorites';
      component.sidebarTogglerChange('Favorites');
      expect(component.sidebarTogglerClicked.emit).toHaveBeenCalledWith(true);
    });

    it('should NOT emit sidebarTogglerClicked when activeIcon differs from clickedIcon', () => {
      spyOn(component.sidebarTogglerClicked, 'emit');
      homeServiceMock.activeIcon = 'Notifications';
      component.sidebarTogglerChange('Favorites');
      expect(component.sidebarTogglerClicked.emit).not.toHaveBeenCalled();
    });

    it('should toggle activeIcon to empty when same icon clicked', () => {
      homeServiceMock.activeIcon = 'Favorites';
      component.sidebarTogglerChange('Favorites');
      expect(homeServiceMock.activeIcon).toBe('');
    });

    it('should set activeIcon to clickedIcon when different icon clicked', () => {
      homeServiceMock.activeIcon = 'Notifications';
      component.sidebarTogglerChange('Favorites');
      expect(homeServiceMock.activeIcon).toBe('Favorites');
    });

    it('should hide tooltip on iPad screen', () => {
      spyOn(Utilities, 'isIPadScreen').and.returnValue(true);
      const tooltipSpy = jasmine.createSpyObj('tooltip', ['hide']);
      component.tooltip = tooltipSpy;
      homeServiceMock.activeIcon = '';
      component.sidebarTogglerChange('Favorites');
      expect(tooltipSpy.hide).toHaveBeenCalled();
    });

    it('should NOT hide tooltip when not iPad screen', () => {
      spyOn(Utilities, 'isIPadScreen').and.returnValue(false);
      const tooltipSpy = jasmine.createSpyObj('tooltip', ['hide']);
      component.tooltip = tooltipSpy;
      homeServiceMock.activeIcon = '';
      component.sidebarTogglerChange('Favorites');
      expect(tooltipSpy.hide).not.toHaveBeenCalled();
    });
  });

  describe('sideBarEnabled', () => {
    it('should return true when favorites are shown', () => {
      commonPropertiesMock.getShowFavorites.and.returnValue(true);
      commonPropertiesMock.getShowReminderNotes.and.returnValue(false);
      expect(component.sideBarEnabled()).toBeTrue();
    });

    it('should return true when reminder notes are shown', () => {
      commonPropertiesMock.getShowFavorites.and.returnValue(false);
      commonPropertiesMock.getShowReminderNotes.and.returnValue(true);
      expect(component.sideBarEnabled()).toBeTrue();
    });

    it('should return false when neither is shown', () => {
      commonPropertiesMock.getShowFavorites.and.returnValue(false);
      commonPropertiesMock.getShowReminderNotes.and.returnValue(false);
      expect(component.sideBarEnabled()).toBeFalse();
    });
  });

  describe('appTitleClicked', () => {
    it('should navigate to /home when in CM mode', () => {
      authServiceMock.isAppModeCM.and.returnValue(true);
      const event = jasmine.createSpyObj('event', ['preventDefault']);
      component.appTitleClicked(event);
      expect(event.preventDefault).toHaveBeenCalled();
      expect(routerMock.navigate).toHaveBeenCalledWith(['/home']);
    });

    it('should logout when not in CM mode', () => {
      authServiceMock.isAppModeCM.and.returnValue(false);
      const event = jasmine.createSpyObj('event', ['preventDefault']);
      component.appTitleClicked(event);
      expect(event.preventDefault).toHaveBeenCalled();
      expect(authServiceMock.logout).toHaveBeenCalledWith(LogoutReason.Manual);
    });
  });

  describe('outSideClick', () => {
    it('should emit false when iPad screen and sidebar is open', () => {
      spyOn(Utilities, 'isIPadScreen').and.returnValue(true);
      authServiceMock.getSideBarState.and.returnValue(true);
      spyOn(component.sidebarTogglerClicked, 'emit');
      component.outSideClick();
      expect(component.sidebarTogglerClicked.emit).toHaveBeenCalledWith(false);
    });

    it('should NOT emit when not iPad screen', () => {
      spyOn(Utilities, 'isIPadScreen').and.returnValue(false);
      authServiceMock.getSideBarState.and.returnValue(true);
      spyOn(component.sidebarTogglerClicked, 'emit');
      component.outSideClick();
      expect(component.sidebarTogglerClicked.emit).not.toHaveBeenCalled();
    });

    it('should NOT emit when sidebar is closed', () => {
      spyOn(Utilities, 'isIPadScreen').and.returnValue(true);
      authServiceMock.getSideBarState.and.returnValue(false);
      spyOn(component.sidebarTogglerClicked, 'emit');
      component.outSideClick();
      expect(component.sidebarTogglerClicked.emit).not.toHaveBeenCalled();
    });
  });

  describe('openDesktopCM (private)', () => {
    it('should clear urlWithToken and generate token', () => {
      component['urlWithToken'] = 'something';
      component['openDesktopCM']();
      expect(component['urlWithToken']).toBe('');
      expect(authServiceMock.generateToken).toHaveBeenCalled();
    });
  });

  describe('getUserInitials', () => {
    it('should return initials from full name', () => {
      expect(component.getUserInitials('John Doe')).toBe('JD');
    });

    it('should return initials uppercased', () => {
      expect(component.getUserInitials('jane smith')).toBe('JS');
    });

    it('should handle two-word name', () => {
      expect(component.getUserInitials('Admin User')).toBe('AU');
    });

    it('should handle multi-word name (first + last)', () => {
      expect(component.getUserInitials('John Michael Doe')).toBe('JD');
    });
  });

  describe('getpath', () => {
    it('should return path ending with logo SVG', () => {
      const path = component.getpath();
      expect(path).toContain('assets/Midas Logo_Care Management White.svg');
    });
  });

  describe('handlePasswordChangeWithUnsavedChanges', () => {
    beforeEach(() => {
      component['midasUser'] = testData.midasUser;
    });

    it('should open change password directly when no dirty items', () => {
      openItemsServiceMock.getDirtyItemsCount.and.returnValue(0);
      component.handlePasswordChangeWithUnsavedChanges({});
      expect(modalServiceMock.show).toHaveBeenCalled();
    });

    it('should show unsaved changes message when dirty items >= 1', () => {
      openItemsServiceMock.getDirtyItemsCount.and.returnValue(2);
      component.handlePasswordChangeWithUnsavedChanges({});
      expect(modalServiceMock.show).toHaveBeenCalled();
    });

    it('should open change password directly when getDirtyItemsCount returns null', () => {
      openItemsServiceMock.getDirtyItemsCount.and.returnValue(null);
      component.handlePasswordChangeWithUnsavedChanges({});
      // null is falsy so goes to else branch
      expect(modalServiceMock.show).toHaveBeenCalled();
    });
  });

  describe('passUnsavedChangesMessage', () => {
    beforeEach(() => {
      component['midasUser'] = testData.midasUser;
    });

    it('should show message modal', () => {
      component.passUnsavedChangesMessage('Title', 'Msg', 'error' as any, {});
      expect(modalServiceMock.show).toHaveBeenCalled();
      expect(component.messageRef).toBeTruthy();
    });

    it('should close all pills and open change password on discard', () => {
      const mockContent = { formclosed: true, value: 'discard' };
      modalServiceMock.show.and.returnValue({ content: mockContent, hide: jasmine.createSpy('hide') });
      component.passUnsavedChangesMessage('Title', 'Msg', 'error' as any, { someData: true });
      onHiddenSubject.next(undefined);

      expect(reminderServiceMock.isChangePassVar).toBeFalse(); // reset after
      expect(openItemsServiceMock.closeAllPills).toHaveBeenCalledWith(true);
    });

    it('should not close pills when formclosed is false', () => {
      const mockContent = { formclosed: false, value: 'discard' };
      modalServiceMock.show.and.returnValue({ content: mockContent, hide: jasmine.createSpy('hide') });
      component.passUnsavedChangesMessage('Title', 'Msg', 'error' as any, {});
      onHiddenSubject.next(undefined);

      expect(openItemsServiceMock.closeAllPills).not.toHaveBeenCalled();
    });

    it('should not close pills when value is not discard', () => {
      const mockContent = { formclosed: true, value: 'Close' };
      modalServiceMock.show.and.returnValue({ content: mockContent, hide: jasmine.createSpy('hide') });
      component.passUnsavedChangesMessage('Title', 'Msg', 'error' as any, {});
      onHiddenSubject.next(undefined);

      expect(openItemsServiceMock.closeAllPills).not.toHaveBeenCalled();
    });
  });

  describe('onAccountMenuClick', () => {
    beforeEach(() => {
      component['midasUser'] = testData.midasUser;
    });

    it('should open settings modal for "settings"', () => {
      component.onAccountMenuClick('settings');
      expect(modalServiceMock.show).toHaveBeenCalled();
    });

    it('should get password info and handle change for "change-password"', () => {
      spyOn(component, 'handlePasswordChangeWithUnsavedChanges');
      component.onAccountMenuClick('change-password');
      expect(authServiceMock.getPasswordInfo).toHaveBeenCalled();
      expect(component.handlePasswordChangeWithUnsavedChanges).toHaveBeenCalled();
    });

    it('should open about modal for "about"', () => {
      component.onAccountMenuClick('about');
      expect(modalServiceMock.show).toHaveBeenCalled();
    });

    describe('sign-out', () => {
      it('should call logoutCheck', () => {
        component.onAccountMenuClick('sign-out');
        expect(authServiceMock.logoutCheck).toHaveBeenCalled();
      });

      //removed the testcase since the conditional logic is handled in authentication service

      it('should show toast for multiple dirty items when not logging out', () => {
        authServiceMock.loggingOut = false;
        openItemsServiceMock.getDirtyItemsCount.and.returnValue(3);
        component.onAccountMenuClick('sign-out');
        expect(toastNotificationServiceMock.genericToast).toHaveBeenCalledWith(
          'Unsaved Changes',
          'Multiple pages have unsaved changes.',
          'warning'
        );
      });

      it('should NOT show toast when loggingOut is true', () => {
        authServiceMock.loggingOut = true;
        openItemsServiceMock.getDirtyItemsCount.and.returnValue(3);
        component.onAccountMenuClick('sign-out');
        expect(toastNotificationServiceMock.genericToast).not.toHaveBeenCalled();
      });

      it('should NOT show toast when no dirty items', () => {
        authServiceMock.loggingOut = false;
        openItemsServiceMock.getDirtyItemsCount.and.returnValue(0);
        component.onAccountMenuClick('sign-out');
        expect(toastNotificationServiceMock.genericToast).not.toHaveBeenCalled();
      });
    });

    it('should do nothing for unknown menu key', () => {
      expect(() => component.onAccountMenuClick('unknown')).not.toThrow();
    });
  });

  describe('setMenuItems (private via ngOnInit)', () => {
    it('should add Worklist to menuItemsCenter when user has STW security', () => {
      authServiceMock.hasFunctionOrWorklistFunctionSecurity.and.callFake(
        (code: string) => code === 'STW'
      );
      component.ngOnInit();
      const center = component['menuItemsCenter'];
      expect(center.find((m) => m.label === 'Worklist')).toBeTruthy();
    });

    it('should NOT add Worklist when user lacks STW security', () => {
      authServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      component.ngOnInit();
      const center = component['menuItemsCenter'];
      expect(center.find((m) => m.label === 'Worklist')).toBeUndefined();
    });

    it('should always have Home in menuItemsCenter', () => {
      component.ngOnInit();
      const center = component['menuItemsCenter'];
      expect(center.find((m) => m.label === 'Home')).toBeTruthy();
    });

    it('should re-apply disableMegaMenuHover when menuUpdated$ fires', () => {
      component.ngOnInit();
      const spy = spyOn<any>(component, 'disableMegaMenuHover');
      menuUpdatedSubject.next();
      expect(spy).toHaveBeenCalled();
    });

    it('should patch onItemMouseEnter on a MegaMenu ViewChild mounted after ngAfterViewInit, once menuUpdated$ fires', () => {
      component.ngOnInit();
      component.functionMegaMenu = undefined;
      menuUpdatedSubject.next();

      const freshMegaMenu = { onItemMouseEnter: () => 'original' } as any;
      component.functionMegaMenu = freshMegaMenu;
      menuUpdatedSubject.next();

      expect(freshMegaMenu.onItemMouseEnter()).toBeUndefined();
    });
  });

  describe('menuItemsRight command callbacks', () => {
    beforeEach(() => {
      component.ngOnInit();
    });

    it('should call sidebarTogglerChange with Favorites when Favorites command is invoked', () => {
      spyOn(component, 'sidebarTogglerChange');
      const favItem = component.menuItemsRight.find((m) => m.tooltip === 'Favorites');
      favItem?.command({} as any);
      expect(component.sidebarTogglerChange).toHaveBeenCalledWith('Favorites');
    });

    it('should call sidebarTogglerChange with Notifications when Notifications command is invoked', () => {
      spyOn(component, 'sidebarTogglerChange');
      const notifItem = component.menuItemsRight.find((m) => m.tooltip === 'Notifications');
      notifItem?.command({} as any);
      expect(component.sidebarTogglerChange).toHaveBeenCalledWith('Notifications');
    });

    it('should call helpService.loadHelpDocument when Help command is invoked', () => {
      const helpItem = component.menuItemsRight.find((m) => m.tooltip === 'Show Online Help');
      helpItem?.command({} as any);
      expect(helpServiceMock.loadHelpDocument).toHaveBeenCalledWith('');
    });

    it('should call openDesktopCM when desktop command is invoked', () => {
      authServiceMock.generateToken.calls.reset();
      const desktopItem = component.menuItemsRight.find((m) => m.icon === 'pi pi-desktop');
      expect(desktopItem).toBeTruthy();
      desktopItem.command({} as any);
      expect(authServiceMock.generateToken).toHaveBeenCalled();
    });
  });

  describe('openChangePassword (private)', () => {
    it('should show change password modal with user code in title', () => {
      component['midasUser'] = testData.midasUser;
      component['openChangePassword']({} as any);
      expect(modalServiceMock.show).toHaveBeenCalled();
    });
  });

  describe('openSettings (private)', () => {
    it('should show settings modal', () => {
      component['openSettings']();
      expect(modalServiceMock.show).toHaveBeenCalled();
    });
  });

  describe('openAbout (private)', () => {
    it('should show about modal', () => {
      component['openAbout']();
      expect(modalServiceMock.show).toHaveBeenCalled();
    });
  });
});
