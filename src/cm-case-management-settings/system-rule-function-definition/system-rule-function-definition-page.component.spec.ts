import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { CommonModule, Location } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { BehaviorSubject, of } from 'rxjs';
import { OpenitemsService } from 'src/cm-services/public-api';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { SystemRuleFunctionDefinitionPageComponent } from './system-rule-function-definition-page.component';
import { SystemRuleFunctionDefinitionComponent } from './system-rule-function-definition.component';

describe('SystemRuleFunctionDefinitionPageComponent', () => {
  let fixture: ComponentFixture<SystemRuleFunctionDefinitionPageComponent>;
  let component: SystemRuleFunctionDefinitionPageComponent;
  let openItemsService: jasmine.SpyObj<OpenitemsService>;
  let sessionStorage: jasmine.SpyObj<SessionStorageService>;
  let router: jasmine.SpyObj<Router>;
  let pillClose$: BehaviorSubject<{ id: number } | null>;
  let patientService: { clearPatient: jasmine.Spy };
  let helpService: { loadHelpDocument: jasmine.Spy };
  let loggedIn: boolean;
  let storedData: unknown;
  let child: jasmine.SpyObj<SystemRuleFunctionDefinitionComponent>;

  beforeEach(async () => {
    loggedIn = true;
    storedData = null;
    pillClose$ = new BehaviorSubject<{ id: number } | null>(null);

    openItemsService = jasmine.createSpyObj<OpenitemsService>(
      'OpenitemsService',
      [
        'getItemList',
        'getItemIndexByProp',
        'registerItem',
        'selectItem',
        'setItemRoute',
        'removeItem',
        'getTraversalIndex',
        'getItemProp',
        'getPreviousAvailablePill',
        'setItemLockId',
      ],
      { pillCloseEvent: pillClose$, accessArray: [] } as never
    );
    openItemsService.getItemList.and.returnValue([{ name: 'Home' }] as never);
    openItemsService.getItemIndexByProp.and.returnValue(4);
    openItemsService.registerItem.and.returnValue(4);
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

    router = jasmine.createSpyObj<Router>('Router', ['navigate']);
    patientService = { clearPatient: jasmine.createSpy('clearPatient') };
    helpService = { loadHelpDocument: jasmine.createSpy('loadHelpDocument') };

    child = jasmine.createSpyObj<SystemRuleFunctionDefinitionComponent>('SystemRuleFunctionDefinitionComponent', [
      'onCancel',
      'onSave',
      'getDataToStore',
      'assignDataFromStorage',
    ]);
    child.onSave.and.returnValue(of(true));
    child.getDataToStore.and.returnValue({ filterText: 'x', currentPage: 1, pendingState: {} });

    await TestBed.configureTestingModule({
      imports: [SystemRuleFunctionDefinitionPageComponent],
      providers: [
        { provide: OpenitemsService, useValue: openItemsService },
        { provide: SessionStorageService, useValue: sessionStorage },
        { provide: Router, useValue: router },
        { provide: BsModalService, useValue: { show: jasmine.createSpy('show') } },
        { provide: FieldRulesService, useValue: { showRules$: of(false), setShowRules: () => undefined } },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: new Map() } } },
        { provide: Location, useValue: jasmine.createSpyObj<Location>('Location', ['go']) },
        { provide: PatientService, useValue: patientService },
        { provide: HelpService, useValue: helpService },
        { provide: AuthenticationService, useValue: { isUserLoggedIn: () => loggedIn } },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(SystemRuleFunctionDefinitionPageComponent, {
        set: { imports: [CommonModule], schemas: [NO_ERRORS_SCHEMA], template: '' },
      })
      .compileComponents();

    fixture = TestBed.createComponent(SystemRuleFunctionDefinitionPageComponent);
    component = fixture.componentInstance;
  });

  describe('ngOnInit', () => {
    it('should clear the patient, set the function code and select the existing pill', () => {
      fixture.detectChanges();

      expect(component.functionCode).toBe('SRF' as never);
      expect(patientService.clearPatient).toHaveBeenCalled();
      expect(component.footerItemIndex).toBe(4);
      expect(openItemsService.selectItem).toHaveBeenCalledWith(4);
      expect(component.title).toBe('System Rule Definition');
    });

    it('should register a new pill and skip restoring when none is found', () => {
      openItemsService.getItemIndexByProp.and.returnValue(-1);
      storedData = { Title: 'Other' };

      fixture.detectChanges();

      expect(openItemsService.registerItem).toHaveBeenCalled();
      expect(sessionStorage.getItemAsValue).not.toHaveBeenCalled();
      expect(component.title).toBe('System Rule Definition');
    });

    it('should do nothing more when a found pill has no stored data', () => {
      fixture.detectChanges();

      expect(sessionStorage.getItemAsValue).toHaveBeenCalled();
      expect(component['restoreTimerId']).toBeNull();
    });

    it('should restore the title and hand the grid state to the child on the next tick', fakeAsync(() => {
      const grid = { filterText: 'abc', currentPage: 2 };
      storedData = { Title: 'Stored', grid };

      fixture.detectChanges();
      component.srfChild = child;
      tick();

      expect(component.title).toBe('Stored');
      expect(child.assignDataFromStorage).toHaveBeenCalledWith(grid);
      expect(component['restoreTimerId']).toBeNull();
    }));

    it('should keep the default title and not schedule a restore without grid state', () => {
      storedData = {};

      fixture.detectChanges();

      expect(component.title).toBe('System Rule Definition');
      expect(component['restoreTimerId']).toBeNull();
    });

    it('should tolerate the child not existing when the restore runs', fakeAsync(() => {
      storedData = { Title: 'Stored', grid: {} };

      fixture.detectChanges();
      component.srfChild = undefined;

      expect(() => tick()).not.toThrow();
    }));

    it('should ignore a missing stored entity passed to assignDataFromStorage', () => {
      component['assignDataFromStorage'](null);

      expect(component.title).toBe('System Rule Definition');
    });

    it('should close the form when its own pill close event fires', () => {
      fixture.detectChanges();
      component.srfChild = child;

      pillClose$.next({ id: 4 });

      expect(child.onCancel).toHaveBeenCalled();
      expect(router.navigate).toHaveBeenCalledWith(['/home']);
    });

    it('should ignore close events for other pills', () => {
      fixture.detectChanges();

      pillClose$.next({ id: 1 });

      expect(router.navigate).not.toHaveBeenCalled();
    });
  });

  describe('actions', () => {
    beforeEach(() => {
      fixture.detectChanges();
      component.srfChild = child;
    });

    it('should register the acquired lock on the pill', () => {
      component.onLockAcquired(12);

      expect(openItemsService.setItemLockId).toHaveBeenCalledWith(4, 12);
    });

    it('should cancel: reset the grid, clear the lock, purge and navigate', () => {
      component.cancelForm();

      expect(child.onCancel).toHaveBeenCalled();
      expect(openItemsService.setItemLockId).toHaveBeenCalledWith(4, 0);
      expect(openItemsService.removeItem).toHaveBeenCalledWith(4);
      expect(sessionStorage.removeItem).toHaveBeenCalledWith(component.openItemKey);
      expect(router.navigate).toHaveBeenCalledWith(['/home']);
    });

    it('should cancel without a child', () => {
      component.srfChild = undefined;

      component.cancelForm();

      expect(router.navigate).toHaveBeenCalled();
    });

    it('should save through the child', () => {
      component.saveForm();

      expect(child.onSave).toHaveBeenCalled();
      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('should tolerate saving without a child', () => {
      component.srfChild = undefined;

      expect(() => component.saveForm()).not.toThrow();
      expect(() => component.saveAndCloseForm()).not.toThrow();
    });

    it('should close after a successful save and close', () => {
      component.saveAndCloseForm();

      expect(router.navigate).toHaveBeenCalledWith(['/home']);
    });

    it('should keep the pill open when the save is not completed', () => {
      child.onSave.and.returnValue(of(false));

      component.saveAndCloseForm();

      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('should load the help document', () => {
      component.loadHelpDocument();

      expect(helpService.loadHelpDocument).toHaveBeenCalledWith('');
    });
  });

  describe('state persistence', () => {
    beforeEach(() => {
      fixture.detectChanges();
      component.srfChild = child;
    });

    it('should store the title and grid state on pagehide', () => {
      component.pagehideHandler();

      expect(sessionStorage.setItem).toHaveBeenCalledWith(
        component.openItemKey,
        jasmine.objectContaining({ Title: 'System Rule Definition', grid: { filterText: 'x', currentPage: 1, pendingState: {} } })
      );
    });

    it('should store undefined grid state without a child', () => {
      component.srfChild = undefined;

      component.pagehideHandler();

      expect(sessionStorage.setItem).toHaveBeenCalledWith(
        component.openItemKey,
        jasmine.objectContaining({ grid: undefined })
      );
    });

    it('should not persist when the user is logged out', () => {
      loggedIn = false;

      component.pagehideHandler();

      expect(sessionStorage.setItem).not.toHaveBeenCalled();
    });

    it('should not persist once the pill is closing', () => {
      component.cancelForm();

      fixture.destroy();

      expect(sessionStorage.setItem).not.toHaveBeenCalled();
    });

    it('should persist on destroy', () => {
      fixture.destroy();

      expect(sessionStorage.setItem).toHaveBeenCalled();
    });
  });

  it('should clear a pending restore timer on destroy', fakeAsync(() => {
    storedData = { Title: 'Stored', grid: {} };
    fixture.detectChanges();
    component.srfChild = child;
    expect(component['restoreTimerId']).not.toBeNull();

    fixture.destroy();
    tick();

    expect(component['restoreTimerId']).toBeNull();
    expect(child.assignDataFromStorage).not.toHaveBeenCalled();
  }));
});
