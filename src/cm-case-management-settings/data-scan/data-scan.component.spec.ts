import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { Location } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { of } from 'rxjs';
import { HCMService } from 'projects/cm-midas-api';
import { AuthenticationService, OpenitemsService } from 'src/cm-services/public-api';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { DataScanComponent, DataScanStorageEntity } from './data-scan.component';

describe('DataScanComponent', () => {
  let fixture: ComponentFixture<DataScanComponent>;
  let component: DataScanComponent;
  let openItemsService: jasmine.SpyObj<OpenitemsService>;
  let sessionStorage: jasmine.SpyObj<SessionStorageService>;
  let location: jasmine.SpyObj<Location>;
  let router: jasmine.SpyObj<Router>;
  /** Stored pill state handed back by the SessionStorageService stub, set before the first detectChanges. */
  let storedData: DataScanStorageEntity | null;
  /** Function codes the AuthenticationService stub grants - both tabs are visible unless a test narrows this. */
  let allowedFunctions: string[];

  /** Fake URL tree the Router stub parses, so the tab switch can rewrite its last segment. */
  const urlTree = {
    root: { children: { primary: { segments: [{ path: 'datascan' }, { path: 'URCES' }] } } },
  };

  beforeEach(async () => {
    storedData = null;
    allowedFunctions = ['URCES', 'URMDS'];

    openItemsService = jasmine.createSpyObj<OpenitemsService>(
      'OpenitemsService',
      [
        'getItemList',
        'getItemIndexByProp',
        'registerItem',
        'selectItem',
        'setItemRoute',
        'setItemIsDirty',
        'removeItem',
        'getTraversalIndex',
        'getItemProp',
        'getPreviousAvailablePill',
      ],
      { pillCloseEvent: of(null), accessArray: [], cmItemList: { OpenItems: [{ route: '' }] } } as never
    );
    openItemsService.getItemList.and.returnValue([{ name: 'Home' }] as never);
    openItemsService.getItemIndexByProp.and.returnValue(0);
    openItemsService.registerItem.and.returnValue(0);
    openItemsService.getTraversalIndex.and.returnValue(-1);
    openItemsService.getPreviousAvailablePill.and.returnValue(0);
    openItemsService.getItemProp.and.returnValue('/home' as never);

    sessionStorage = jasmine.createSpyObj<SessionStorageService>('SessionStorageService', [
      'getItemAsValue',
      'getItemAsString',
      'setItem',
      'removeItem',
    ]);
    sessionStorage.getItemAsValue.and.callFake(() => storedData as never);
    sessionStorage.getItemAsString.and.returnValue(null);

    location = jasmine.createSpyObj<Location>('Location', ['go']);

    router = jasmine.createSpyObj<Router>('Router', ['navigate', 'parseUrl', 'serializeUrl'], { url: '/datascan/URCES' });
    router.parseUrl.and.returnValue(urlTree as never);
    router.serializeUrl.and.callFake(
      () => `/datascan/${urlTree.root.children.primary.segments[1].path}` as never
    );

    const hcmService = jasmine.createSpyObj<HCMService>('HCMService', [
      'hCMMissingDataScanSet',
      'hCMCriticalEventScanSet',
    ]);
    hcmService.hCMMissingDataScanSet.and.returnValue(of({}) as never);
    hcmService.hCMCriticalEventScanSet.and.returnValue(of({}) as never);

    await TestBed.configureTestingModule({
      imports: [DataScanComponent],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: OpenitemsService, useValue: openItemsService },
        { provide: SessionStorageService, useValue: sessionStorage },
        { provide: Location, useValue: location },
        { provide: Router, useValue: router },
        { provide: HCMService, useValue: hcmService },
        { provide: BsModalService, useValue: { show: jasmine.createSpy('show'), onHidden: of(null) } },
        { provide: FieldRulesService, useValue: { showRules$: of(false), setShowRules: () => undefined } },
        {
          provide: ToastNotificationService,
          useValue: jasmine.createSpyObj<ToastNotificationService>('ToastNotificationService', [
            'genericToast',
            'ErrorToast',
            'successToast',
          ]),
        },
        { provide: HelpService, useValue: { loadHelpDocument: jasmine.createSpy('loadHelpDocument') } },
        {
          provide: AuthenticationService,
          useValue: {
            isUserLoggedIn: () => true,
            hasFunctionOrWorklistFunctionSecurity: (functionCode: string) => allowedFunctions.includes(functionCode),
          },
        },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: new Map([['FunctionCode', 'URCES']]) } } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(DataScanComponent);
    component = fixture.componentInstance;
  });

  /** Whether the pill was ever flagged as having unsaved changes. */
  const wasFlaggedDirty = (): boolean =>
    openItemsService.setItemIsDirty.calls.allArgs().some(([, value]) => value === true);

  it('should create', () => {
    fixture.detectChanges();

    expect(component).toBeTruthy();
  });

  describe('pill unsaved-changes flag (AB#1748880)', () => {
    it('should clear the pill dirty flag on init, since nothing on this screen is saved', () => {
      fixture.detectChanges();

      expect(openItemsService.setItemIsDirty).toHaveBeenCalledWith(component.footerItemIndex, false);
    });

    it('should not flag the pill dirty when Days prior to today is edited', () => {
      fixture.detectChanges();

      component.missingDataScan.theForm.get('numberOfDays').setValue(5);
      component.missingDataScan.theForm.get('numberOfDays').markAsDirty();
      fixture.detectChanges();

      expect(component.missingDataScan.theForm.dirty).toBeTrue();
      expect(wasFlaggedDirty()).toBeFalse();
    });

    it('should not flag the pill dirty when the Critical Events criteria are edited', () => {
      fixture.detectChanges();

      component.criticalEventScan.theForm.get('StartDate').setValue('01/01/2026');
      component.criticalEventScan.theForm.get('StartDate').markAsDirty();
      fixture.detectChanges();

      expect(wasFlaggedDirty()).toBeFalse();
    });

    it('should no longer poll the tabs for dirty state', () => {
      expect((component as { ngDoCheck?: () => void }).ngDoCheck).toBeUndefined();
    });
  });

  describe('tab selection', () => {
    it('should switch the active tab and rewrite the URL with the tab function code', () => {
      fixture.detectChanges();

      component.onTabSelect('Missing Data');

      expect(component.activeTab).toBe('Missing Data');
      expect(location.go).toHaveBeenCalledWith('/datascan/URMDS');
      expect(openItemsService.cmItemList.OpenItems[0].route).toBe('/datascan/URMDS');
    });

    it('should ignore a re-select of the tab already showing', () => {
      fixture.detectChanges();

      component.onTabSelect('Critical Events');

      expect(location.go).not.toHaveBeenCalled();
    });
  });

  describe('legacy security gating', () => {
    it('should fall back to Missing Data when Critical Events access is revoked', () => {
      allowedFunctions = ['URMDS'];

      fixture.detectChanges();

      expect(component.canViewCriticalEvents).toBeFalse();
      expect(component.activeTab).toBe('Missing Data');
    });

    it('should fall back to Critical Events when the stored tab is Missing Data and its access is revoked', () => {
      allowedFunctions = ['URCES'];
      storedData = { Title: 'Data Scan', activeTab: 'Missing Data' } as DataScanStorageEntity;

      fixture.detectChanges();

      expect(component.canViewMissingData).toBeFalse();
      expect(component.activeTab).toBe('Critical Events');
    });
  });

  describe('state persistence', () => {
    it('should store the active tab plus both tabs state', () => {
      fixture.detectChanges();
      component.missingDataScan.theForm.get('numberOfDays').setValue(3);

      component.saveDataToSessionStorage();

      expect(sessionStorage.setItem).toHaveBeenCalledWith(
        component.openItemKey,
        jasmine.objectContaining({
          Title: 'Data Scan',
          activeTab: 'Critical Events',
          missingDataScan: { numberOfDays: 3, scanResultMessage: '' },
        })
      );
    });

    it('should fall back to the cached stored state for a tab that is not rendered', () => {
      storedData = {
        Title: 'Data Scan',
        activeTab: 'Critical Events',
        missingDataScan: { numberOfDays: 11 },
      } as DataScanStorageEntity;
      fixture.detectChanges();
      component.missingDataScan = undefined;

      component.saveDataToSessionStorage();

      expect(sessionStorage.setItem).toHaveBeenCalledWith(
        component.openItemKey,
        jasmine.objectContaining({ missingDataScan: { numberOfDays: 11 } })
      );
    });

    it('should hand the stored state back to the tabs once they exist', fakeAsync(() => {
      storedData = {
        Title: 'Data Scan',
        activeTab: 'Critical Events',
        missingDataScan: { numberOfDays: 8 },
      } as DataScanStorageEntity;

      fixture.detectChanges();
      tick();

      expect(component.missingDataScan.theForm.get('numberOfDays').value).toBe(8);
    }));

    it('should purge the pill and navigate away when the form is cancelled', () => {
      fixture.detectChanges();

      component.cancelForm();

      expect(openItemsService.removeItem).toHaveBeenCalledWith(component.footerItemIndex);
      expect(sessionStorage.removeItem).toHaveBeenCalledWith(component.openItemKey);
      expect(router.navigate).toHaveBeenCalledWith(['/home']);
    });

    it('should not write state back out once the pill is closing', () => {
      fixture.detectChanges();
      component.cancelForm();
      sessionStorage.setItem.calls.reset();

      component.pagehideHandler();

      expect(sessionStorage.setItem).not.toHaveBeenCalled();
    });
  });

  describe('additional branches', () => {
    const setPillCloseEvent = (value: unknown): void => {
      (Object.getOwnPropertyDescriptor(openItemsService, 'pillCloseEvent').get as jasmine.Spy).and.returnValue(
        of(value)
      );
    };

    it('should register a new pill and skip restoring when no pill is found', () => {
      openItemsService.getItemIndexByProp.and.returnValue(-1);
      openItemsService.registerItem.and.returnValue(0);
      storedData = { Title: 'Other', activeTab: 'Missing Data' } as DataScanStorageEntity;

      fixture.detectChanges();

      expect(openItemsService.registerItem).toHaveBeenCalled();
      expect(component.title).toBe('Data Scan');
      expect(component.activeTab).toBe('Critical Events');
    });

    it('should keep the default title and tab when stored data omits them', () => {
      storedData = {} as DataScanStorageEntity;

      fixture.detectChanges();

      expect(component.title).toBe('Data Scan');
      expect(component.activeTab).toBe('Critical Events');
    });

    it('should restore the stored title and the critical events state', fakeAsync(() => {
      storedData = {
        Title: 'Stored Title',
        activeTab: 'Critical Events',
        criticalEventScan: {
          StartDate: '03/01/2026',
          StartTime: null,
          EndDate: null,
          EndTime: null,
          scanResultMessage: 'restored',
        },
      } as DataScanStorageEntity;

      fixture.detectChanges();
      tick();

      expect(component.title).toBe('Stored Title');
      expect(component.criticalEventScan.scanResultMessage).toBe('restored');
    }));

    it('should tolerate the tabs not existing when the stored state is handed over', fakeAsync(() => {
      storedData = { Title: 'Data Scan', activeTab: 'Critical Events', missingDataScan: { numberOfDays: 2 } } as never;
      fixture.detectChanges();
      component.missingDataScan = undefined;
      component.criticalEventScan = undefined;

      expect(() => tick()).not.toThrow();
    }));

    it('should cancel a pending restore when destroyed before it runs', fakeAsync(() => {
      storedData = { Title: 'Data Scan', activeTab: 'Critical Events', missingDataScan: { numberOfDays: 2 } } as never;
      fixture.detectChanges();
      const clearSpy = spyOn(window, 'clearTimeout').and.callThrough();

      component.ngOnDestroy();
      tick();

      expect(clearSpy).toHaveBeenCalled();
      expect(component['restoreTimerId']).toBeNull();
    }));

    it('should close the pill when its close event fires', () => {
      setPillCloseEvent({ id: 0 });

      fixture.detectChanges();

      expect(router.navigate).toHaveBeenCalledWith(['/home']);
    });

    it('should ignore a close event for another pill', () => {
      setPillCloseEvent({ id: 99 });

      fixture.detectChanges();

      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('should not persist when the user is logged out', () => {
      fixture.detectChanges();
      const auth = TestBed.inject(AuthenticationService) as unknown as { isUserLoggedIn: () => boolean };
      auth.isUserLoggedIn = () => false;

      component.pagehideHandler();

      expect(sessionStorage.setItem).not.toHaveBeenCalled();
    });

    it('should persist state on pagehide', () => {
      fixture.detectChanges();

      component.pagehideHandler();

      expect(sessionStorage.setItem).toHaveBeenCalled();
    });

    it('should load the help document', () => {
      fixture.detectChanges();
      const help = TestBed.inject(HelpService) as unknown as { loadHelpDocument: jasmine.Spy };

      component.loadHelpDocument();

      expect(help.loadHelpDocument).toHaveBeenCalledWith('');
    });

    it('should ignore an empty tab selection', () => {
      fixture.detectChanges();

      component.onTabSelect('');

      expect(component.activeTab).toBe('Critical Events');
      expect(location.go).not.toHaveBeenCalled();
    });

    it('should switch to a tab without a function code without rewriting the URL', () => {
      fixture.detectChanges();

      component.onTabSelect('Unknown');

      expect(component.activeTab).toBe('Unknown');
      expect(location.go).not.toHaveBeenCalled();
    });

    it('should not rewrite the URL when it has no segments', () => {
      fixture.detectChanges();
      router.parseUrl.and.returnValue({ root: { children: {} } } as never);

      component.onTabSelect('Missing Data');

      expect(location.go).not.toHaveBeenCalled();
    });

    it('should not rewrite the URL when the url tree is missing', () => {
      fixture.detectChanges();
      router.parseUrl.and.returnValue(null);

      component.onTabSelect('Missing Data');

      expect(location.go).not.toHaveBeenCalled();
    });

    it('should still go to the new URL when the pill is not in the open item list', () => {
      fixture.detectChanges();
      (Object.getOwnPropertyDescriptor(openItemsService, 'cmItemList').get as jasmine.Spy).and.returnValue({
        OpenItems: [],
      });

      component.onTabSelect('Missing Data');

      expect(location.go).toHaveBeenCalledWith('/datascan/URMDS');
    });

    it('should still go to the new URL when there is no open item list', () => {
      fixture.detectChanges();
      (Object.getOwnPropertyDescriptor(openItemsService, 'cmItemList').get as jasmine.Spy).and.returnValue(null);

      component.onTabSelect('Missing Data');

      expect(location.go).toHaveBeenCalled();
    });

    it('should store the cached critical events state when that tab is not rendered', () => {
      const cached = {
        StartDate: '01/02/2026',
        StartTime: null,
        EndDate: null,
        EndTime: null,
        scanResultMessage: '',
      };
      storedData = { Title: 'Data Scan', activeTab: 'Critical Events', criticalEventScan: cached } as never;
      fixture.detectChanges();
      component.criticalEventScan = undefined;

      component.saveDataToSessionStorage();

      expect(sessionStorage.setItem).toHaveBeenCalledWith(
        component.openItemKey,
        jasmine.objectContaining({ criticalEventScan: cached })
      );
    });
  });
});
