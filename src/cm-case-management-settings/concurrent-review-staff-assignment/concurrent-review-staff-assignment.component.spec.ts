import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { of, ReplaySubject, Subject } from 'rxjs';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { OpenitemsService } from 'src/cm-services/public-api';
import { PatientService } from 'src/cm-services/core/patient.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { MessageComponent } from 'src/cm-core/modal/message/message.component';
import { ConcurrentReviewStaffAssignmentComponent } from './concurrent-review-staff-assignment.component';
import {
  WORK_ASSIGNMENT_STORAGE_KEY,
  WORK_ASSIGNMENT_UNCONFIGURED_STORAGE_KEY,
} from './staff-work-assignment/staff-work-assignment.component';

/* eslint-disable @typescript-eslint/no-explicit-any */
describe('ConcurrentReviewStaffAssignmentComponent', () => {
  let component: ConcurrentReviewStaffAssignmentComponent;
  let fixture: ComponentFixture<ConcurrentReviewStaffAssignmentComponent>;

  let openItemsService: any;
  let modalService: any;
  let router: any;
  let fieldRulesService: any;
  let sessionStorageService: any;
  let route: any;
  let patientService: any;
  let sidebarCommentsService: any;
  let authenticationService: any;
  let helpService: any;
  let grantedCodes: string[];
  let foundPill: boolean;

  const makePending = (over: any = {}): any => ({
    saveDisabled: jasmine.createSpy('saveDisabled').and.returnValue(false),
    isDirty: false,
    save: jasmine.createSpy('save').and.returnValue(of(true)),
    getDataToStore: jasmine.createSpy('getDataToStore').and.returnValue({ pr: 1 }),
    assignDataFromStorage: jasmine.createSpy('assignDataFromStorage'),
    ...over,
  });

  const makeReschedule = (over: any = {}): any => ({
    saveDisabled: jasmine.createSpy('saveDisabled').and.returnValue(false),
    isDirty: false,
    save: jasmine.createSpy('save').and.returnValue(of(true)),
    getDataToStore: jasmine.createSpy('getDataToStore').and.returnValue({ rr: 1 }),
    assignDataFromStorage: jasmine.createSpy('assignDataFromStorage'),
    onTabDeactivated: jasmine.createSpy('onTabDeactivated'),
    onTabActivated: jasmine.createSpy('onTabActivated'),
    ...over,
  });

  const makeWork = (over: any = {}): any => ({
    saveDisabled: false,
    isDirty: false,
    saveComplete: new Subject<boolean>(),
    triggerSave: jasmine.createSpy('triggerSave'),
    releaseLock: jasmine.createSpy('releaseLock'),
    discardStoredState: jasmine.createSpy('discardStoredState'),
    getDataToStore: jasmine.createSpy('getDataToStore').and.returnValue({ wa: 1 }),
    assignDataFromStorage: jasmine.createSpy('assignDataFromStorage'),
    onTabDeactivated: jasmine.createSpy('onTabDeactivated'),
    onTabActivated: jasmine.createSpy('onTabActivated'),
    ...over,
  });

  const makeDefinition = (over: any = {}): any => ({
    isInquiryMode: false,
    isDirty: false,
    saveComplete: new Subject<boolean>(),
    triggerSave: jasmine.createSpy('triggerSave'),
    releaseLock: jasmine.createSpy('releaseLock'),
    getDataToStore: jasmine.createSpy('getDataToStore').and.returnValue({ ad: 1 }),
    assignDataFromStorage: jasmine.createSpy('assignDataFromStorage'),
    onTabDeactivated: jasmine.createSpy('onTabDeactivated'),
    onTabActivated: jasmine.createSpy('onTabActivated'),
    ...over,
  });

  const makeReassign = (): any => ({
    getDataToStore: jasmine.createSpy('getDataToStore').and.returnValue({ rp: 1 }),
    assignDataFromStorage: jasmine.createSpy('assignDataFromStorage'),
  });

  const attachAll = (): any => {
    const children = {
      pendingReviews: makePending(),
      rescheduleReviews: makeReschedule(),
      workAssignment: makeWork(),
      definitionComponent: makeDefinition(),
      reassignmentProcessing: makeReassign(),
    };
    Object.assign(component, children);
    return children;
  };

  const createComponent = (): void => {
    fixture = TestBed.createComponent(ConcurrentReviewStaffAssignmentComponent);
    component = fixture.componentInstance;
  };

  beforeEach(async () => {
    grantedCodes = ['URP', 'URPR', 'URS', 'URSR', 'URSD'];
    foundPill = false;

    openItemsService = {
      pillCloseEvent: new Subject<any>(),
      accessArray: [],
      getItemList: jasmine.createSpy('getItemList').and.returnValue([{}]),
      registerItem: jasmine.createSpy('registerItem').and.returnValue(3),
      setItemRoute: jasmine.createSpy('setItemRoute'),
      removeItem: jasmine.createSpy('removeItem'),
      getItemIndexByProp: jasmine.createSpy('getItemIndexByProp').and.callFake(() => (foundPill ? 3 : -1)),
      selectItem: jasmine.createSpy('selectItem'),
      setItemName: jasmine.createSpy('setItemName'),
      setItemDescription: jasmine.createSpy('setItemDescription'),
      setItemIsDirty: jasmine.createSpy('setItemIsDirty'),
      getTraversalIndex: jasmine.createSpy('getTraversalIndex').and.returnValue(0),
      getItemProp: jasmine.createSpy('getItemProp').and.returnValue('/home'),
      getPreviousAvailablePill: jasmine.createSpy('getPreviousAvailablePill').and.returnValue(0),
    };
    modalService = {
      show: jasmine.createSpy('show'),
      getModalsCount: jasmine.createSpy('getModalsCount').and.returnValue(0),
      onHide: new Subject<any>(),
    };
    router = {
      navigate: jasmine.createSpy('navigate'),
      getCurrentNavigation: jasmine.createSpy('getCurrentNavigation').and.returnValue(null),
    };
    fieldRulesService = { showRules$: of(false), setShowRules: jasmine.createSpy('setShowRules') };
    sessionStorageService = {
      getItemAsValue: jasmine.createSpy('getItemAsValue').and.returnValue(null),
      getItemAsString: jasmine.createSpy('getItemAsString').and.returnValue(null),
      setItem: jasmine.createSpy('setItem'),
      removeItem: jasmine.createSpy('removeItem'),
    };
    route = { snapshot: { paramMap: { get: jasmine.createSpy('get').and.returnValue('URSD') } } };
    patientService = { clearPatient: jasmine.createSpy('clearPatient') };
    sidebarCommentsService = {
      setAssignmentRulesSidebarStatus: jasmine.createSpy('setAssignmentRulesSidebarStatus'),
      setFacilityAssignmentSidebarStatus: jasmine.createSpy('setFacilityAssignmentSidebarStatus'),
      setWorkAssignmentSidebarStatus: jasmine.createSpy('setWorkAssignmentSidebarStatus'),
      setRescheduleReviewSidebarStatus: jasmine.createSpy('setRescheduleReviewSidebarStatus'),
    };
    authenticationService = {
      hasFunctionOrWorklistFunctionSecurity: jasmine
        .createSpy('hasFunctionOrWorklistFunctionSecurity')
        .and.callFake((code: string) => grantedCodes.includes(code)),
      isUserLoggedIn: jasmine.createSpy('isUserLoggedIn').and.returnValue(true),
    };
    helpService = { loadHelpDocument: jasmine.createSpy('loadHelpDocument') };

    await TestBed.configureTestingModule({
      imports: [ConcurrentReviewStaffAssignmentComponent],
      providers: [
        { provide: OpenitemsService, useValue: openItemsService },
        { provide: BsModalService, useValue: modalService },
        { provide: Router, useValue: router },
        { provide: FieldRulesService, useValue: fieldRulesService },
        { provide: SessionStorageService, useValue: sessionStorageService },
        { provide: ActivatedRoute, useValue: route },
        { provide: PatientService, useValue: patientService },
        { provide: SidebarCommentsService, useValue: sidebarCommentsService },
        { provide: AuthenticationService, useValue: authenticationService },
        { provide: HelpService, useValue: helpService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(ConcurrentReviewStaffAssignmentComponent, {
        set: { imports: [CommonModule], schemas: [NO_ERRORS_SCHEMA], template: '' },
      })
      .compileComponents();

    createComponent();
  });

  describe('INITIAL STATE / ngOnInit', () => {
    it('should create with defaults', () => {
      expect(component).toBeTruthy();
      expect(component.title).toBe('Concurrent Review Staff Assignment');
      expect(component.activeTab).toBe('Pending Reviews');
    });

    it('should grant all tabs, register pill and clear patient', () => {
      fixture.detectChanges();
      expect(component.functionCode as string).toBe('URSD');
      expect(component.tabAccess).toEqual({
        pendingReviews: true,
        rescheduleReviews: true,
        workAssignment: true,
        reassignmentProcessing: true,
        assignmentDefinition: true,
      });
      expect(patientService.clearPatient).toHaveBeenCalled();
      expect(openItemsService.registerItem).toHaveBeenCalled();
      expect(component.footerItemIndex).toBe(3);
      expect(openItemsService.setItemName).toHaveBeenCalledWith(3, 'CR Staff Assignment');
      expect(sessionStorageService.getItemAsValue).not.toHaveBeenCalled();
    });

    it('should pick the first accessible tab as default', () => {
      grantedCodes = ['URS', 'URSD'];
      component.ngOnInit();
      expect(component.activeTab).toBe('Work Assignment');
      expect(component.tabAccess.pendingReviews).toBeFalse();
    });

    it('should keep the default tab when no tab is accessible', () => {
      grantedCodes = [];
      component.ngOnInit();
      expect(component.activeTab).toBe('Pending Reviews');
    });

    it('should restore stored data when an existing pill is found', fakeAsync(() => {
      foundPill = true;
      sessionStorageService.getItemAsValue.and.returnValue({
        Title: 'Stored',
        activeTab: 'Reschedule Reviews',
        pendingReviews: { a: 1 },
      });
      component.ngOnInit();
      expect(component.title).toBe('Stored');
      expect(component.activeTab).toBe('Reschedule Reviews');
      const children = attachAll();
      tick();
      expect(children.pendingReviews.assignDataFromStorage).toHaveBeenCalledWith({ a: 1 });
      expect(children.rescheduleReviews.assignDataFromStorage).toHaveBeenCalledWith(undefined);
      expect(children.reassignmentProcessing.assignDataFromStorage).toHaveBeenCalled();
      expect(children.workAssignment.assignDataFromStorage).toHaveBeenCalled();
      expect(children.definitionComponent.assignDataFromStorage).toHaveBeenCalled();
      expect(component['restoreTimerId']).toBeNull();
    }));

    it('should skip restore when found pill has no stored data', () => {
      foundPill = true;
      component.ngOnInit();
      expect(sessionStorageService.getItemAsValue).toHaveBeenCalled();
      expect(component.title).toBe('Concurrent Review Staff Assignment');
    });

    it('should cancel the form when its pill close event fires', () => {
      component.ngOnInit();
      spyOn(component, 'cancelForm');
      openItemsService.pillCloseEvent.next({ id: 99 });
      expect(component.cancelForm).not.toHaveBeenCalled();
      openItemsService.pillCloseEvent.next(null);
      expect(component.cancelForm).not.toHaveBeenCalled();
      openItemsService.pillCloseEvent.next({ id: 3 });
      expect(component.cancelForm).toHaveBeenCalled();
    });
  });

  describe('assignDataFromStorage', () => {
    it('should return early for empty data', () => {
      component['assignDataFromStorage'](null);
      expect(component.title).toBe('Concurrent Review Staff Assignment');
    });

    it('should keep title when stored Title is missing, ignore inaccessible tab, not schedule restore', () => {
      grantedCodes = ['URP'];
      component['setTabAccess']();
      component['assignDataFromStorage']({ activeTab: 'Work Assignment' } as any);
      expect(component.title).toBe('Concurrent Review Staff Assignment');
      expect(component.activeTab).toBe('Pending Reviews');
      expect(component['restoreTimerId']).toBeNull();
    });

    it('should ignore unknown tab names', () => {
      component['setTabAccess']();
      component['assignDataFromStorage']({ Title: 'T', activeTab: 'Bogus' } as any);
      expect(component.activeTab).toBe('Pending Reviews');
    });

    ['rescheduleReviews', 'reassignmentProcessing', 'workAssignment', 'assignmentDefinition'].forEach((key) => {
      it(`should schedule restore when only ${key} is stored, tolerating missing tabs`, fakeAsync(() => {
        component['assignDataFromStorage']({ Title: 'T', [key]: { x: 1 } } as any);
        expect(component['restoreTimerId']).not.toBeNull();
        tick();
        expect(component['restoreTimerId']).toBeNull();
      }));
    });
  });

  describe('getDataToStore', () => {
    it('should read from rendered tabs', () => {
      attachAll();
      component.activeTab = 'Work Assignment';
      expect(component['getDataToStore']()).toEqual({
        Title: 'Concurrent Review Staff Assignment',
        activeTab: 'Work Assignment',
        pendingReviews: { pr: 1 },
        rescheduleReviews: { rr: 1 },
        reassignmentProcessing: { rp: 1 },
        workAssignment: { wa: 1 },
        assignmentDefinition: { ad: 1 },
      } as any);
    });

    it('should fall back to cached data when tabs are not rendered', () => {
      component['cachedPendingReviews'] = { c: 1 } as any;
      component['cachedRescheduleReviews'] = { c: 2 } as any;
      component['cachedReassignmentProcessing'] = { c: 3 } as any;
      component['cachedWorkAssignment'] = { c: 4 } as any;
      component['cachedAssignmentDefinition'] = { c: 5 } as any;
      const data = component['getDataToStore']();
      expect(data.pendingReviews).toEqual({ c: 1 } as any);
      expect(data.rescheduleReviews).toEqual({ c: 2 } as any);
      expect(data.reassignmentProcessing).toEqual({ c: 3 } as any);
      expect(data.workAssignment).toEqual({ c: 4 } as any);
      expect(data.assignmentDefinition).toEqual({ c: 5 } as any);
    });

    it('should fall back to cached data when tabs return null', () => {
      const children = attachAll();
      children.pendingReviews.getDataToStore.and.returnValue(null);
      children.rescheduleReviews.getDataToStore.and.returnValue(null);
      children.reassignmentProcessing.getDataToStore.and.returnValue(null);
      children.workAssignment.getDataToStore.and.returnValue(null);
      children.definitionComponent.getDataToStore.and.returnValue(null);
      component['cachedPendingReviews'] = { c: 1 } as any;
      expect(component['getDataToStore']().pendingReviews).toEqual({ c: 1 } as any);
    });
  });

  describe('activeTabIndex', () => {
    it('should return index among accessible tabs', () => {
      grantedCodes = ['URP', 'URSD'];
      component['setTabAccess']();
      component.activeTab = 'Assignment Definition';
      expect(component.activeTabIndex).toBe(1);
    });

    it('should return 0 when active tab not found', () => {
      component['setTabAccess']();
      component.activeTab = 'Nope';
      expect(component.activeTabIndex).toBe(0);
    });
  });

  describe('isTabAccessible', () => {
    it('should return false for unknown tab and flag for known tab', () => {
      component['setTabAccess']();
      expect(component['isTabAccessible']('Unknown')).toBeFalse();
      expect(component['isTabAccessible']('Work Assignment')).toBeTrue();
    });
  });

  describe('ngAfterViewInit / scrollActiveTabIntoView', () => {
    let originalRO: any;
    beforeEach(() => {
      originalRO = (window as any).ResizeObserver;
    });
    afterEach(() => {
      (window as any).ResizeObserver = originalRO;
    });

    it('should do nothing without a tabs host', () => {
      component.ngAfterViewInit();
      expect(component['tabsResizeObserver']).toBeUndefined();
    });

    it('should do nothing when ResizeObserver is unavailable', () => {
      (window as any).ResizeObserver = undefined;
      component['tabsHost'] = { nativeElement: document.createElement('div') };
      component.ngAfterViewInit();
      expect(component['tabsResizeObserver']).toBeUndefined();
    });

    it('should observe the tabs host and scroll the selected tab into view on resize', () => {
      let callback: () => void;
      const observe = jasmine.createSpy('observe');
      const disconnect = jasmine.createSpy('disconnect');
      (window as any).ResizeObserver = class {
        constructor(cb: () => void) {
          callback = cb;
        }
        observe = observe;
        disconnect = disconnect;
      };
      const host = document.createElement('div');
      const selected = document.createElement('div');
      selected.className = 'sympl-tab__header--selected';
      selected.scrollIntoView = jasmine.createSpy('scrollIntoView');
      host.appendChild(selected);
      component['tabsHost'] = { nativeElement: host };
      component.ngAfterViewInit();
      expect(observe).toHaveBeenCalledWith(host);
      callback();
      expect(selected.scrollIntoView).toHaveBeenCalledWith({ inline: 'nearest', block: 'nearest' });
      component.ngOnDestroy();
      expect(disconnect).toHaveBeenCalled();
    });

    it('should tolerate missing selected header and missing host', () => {
      component['tabsHost'] = { nativeElement: document.createElement('div') };
      expect(() => component['scrollActiveTabIntoView']()).not.toThrow();
      component['tabsHost'] = undefined;
      expect(() => component['scrollActiveTabIntoView']()).not.toThrow();
    });
  });

  describe('saveDisabled', () => {
    it('Pending Reviews: delegates, defaults true', () => {
      component.activeTab = 'Pending Reviews';
      expect(component.saveDisabled).toBeTrue();
      component.pendingReviews = makePending();
      expect(component.saveDisabled).toBeFalse();
    });

    it('Reschedule Reviews: delegates, defaults true', () => {
      component.activeTab = 'Reschedule Reviews';
      expect(component.saveDisabled).toBeTrue();
      component.rescheduleReviews = makeReschedule();
      expect(component.saveDisabled).toBeFalse();
    });

    it('Work Assignment: delegates, defaults true', () => {
      component.activeTab = 'Work Assignment';
      expect(component.saveDisabled).toBeTrue();
      component.workAssignment = makeWork();
      expect(component.saveDisabled).toBeFalse();
    });

    it('Assignment Definition: follows inquiry mode, defaults false', () => {
      component.activeTab = 'Assignment Definition';
      expect(component.saveDisabled).toBeFalse();
      component.definitionComponent = makeDefinition({ isInquiryMode: true });
      expect(component.saveDisabled).toBeTrue();
    });

    it('other tab: false', () => {
      component.activeTab = 'Reassignment Processing';
      expect(component.saveDisabled).toBeFalse();
    });
  });

  describe('hasUnsavedChanges / ngDoCheck', () => {
    it('should be false with no tabs', () => {
      expect(component.hasUnsavedChanges).toBeFalse();
    });

    it('should be false when no tab is dirty', () => {
      attachAll();
      expect(component.hasUnsavedChanges).toBeFalse();
    });

    ['pendingReviews', 'rescheduleReviews', 'workAssignment', 'definitionComponent'].forEach((key) => {
      it(`should be true when ${key} is dirty`, () => {
        const children = attachAll();
        children[key].isDirty = true;
        expect(component.hasUnsavedChanges).toBeTrue();
      });
    });

    it('ngDoCheck should push dirty flag only on change', () => {
      component.footerItemIndex = 3;
      component.ngDoCheck();
      expect(openItemsService.setItemIsDirty).not.toHaveBeenCalled();
      const children = attachAll();
      children.pendingReviews.isDirty = true;
      component.ngDoCheck();
      expect(openItemsService.setItemIsDirty).toHaveBeenCalledWith(3, true);
      component.ngDoCheck();
      expect(openItemsService.setItemIsDirty).toHaveBeenCalledTimes(1);
    });
  });

  describe('saveForm', () => {
    it('Assignment Definition triggers save without close', () => {
      const children = attachAll();
      component.activeTab = 'Assignment Definition';
      component.saveForm();
      expect(children.definitionComponent.triggerSave).toHaveBeenCalledWith(false);
    });

    it('Work Assignment triggers save without close', () => {
      const children = attachAll();
      component.activeTab = 'Work Assignment';
      component.saveForm();
      expect(children.workAssignment.triggerSave).toHaveBeenCalledWith(false);
    });

    it('Pending Reviews saves and clears dirty', () => {
      const children = attachAll();
      children.pendingReviews.isDirty = true;
      component.activeTab = 'Pending Reviews';
      component.saveForm();
      expect(children.pendingReviews.isDirty).toBeFalse();
    });

    it('Pending Reviews tolerates save returning nothing', () => {
      const children = attachAll();
      children.pendingReviews.save.and.returnValue(undefined);
      component.activeTab = 'Pending Reviews';
      expect(() => component.saveForm()).not.toThrow();
    });

    it('Reschedule Reviews saves and clears dirty', () => {
      const children = attachAll();
      children.rescheduleReviews.isDirty = true;
      component.activeTab = 'Reschedule Reviews';
      component.saveForm();
      expect(children.rescheduleReviews.isDirty).toBeFalse();
    });

    it('tolerates missing tab components and other tabs', () => {
      ['Assignment Definition', 'Work Assignment', 'Pending Reviews', 'Reschedule Reviews', 'Reassignment Processing'].forEach(
        (tab) => {
          component.activeTab = tab;
          expect(() => component.saveForm()).not.toThrow();
        }
      );
    });
  });

  describe('saveAndClose', () => {
    beforeEach(() => {
      component.footerItemIndex = 3;
    });

    it('Assignment Definition triggers save with close', () => {
      const children = attachAll();
      component.activeTab = 'Assignment Definition';
      component.saveAndClose();
      expect(children.definitionComponent.triggerSave).toHaveBeenCalledWith(true);
      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('Work Assignment triggers save with close', () => {
      const children = attachAll();
      component.activeTab = 'Work Assignment';
      component.saveAndClose();
      expect(children.workAssignment.triggerSave).toHaveBeenCalledWith(true);
    });

    it('Pending Reviews saves then closes', () => {
      attachAll();
      component.activeTab = 'Pending Reviews';
      component.saveAndClose();
      expect(router.navigate).toHaveBeenCalledWith(['/home']);
    });

    it('Reschedule Reviews saves then closes', () => {
      attachAll();
      component.activeTab = 'Reschedule Reviews';
      component.saveAndClose();
      expect(router.navigate).toHaveBeenCalled();
    });

    it('missing tab components do not throw', () => {
      ['Assignment Definition', 'Work Assignment', 'Pending Reviews', 'Reschedule Reviews'].forEach((tab) => {
        component.activeTab = tab;
        expect(() => component.saveAndClose()).not.toThrow();
      });
      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('other tab closes immediately', () => {
      component.activeTab = 'Reassignment Processing';
      component.saveAndClose();
      expect(router.navigate).toHaveBeenCalled();
    });
  });

  describe('saveThenResolve', () => {
    let subject: Subject<boolean>;
    let results: boolean[];
    beforeEach(() => {
      subject = new Subject<boolean>();
      results = [];
      subject.subscribe((v) => results.push(v));
    });

    it('Assignment Definition resolves on saveComplete', () => {
      const children = attachAll();
      component.activeTab = 'Assignment Definition';
      component['saveThenResolve'](subject);
      expect(children.definitionComponent.triggerSave).toHaveBeenCalledWith(true);
      expect(results).toEqual([]);
      children.definitionComponent.saveComplete.next(true);
      expect(results).toEqual([true]);
      expect(component['isClosing']).toBeTrue();
    });

    it('Work Assignment resolves on saveComplete', () => {
      const children = attachAll();
      component.activeTab = 'Work Assignment';
      component['saveThenResolve'](subject);
      children.workAssignment.saveComplete.next(true);
      expect(results).toEqual([true]);
    });

    it('Pending Reviews resolves on save', () => {
      attachAll();
      component.activeTab = 'Pending Reviews';
      component['saveThenResolve'](subject);
      expect(results).toEqual([true]);
    });

    it('Reschedule Reviews resolves on save', () => {
      attachAll();
      component.activeTab = 'Reschedule Reviews';
      component['saveThenResolve'](subject);
      expect(results).toEqual([true]);
    });

    it('missing components for Pending/Reschedule do nothing', () => {
      component.activeTab = 'Pending Reviews';
      component['saveThenResolve'](subject);
      component.activeTab = 'Reschedule Reviews';
      component['saveThenResolve'](subject);
      expect(results).toEqual([]);
    });

    it('missing Definition/Work components resolve immediately', () => {
      component.activeTab = 'Assignment Definition';
      component['saveThenResolve'](subject);
      expect(results).toEqual([true]);
    });

    it('Work Assignment without component resolves immediately', () => {
      component.activeTab = 'Work Assignment';
      component['saveThenResolve'](subject);
      expect(results).toEqual([true]);
    });
  });

  describe('misc handlers', () => {
    it('loadHelpDocument calls help service', () => {
      component.loadHelpDocument();
      expect(helpService.loadHelpDocument).toHaveBeenCalledWith('');
    });

    it('onTabSaveComplete closes only when asked', () => {
      component.onTabSaveComplete(false);
      expect(router.navigate).not.toHaveBeenCalled();
      component.onTabSaveComplete(true);
      expect(router.navigate).toHaveBeenCalled();
    });

    it('onAssignmentModeChange inverts flag', () => {
      component.onAssignmentModeChange(true);
      expect(component.assignmentFieldModeActive).toBeFalse();
      component.onAssignmentModeChange(false);
      expect(component.assignmentFieldModeActive).toBeTrue();
    });
  });

  describe('closeFormWithoutWarning', () => {
    it('with tabs: releases locks and discards work assignment state', () => {
      const children = attachAll();
      component.footerItemIndex = 3;
      component['closeFormWithoutWarning']();
      expect(component['isClosing']).toBeTrue();
      expect(sidebarCommentsService.setAssignmentRulesSidebarStatus).toHaveBeenCalledWith(false);
      expect(sidebarCommentsService.setFacilityAssignmentSidebarStatus).toHaveBeenCalledWith(false);
      expect(sidebarCommentsService.setWorkAssignmentSidebarStatus).toHaveBeenCalledWith(false);
      expect(sidebarCommentsService.setRescheduleReviewSidebarStatus).toHaveBeenCalledWith(false);
      expect(children.definitionComponent.releaseLock).toHaveBeenCalled();
      expect(children.workAssignment.releaseLock).toHaveBeenCalled();
      expect(children.workAssignment.discardStoredState).toHaveBeenCalled();
      expect(openItemsService.removeItem).toHaveBeenCalledWith(3);
      expect(sessionStorageService.removeItem).toHaveBeenCalledWith('OpenItems|3');
      expect(router.navigate).toHaveBeenCalledWith(['/home']);
    });

    it('without tabs: removes work assignment storage keys', () => {
      component['closeFormWithoutWarning']();
      expect(sessionStorageService.removeItem).toHaveBeenCalledWith(WORK_ASSIGNMENT_STORAGE_KEY);
      expect(sessionStorageService.removeItem).toHaveBeenCalledWith(WORK_ASSIGNMENT_UNCONFIGURED_STORAGE_KEY);
    });

    it('without tabs and without session storage does not throw', () => {
      component['sessionStorage'] = null;
      spyOn(component, 'purgeSelf');
      expect(() => component['closeFormWithoutWarning']()).not.toThrow();
    });
  });

  describe('cancelForm', () => {
    let modalRef: any;
    let children: any;

    beforeEach(() => {
      children = attachAll();
      children.pendingReviews.isDirty = true;
      modalRef = { hide: jasmine.createSpy('hide'), content: { formsaved: true, value: 'Save' } };
      modalService.show.and.returnValue(modalRef);
    });

    it('closes immediately when nothing is dirty', () => {
      children.pendingReviews.isDirty = false;
      component.cancelForm();
      expect(modalService.show).not.toHaveBeenCalled();
      expect(router.navigate).toHaveBeenCalled();
    });

    it('closes immediately when closeDirtyForm is true', () => {
      component.cancelForm(true);
      expect(modalService.show).not.toHaveBeenCalled();
      expect(router.navigate).toHaveBeenCalled();
    });

    it('shows the warning modal when dirty', () => {
      component.cancelForm();
      expect(modalService.show).toHaveBeenCalledWith(MessageComponent, jasmine.objectContaining({ ignoreBackdropClick: true }));
    });

    it('does not reopen while a modal is already shown', () => {
      component['saveWarningRef'] = { hide: jasmine.createSpy('hide'), content: { formclosed: false } } as any;
      component.cancelForm();
      expect(modalService.show).not.toHaveBeenCalled();
    });

    it('reopens when the previous modal was closed', () => {
      component['saveWarningRef'] = { content: { formclosed: true } } as any;
      component.cancelForm();
      expect(modalService.show).toHaveBeenCalled();
    });

    it('reopens check tolerates missing content', () => {
      component['saveWarningRef'] = { hide: jasmine.createSpy('hide') } as any;
      component.cancelForm();
      expect(modalService.show).not.toHaveBeenCalled();
    });

    it('does not open when other modals are open', () => {
      modalService.getModalsCount.and.returnValue(1);
      component.cancelForm();
      expect(modalService.show).not.toHaveBeenCalled();
      // no warning ref -> onHide does nothing
      modalService.onHide.next(null);
      expect(router.navigate).not.toHaveBeenCalled();
    });

    ['Assignment Definition', 'Work Assignment', 'Pending Reviews'].forEach((tab) => {
      it(`Save on ${tab} saves in place`, () => {
        component.activeTab = tab;
        spyOn(component, 'saveForm');
        spyOn(component, 'saveAndClose');
        component.cancelForm();
        modalService.onHide.next(null);
        expect(modalRef.hide).toHaveBeenCalled();
        expect(component.saveForm).toHaveBeenCalled();
        expect(component.saveAndClose).not.toHaveBeenCalled();
      });
    });

    it('Save on Reschedule Reviews saves and closes', () => {
      component.activeTab = 'Reschedule Reviews';
      spyOn(component, 'saveAndClose');
      component.cancelForm();
      modalService.onHide.next(null);
      expect(component.saveAndClose).toHaveBeenCalled();
    });

    it('Discard closes without warning', () => {
      modalRef.content.value = 'Discard';
      component.cancelForm();
      modalService.onHide.next(null);
      expect(router.navigate).toHaveBeenCalled();
    });

    it('Cancel stays on the page', () => {
      modalRef.content.value = 'Cancel';
      spyOn(component, 'saveForm');
      component.cancelForm();
      modalService.onHide.next(null);
      expect(router.navigate).not.toHaveBeenCalled();
      expect(component.saveForm).not.toHaveBeenCalled();
    });

    it('does nothing when modal closed without formsaved', () => {
      modalRef.content.formsaved = false;
      component.cancelForm();
      modalService.onHide.next(null);
      expect(modalRef.hide).toHaveBeenCalled();
      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('does nothing when modal has no content', () => {
      modalRef.content = undefined;
      component.cancelForm();
      modalService.onHide.next(null);
      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('handles onHide emitting synchronously before the subscription is stored', () => {
      const replay = new ReplaySubject<any>(1);
      replay.next(null);
      modalService.onHide = replay;
      modalRef.content.value = 'Discard';
      component.cancelForm();
      expect(router.navigate).toHaveBeenCalled();
    });
  });

  describe('onTabSelect', () => {
    beforeEach(() => {
      component.footerItemIndex = 3;
    });

    it('ignores empty and current tab names', () => {
      const children = attachAll();
      component.onTabSelect('');
      component.onTabSelect('Pending Reviews');
      expect(children.definitionComponent.onTabDeactivated).not.toHaveBeenCalled();
      expect(openItemsService.setItemDescription).not.toHaveBeenCalled();
    });

    it('switching to Work Assignment activates it and deactivates others', () => {
      const children = attachAll();
      component.onTabSelect('Work Assignment');
      expect(children.definitionComponent.onTabDeactivated).toHaveBeenCalled();
      expect(children.workAssignment.onTabDeactivated).not.toHaveBeenCalled();
      expect(children.rescheduleReviews.onTabDeactivated).toHaveBeenCalled();
      expect(children.workAssignment.onTabActivated).toHaveBeenCalled();
      expect(component.activeTab).toBe('Work Assignment');
      expect(component['previousTab']).toBe('Pending Reviews');
      expect(openItemsService.setItemDescription).toHaveBeenCalledWith(3, 'Work Assignment');
    });

    it('switching to Assignment Definition activates it', () => {
      const children = attachAll();
      component.onTabSelect('Assignment Definition');
      expect(children.definitionComponent.onTabDeactivated).not.toHaveBeenCalled();
      expect(children.workAssignment.onTabDeactivated).toHaveBeenCalled();
      expect(children.definitionComponent.onTabActivated).toHaveBeenCalled();
    });

    it('switching to Reschedule Reviews activates it', () => {
      const children = attachAll();
      component.onTabSelect('Reschedule Reviews');
      expect(children.rescheduleReviews.onTabDeactivated).not.toHaveBeenCalled();
      expect(children.rescheduleReviews.onTabActivated).toHaveBeenCalled();
    });

    it('without tab components closes the work assignment sidebar directly', () => {
      component.onTabSelect('Reassignment Processing');
      expect(sidebarCommentsService.setWorkAssignmentSidebarStatus).toHaveBeenCalledWith(false);
      component.onTabSelect('Work Assignment');
      component.onTabSelect('Assignment Definition');
      component.onTabSelect('Reschedule Reviews');
      expect(component.activeTab).toBe('Reschedule Reviews');
    });
  });

  describe('onDefinitionLockCancelled', () => {
    beforeEach(() => {
      component.footerItemIndex = 3;
      component['setTabAccess']();
    });

    it('returns to the previous accessible tab', () => {
      component.onTabSelect('Work Assignment');
      component.onTabSelect('Assignment Definition');
      component.onDefinitionLockCancelled();
      expect(component.activeTab).toBe('Work Assignment');
    });

    it('falls back to first accessible tab when previous was Assignment Definition', () => {
      component.activeTab = 'Assignment Definition';
      component['previousTab'] = 'Assignment Definition';
      component.onDefinitionLockCancelled();
      expect(component.activeTab).toBe('Pending Reviews');
    });

    it('falls back to first accessible tab when previous is not accessible', () => {
      grantedCodes = ['URS', 'URSD'];
      component['setTabAccess']();
      component.activeTab = 'Assignment Definition';
      component['previousTab'] = 'Pending Reviews';
      component.onDefinitionLockCancelled();
      expect(component.activeTab).toBe('Work Assignment');
    });

    it('does nothing when no tab is accessible', () => {
      grantedCodes = [];
      component['setTabAccess']();
      component.activeTab = 'Assignment Definition';
      component['previousTab'] = 'Pending Reviews';
      spyOn(component, 'onTabSelect');
      component.onDefinitionLockCancelled();
      expect(component.onTabSelect).not.toHaveBeenCalled();
    });
  });

  describe('persistence / ngOnDestroy', () => {
    it('pagehide persists state when logged in', () => {
      component.footerItemIndex = 3;
      component.pagehideHandler();
      expect(sessionStorageService.setItem).toHaveBeenCalledWith('OpenItems|3', jasmine.any(Object));
    });

    it('does not persist when logged out', () => {
      component.footerItemIndex = 3;
      authenticationService.isUserLoggedIn.and.returnValue(false);
      component.pagehideHandler();
      expect(sessionStorageService.setItem).not.toHaveBeenCalled();
    });

    it('does not persist when closing', () => {
      component.footerItemIndex = 3;
      component['isClosing'] = true;
      component.pagehideHandler();
      expect(sessionStorageService.setItem).not.toHaveBeenCalled();
    });

    it('ngOnDestroy clears pending timer, hides modal and unsubscribes', () => {
      const ref = { hide: jasmine.createSpy('hide') };
      const sub = { unsubscribe: jasmine.createSpy('unsubscribe') };
      component['saveWarningRef'] = ref as any;
      component['cancelSubscription'] = sub;
      component['restoreTimerId'] = setTimeout(() => {}, 10000);
      component.footerItemIndex = 3;
      component.ngOnDestroy();
      expect(component['restoreTimerId']).toBeNull();
      expect(ref.hide).toHaveBeenCalled();
      expect(component['saveWarningRef']).toBeNull();
      expect(sub.unsubscribe).toHaveBeenCalled();
      expect(sessionStorageService.setItem).toHaveBeenCalled();
    });

    it('ngOnDestroy with nothing to clean up', () => {
      expect(() => component.ngOnDestroy()).not.toThrow();
    });
  });
});
