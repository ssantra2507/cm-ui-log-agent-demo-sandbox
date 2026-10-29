import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { of, throwError, Subject } from 'rxjs';
import { MessageQueueService } from 'projects/cm-midas-api';
import { HelpService } from 'src/cm-help/service/help.service';
import { AccessLogService, AuthenticationService, OpenitemsService, PatientService } from 'src/cm-services/public-api';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { EnvironmentService } from 'src/cm-services/core/environment.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { MessageQueueDetailModalComponent } from './message-queue-detail-modal/message-queue-detail-modal.component';
import { MessageQueueComponent } from './message-queue.component';

describe('MessageQueueComponent', () => {
  let component: MessageQueueComponent;
  let fixture: ComponentFixture<MessageQueueComponent>;

  let openItemsServiceMock: jasmine.SpyObj<OpenitemsService> & { pillCloseEvent: Subject<{ id: number }> };
  // Plain spies: the generated API methods are overloaded (body/response/events), which SpyObj cannot type.
  let messageQueueServiceMock: Record<keyof Pick<MessageQueueService, 'buildQueuesString' | 'anyTypeChecked' | 'getMessageQueueMessages' | 'getMessageQueueBackupLogs' | 'getMessageQueueCounts' | 'getMessageQueueError'>, jasmine.Spy>;
  let patientServiceMock: jasmine.SpyObj<PatientService>;
  let authenticationServiceMock: { isUserLoggedIn: jasmine.Spy; loggedIn: boolean };
  let accesslogServiceMock: jasmine.SpyObj<AccessLogService>;
  let helpServiceMock: jasmine.SpyObj<HelpService>;
  let sessionStorageMock: jasmine.SpyObj<SessionStorageService>;
  let routerMock: jasmine.SpyObj<Router>;
  let modalServiceMock: jasmine.SpyObj<BsModalService>;
  let toastServiceMock: jasmine.SpyObj<ToastNotificationService>;
  let environmentServiceMock: { Config: { DBServerNameSpace: string } };

  const message = { Code: '1', Message: 'm', Queue: 'E', Date: '1/1/2026', Time: '10:00' };

  beforeEach(async () => {
    openItemsServiceMock = jasmine.createSpyObj(
      'OpenitemsService',
      [
        'getItemList',
        'registerItem',
        'setItemRoute',
        'removeItem',
        'getItemIndexByProp',
        'selectItem',
        'getTraversalIndex',
        'getItemProp',
        'getPreviousAvailablePill',
      ],
      { accessArray: [], pillCloseEvent: new Subject<{ id: number }>() }
    ) as unknown as jasmine.SpyObj<OpenitemsService> & { pillCloseEvent: Subject<{ id: number }> };
    openItemsServiceMock.getItemList.and.returnValue([{ name: 'Home' }] as unknown as []);
    openItemsServiceMock.getItemIndexByProp.and.returnValue(-1);
    openItemsServiceMock.registerItem.and.returnValue(3);
    openItemsServiceMock.getTraversalIndex.and.returnValue(-1);
    openItemsServiceMock.getPreviousAvailablePill.and.returnValue(0);
    openItemsServiceMock.getItemProp.and.returnValue('/home');

    messageQueueServiceMock = jasmine.createSpyObj<typeof messageQueueServiceMock>('MessageQueueService', [
      'buildQueuesString',
      'anyTypeChecked',
      'getMessageQueueMessages',
      'getMessageQueueBackupLogs',
      'getMessageQueueCounts',
      'getMessageQueueError',
    ]);
    messageQueueServiceMock.buildQueuesString.and.returnValue('E');
    messageQueueServiceMock.anyTypeChecked.and.callFake((selection) => Object.values(selection).some(Boolean));
    messageQueueServiceMock.getMessageQueueMessages.and.returnValue(of({ Messages: [], NumberFound: 0, NumberReturned: 0 }));
    messageQueueServiceMock.getMessageQueueBackupLogs.and.returnValue(of({ Server: 's', Folder: 'f', Logs: [] }));
    messageQueueServiceMock.getMessageQueueCounts.and.returnValue(
      of({ Error: 1, HighPriority: 2, LowPriority: 3, Interface: 4, Backup: 5 })
    );
    messageQueueServiceMock.getMessageQueueError.and.returnValue(of({ Code: '1', Variables: [] }));

    patientServiceMock = jasmine.createSpyObj('PatientService', ['clearPatient']);

    authenticationServiceMock = { isUserLoggedIn: jasmine.createSpy('isUserLoggedIn').and.returnValue(true), loggedIn: true };

    accesslogServiceMock = jasmine.createSpyObj('AccessLogService', ['setAccessLogAction', 'addAuditLog']);
    accesslogServiceMock.setAccessLogAction.and.returnValue({ Action: 'A' } as unknown as ReturnType<
      AccessLogService['setAccessLogAction']
    >);
    accesslogServiceMock.addAuditLog.and.returnValue(of(1));

    helpServiceMock = jasmine.createSpyObj('HelpService', ['loadHelpDocument']);

    sessionStorageMock = jasmine.createSpyObj('SessionStorageService', [
      'getItemAsValue',
      'getItemAsString',
      'setItem',
      'removeItem',
    ]);
    sessionStorageMock.getItemAsValue.and.returnValue(null);

    routerMock = jasmine.createSpyObj('Router', ['navigate']);
    modalServiceMock = jasmine.createSpyObj('BsModalService', ['getModalsCount', 'hide', 'show']);
    toastServiceMock = jasmine.createSpyObj('ToastNotificationService', ['genericToast', 'ErrorToast']);
    environmentServiceMock = { Config: { DBServerNameSpace: 'NS' } };

    await TestBed.configureTestingModule({
      imports: [MessageQueueComponent],
      providers: [
        { provide: OpenitemsService, useValue: openItemsServiceMock },
        { provide: BsModalService, useValue: modalServiceMock },
        { provide: Router, useValue: routerMock },
        { provide: FieldRulesService, useValue: null },
        { provide: SessionStorageService, useValue: sessionStorageMock },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => 'ERR' } } } },
        { provide: PatientService, useValue: patientServiceMock },
        { provide: AuthenticationService, useValue: authenticationServiceMock },
        { provide: AccessLogService, useValue: accesslogServiceMock },
        { provide: HelpService, useValue: helpServiceMock },
        { provide: ToastNotificationService, useValue: toastServiceMock },
        { provide: EnvironmentService, useValue: environmentServiceMock },
      ],
    })
      // Imported ngx-bootstrap modules can provide their own BsModalService closer to the component.
      .overrideProvider(BsModalService, { useValue: modalServiceMock })
      // The component declares MessageQueueService in its own `providers`, so it must be overridden there.
      .overrideComponent(MessageQueueComponent, {
        set: { providers: [{ provide: MessageQueueService, useValue: messageQueueServiceMock }] },
      })
      .compileComponents();

    fixture = TestBed.createComponent(MessageQueueComponent);
    component = fixture.componentInstance;
  });

  // INITIAL STATE
  it('should be created', () => {
    expect(component).toBeTruthy();
  });

  describe('ngOnInit', () => {
    it('should clear patient context (CF-030 — no app-patheader on this non-patient screen)', () => {
      fixture.detectChanges();
      expect(patientServiceMock.clearPatient).toHaveBeenCalled();
    });

    it('should read the function code from the route param map', () => {
      fixture.detectChanges();
      expect(component.functionCode).toBe('ERR' as never);
    });

    it('should build the reactive form with all controls present', () => {
      fixture.detectChanges();
      expect(component.theForm.get('Error')).toBeTruthy();
      expect(component.theForm.get('StartDate')).toBeTruthy();
      expect(component.theForm.get('EndDate')).toBeTruthy();
      expect(component.theForm.get('Variables')).toBeTruthy();
    });

    it('should default both dates to today', () => {
      fixture.detectChanges();
      const now = new Date();
      const expected = `${now.getMonth() + 1}/${now.getDate()}/${now.getFullYear()}`;
      expect(component.theForm.get('StartDate').value).toBe(expected);
      expect(component.theForm.get('EndDate').value).toBe(expected);
    });

    it('should not restore stored data when no pill was found', () => {
      openItemsServiceMock.getItemIndexByProp.and.returnValue(-1);
      fixture.detectChanges();
      expect(component.results()).toBeNull();
    });

    it('should restore stored form value, variables, and results when an existing pill is found', () => {
      openItemsServiceMock.getItemIndexByProp.and.returnValue(3);
      sessionStorageMock.getItemAsValue.and.returnValue({
        FormValue: { Error: true },
        Variables: ['abc'],
        Results: [{ Code: '1', Message: 'm', Queue: 'E', Date: '1/1/2026', Time: '10:00' }],
        NumberFound: 1,
        Mode: 'messages',
        BackupLogs: [],
        BackupFolder: '',
        MessageCounts: { error: 1, highPriority: 2, lowPriority: 3, interfaceType: 4, backup: 5 },
        CurrentVariablesFilter: ['abc', 'DATABASE'],
      });

      fixture.detectChanges();

      expect(component.theForm.get('Error').value).toBeTrue();
      expect(component.variables.length).toBe(1);
      expect(component.results()?.length).toBe(1);
      expect(component.numberFound()).toBe(1);
      expect(component.hasQueried()).toBeTrue();
      expect(component.currentVariablesFilter()).toEqual(['abc', 'DATABASE']);
    });

    it('should restore MessageCounts without re-fetching them on init', () => {
      openItemsServiceMock.getItemIndexByProp.and.returnValue(3);
      sessionStorageMock.getItemAsValue.and.returnValue({
        FormValue: {},
        Variables: [],
        Results: null,
        NumberFound: 0,
        Mode: 'messages',
        BackupLogs: [],
        BackupFolder: '',
        MessageCounts: { error: 9, highPriority: 8, lowPriority: 7, interfaceType: 6, backup: 5 },
        CurrentVariablesFilter: [],
      });

      fixture.detectChanges();

      expect(component.messageCounts()).toEqual({ error: 9, highPriority: 8, lowPriority: 7, interfaceType: 6, backup: 5 });
      expect(messageQueueServiceMock.getMessageQueueCounts).not.toHaveBeenCalled();
    });

    it('should restore backup-log mode when stored data has no results but has backup logs', () => {
      openItemsServiceMock.getItemIndexByProp.and.returnValue(3);
      sessionStorageMock.getItemAsValue.and.returnValue({
        FormValue: {},
        Variables: [],
        Results: null,
        NumberFound: 0,
        Mode: 'backupLogs',
        BackupLogs: [{ Filename: 'a.log', Date: '1/1/2026' }],
        BackupFolder: '/logs',
      });

      fixture.detectChanges();

      expect(component.mode()).toBe('backupLogs');
      expect(component.backupLogs().length).toBe(1);
      expect(component.backupFolder()).toBe('/logs');
      expect(component.hasQueried()).toBeTrue();
    });

    it('should default every missing stored field when the stored entity is empty', () => {
      openItemsServiceMock.getItemIndexByProp.and.returnValue(3);
      sessionStorageMock.getItemAsValue.and.returnValue({});

      fixture.detectChanges();

      expect(component.variables.length).toBe(0);
      expect(component.results()).toBeNull();
      expect(component.numberFound()).toBe(0);
      expect(component.mode()).toBe('messages');
      expect(component.backupLogs()).toEqual([]);
      expect(component.backupFolder()).toBe('');
      expect(component.hasQueried()).toBeFalse();
      expect(component.currentVariablesFilter()).toEqual([]);
    });

    it('should tolerate a found pill with no stored data at all', () => {
      openItemsServiceMock.getItemIndexByProp.and.returnValue(3);
      sessionStorageMock.getItemAsValue.and.returnValue(null);

      expect(() => fixture.detectChanges()).not.toThrow();
      expect(component.hasQueried()).toBeFalse();
    });

    it('should write the current form/filters/results to session storage on destroy, so Dates and results survive navigating away and back', () => {
      fixture.detectChanges();
      component.theForm.get('StartDate').setValue('1/2/2026');
      component.theForm.get('EndDate').setValue('1/3/2026');
      component.results.set([{ Code: '1', Message: 'm', Queue: 'E', Date: '1/2/2026', Time: '10:00' }]);
      component.numberFound.set(1);

      component.ngOnDestroy();

      expect(sessionStorageMock.setItem).toHaveBeenCalled();
      const stored = sessionStorageMock.setItem.calls.mostRecent().args[1] as unknown as Record<string, unknown>;
      expect((stored.FormValue as Record<string, unknown>).StartDate).toBe('1/2/2026');
      expect((stored.FormValue as Record<string, unknown>).EndDate).toBe('1/3/2026');
      expect((stored.Results as unknown[]).length).toBe(1);
    });

    it('should close the form when the pill-close event matches this footer index', () => {
      fixture.detectChanges();
      spyOn(component, 'cancelForm');

      openItemsServiceMock.pillCloseEvent.next({ id: component.footerItemIndex });

      expect(component.cancelForm).toHaveBeenCalled();
    });

    it('should not close the form when the pill-close event is for a different footer index', () => {
      fixture.detectChanges();
      spyOn(component, 'cancelForm');

      openItemsServiceMock.pillCloseEvent.next({ id: component.footerItemIndex + 999 });

      expect(component.cancelForm).not.toHaveBeenCalled();
    });

    it('should post the entry access log when the user is logged in', () => {
      fixture.detectChanges();
      expect(accesslogServiceMock.addAuditLog).toHaveBeenCalled();
    });

    it('should not post the entry access log when the user is not logged in', () => {
      authenticationServiceMock.isUserLoggedIn.and.returnValue(false);
      authenticationServiceMock.loggedIn = false;
      fixture.detectChanges();
      expect(accesslogServiceMock.addAuditLog).not.toHaveBeenCalled();
    });

    it('should not post the entry access log when setAccessLogAction returns a null Action', () => {
      accesslogServiceMock.setAccessLogAction.and.returnValue({ Action: null } as unknown as ReturnType<
        AccessLogService['setAccessLogAction']
      >);
      fixture.detectChanges();
      expect(accesslogServiceMock.addAuditLog).not.toHaveBeenCalled();
    });

    it('should log an error when addAuditLog fails', () => {
      accesslogServiceMock.addAuditLog.and.returnValue(throwError(() => new Error('boom')));
      spyOn(console, 'error');
      fixture.detectChanges();
      expect(console.error).toHaveBeenCalled();
    });
  });

  // Backup checkbox — legacy MsgTypeCheckedChanged (:754)
  describe('onBackupChanged', () => {
    beforeEach(() => fixture.detectChanges());

    it('should force ContainsMode to contains and ContainsText to BACKUP when checked', () => {
      component.onBackupChanged(true);
      expect(component.theForm.get('ContainsMode').value).toBe('contains');
      expect(component.theForm.get('ContainsText').value).toBe('BACKUP');
    });

    it('should clear ContainsText when unchecked', () => {
      component.theForm.get('ContainsText').setValue('BACKUP');
      component.onBackupChanged(false);
      expect(component.theForm.get('ContainsText').value).toBe('');
    });

    it('should react to the Backup control valueChanges subscription wired in ngOnInit', () => {
      component.theForm.get('Backup').setValue(true);
      expect(component.theForm.get('ContainsText').value).toBe('BACKUP');
    });
  });

  // anyTypeChecked / checkedTypeLabels getters
  describe('anyTypeChecked', () => {
    beforeEach(() => fixture.detectChanges());

    it('should return false when no type is checked', () => {
      expect(component.anyTypeChecked).toBeFalse();
    });

    it('should return true when a type is checked', () => {
      component.theForm.get('Error').setValue(true);
      expect(component.anyTypeChecked).toBeTrue();
    });
  });

  describe('checkedTypeLabels', () => {
    it('should return an empty array before the form is built', () => {
      expect(component.checkedTypeLabels).toEqual([]);
    });

    it('should return an empty array when no type is checked', () => {
      fixture.detectChanges();
      expect(component.checkedTypeLabels).toEqual([]);
    });

    it('should return the display labels for every checked type', () => {
      fixture.detectChanges();
      component.theForm.get('Error').setValue(true);
      component.theForm.get('Backup').setValue(true);
      expect(component.checkedTypeLabels).toEqual(['Error', 'Backup']);
    });
  });

  // totalMessageCount — count strip total from the sidebar counts
  describe('totalMessageCount', () => {
    const counts = { error: 3, highPriority: 40, lowPriority: 32, interfaceType: 175, backup: 0 };

    it('should be 0 on initial page load', () => {
      fixture.detectChanges();
      expect(component.totalMessageCount()).toBe(0);
    });

    it('should stay 0 before Refresh even when counts are present', () => {
      fixture.detectChanges();
      component.messageCounts.set(counts);
      expect(component.totalMessageCount()).toBe(0);
    });

    it('should stay 0 when types are checked until Refresh', () => {
      fixture.detectChanges();
      component.theForm.get('HighPriority').setValue(true);
      expect(component.totalMessageCount()).toBe(0);
    });

    it('should return null after Refresh until the counts load', () => {
      fixture.detectChanges();
      component.refreshedSelection.set({ error: true, highPriority: false, lowPriority: false, interfaceType: false, backup: false });
      component.messageCounts.set(null);
      expect(component.totalMessageCount()).toBeNull();
    });

    it('should sum only the types checked at the last Refresh', () => {
      fixture.detectChanges();
      component.messageCounts.set(counts);
      component.refreshedSelection.set({ error: false, highPriority: true, lowPriority: true, interfaceType: false, backup: false });
      component.theForm.get('Error').setValue(true);
      expect(component.totalMessageCount()).toBe(72);
    });
  });

  // Variables FormArray — CF-021 add-guard
  describe('variables FormArray', () => {
    beforeEach(() => fixture.detectChanges());

    it('should add a row with the given value', () => {
      component.addVariableRow('abc');
      expect(component.variables.length).toBe(1);
      expect(component.variables.at(0).value).toBe('abc');
    });

    it('should add an empty row when no value is given', () => {
      component.addVariableRow();
      expect(component.variables.at(0).value).toBe('');
    });

    it('should remove a row at the given index', () => {
      component.addVariableRow('a');
      component.addVariableRow('b');
      component.removeVariableRow(0);
      expect(component.variables.length).toBe(1);
      expect(component.variables.at(0).value).toBe('b');
    });

    it('should allow adding when there are no rows yet', () => {
      expect(component.canAddVariableRow).toBeTrue();
    });

    it('should allow adding when the last row is valid', () => {
      component.addVariableRow('short');
      expect(component.canAddVariableRow).toBeTrue();
    });

    it('should block adding when the last row is invalid (over 60 chars)', () => {
      component.addVariableRow('x'.repeat(61));
      expect(component.canAddVariableRow).toBeFalse();
    });
  });

  // Refresh — legacy btnDisplay_Click (:810)
  describe('refresh', () => {
    beforeEach(() => fixture.detectChanges());

    it('should show a count of 0 before Refresh and update it from the counts after Refresh', () => {
      expect(component.totalMessageCount()).toBe(0);
      expect(component.overCap()).toBeFalse();

      component.theForm.get('Error').setValue(true);
      component.theForm.get('LowPriority').setValue(true);
      expect(component.totalMessageCount()).toBe(0);

      component.refresh();

      expect(messageQueueServiceMock.getMessageQueueCounts).toHaveBeenCalledTimes(1);
      expect(component.totalMessageCount()).toBe(4);
    });

    it('should not query and should mark the form touched when no type is checked', () => {
      component.refresh();
      expect(messageQueueServiceMock.getMessageQueueMessages).not.toHaveBeenCalled();
      expect(component.theForm.touched).toBeTrue();
    });

    it('should not query when a type is checked but the form is otherwise invalid', () => {
      component.theForm.get('Error').setValue(true);
      component.theForm.get('ContainsText').setValue('bad\\char');
      component.refresh();
      expect(messageQueueServiceMock.getMessageQueueMessages).not.toHaveBeenCalled();
    });

    it('should query and populate results on success', () => {
      messageQueueServiceMock.getMessageQueueMessages.and.returnValue(
        of({
          Messages: [{ Code: '1', Message: 'm', Queue: 'E', Date: '1/1/2026', Time: '10:00' }],
          NumberFound: 1,
          NumberReturned: 1,
        })
      );
      component.theForm.get('Error').setValue(true);

      component.refresh();

      expect(component.mode()).toBe('messages');
      expect(component.results()?.length).toBe(1);
      expect(component.numberFound()).toBe(1);
      expect(component.hasQueried()).toBeTrue();
      expect(component.isLoading()).toBeFalse();
    });

    it('should send Variables only when Error is checked', () => {
      component.theForm.get('Error').setValue(true);
      component.addVariableRow('abc');
      component.addVariableRow('  ');

      component.refresh();

      const call = messageQueueServiceMock.getMessageQueueMessages.calls.mostRecent().args[0];
      expect(call.Variables).toEqual(['abc']);
    });

    it('should send an empty Variables array when Error is not checked', () => {
      component.theForm.get('HighPriority').setValue(true);
      component.refresh();

      const call = messageQueueServiceMock.getMessageQueueMessages.calls.mostRecent().args[0];
      expect(call.Variables).toEqual([]);
    });

    it('should keep Backup checked and select High Priority when BACKUP text was removed and High messages came back', () => {
      messageQueueServiceMock.getMessageQueueMessages.and.returnValue(
        of({
          Messages: [{ Code: '1', Message: 'm', Queue: 'High Priority', Date: '1/1/2026', Time: '10:00' }],
          NumberFound: 1,
          NumberReturned: 1,
        })
      );
      component.theForm.get('Backup').setValue(true);
      component.theForm.get('ContainsText').setValue('');

      component.refresh();

      expect(component.theForm.get('Backup').value).toBeTrue();
      expect(component.theForm.get('HighPriority').value).toBeTrue();
      expect(component.refreshedSelection()?.highPriority).toBeTrue();
      expect(component.refreshedSelection()?.backup).toBeTrue();
    });

    it('should select every message type present in the grid when BACKUP text was removed', () => {
      messageQueueServiceMock.getMessageQueueMessages.and.returnValue(
        of({
          Messages: [
            { Code: '1', Message: 'a', Queue: 'E', Date: '1/1/2026', Time: '10:00' },
            { Code: '2', Message: 'b', Queue: 'H', Date: '1/1/2026', Time: '10:01' },
            { Code: '3', Message: 'c', Queue: 'Low Priority', Date: '1/1/2026', Time: '10:02' },
            { Code: '4', Message: 'd', Queue: 'Interface', Date: '1/1/2026', Time: '10:03' },
          ],
          NumberFound: 4,
          NumberReturned: 4,
        })
      );
      component.theForm.get('Backup').setValue(true);
      component.theForm.get('ContainsText').setValue('');

      component.refresh();

      expect(component.theForm.get('Backup').value).toBeTrue();
      expect(component.theForm.get('Error').value).toBeTrue();
      expect(component.theForm.get('HighPriority').value).toBeTrue();
      expect(component.theForm.get('LowPriority').value).toBeTrue();
      expect(component.theForm.get('Interface').value).toBeTrue();
      expect(component.refreshedSelection()).toEqual({
        error: true,
        highPriority: true,
        lowPriority: true,
        interfaceType: true,
        backup: true,
      });
    });

    it('should only select the types present in the grid and ignore rows without a known queue', () => {
      messageQueueServiceMock.getMessageQueueMessages.and.returnValue(
        of({
          Messages: [
            { Code: '1', Message: 'a', Queue: 'I', Date: '1/1/2026', Time: '10:00' },
            { Code: '', Message: '', Queue: '', Date: '1/1/2026', Time: '' },
          ],
          NumberFound: 2,
          NumberReturned: 2,
        })
      );
      component.theForm.get('Backup').setValue(true);
      component.theForm.get('ContainsText').setValue('');

      component.refresh();

      expect(component.theForm.get('Backup').value).toBeTrue();
      expect(component.theForm.get('Interface').value).toBeTrue();
      expect(component.theForm.get('Error').value).toBeFalse();
      expect(component.theForm.get('HighPriority').value).toBeFalse();
      expect(component.theForm.get('LowPriority').value).toBeFalse();
    });

    it('should not change the selection when BACKUP text was removed but no messages came back', () => {
      component.theForm.get('Backup').setValue(true);
      component.theForm.get('ContainsText').setValue('');

      component.refresh();

      expect(component.theForm.get('Backup').value).toBeTrue();
      expect(component.theForm.get('HighPriority').value).toBeFalse();
    });

    it('should not clear the Contains text when selecting types from the grid', () => {
      messageQueueServiceMock.getMessageQueueMessages.and.returnValue(
        of({
          Messages: [{ Code: '1', Message: 'm', Queue: 'H', Date: '1/1/2026', Time: '10:00' }],
          NumberFound: 1,
          NumberReturned: 1,
        })
      );
      component.theForm.get('Backup').setValue(true);
      component.theForm.get('ContainsText').setValue('disk');

      component.refresh();

      expect(component.theForm.get('ContainsText').value).toBe('disk');
      expect(component.theForm.get('HighPriority').value).toBeTrue();
    });

    it('should keep Backup checked while the BACKUP text filter is still applied', () => {
      messageQueueServiceMock.getMessageQueueMessages.and.returnValue(
        of({
          Messages: [{ Code: '1', Message: 'BACKUP m', Queue: 'High Priority', Date: '1/1/2026', Time: '10:00' }],
          NumberFound: 1,
          NumberReturned: 1,
        })
      );
      component.theForm.get('Backup').setValue(true);

      component.refresh();

      expect(component.theForm.get('Backup').value).toBeTrue();
      expect(component.theForm.get('HighPriority').value).toBeFalse();
    });

    it('should clear results and stop loading on error', () => {
      messageQueueServiceMock.getMessageQueueMessages.and.returnValue(throwError(() => new Error('boom')));
      component.theForm.get('Error').setValue(true);

      component.refresh();

      expect(component.results()).toEqual([]);
      expect(component.numberFound()).toBe(0);
      expect(component.hasQueried()).toBeTrue();
      expect(component.isLoading()).toBeFalse();
    });
  });

  // Backup log mode — legacy btnBkupLog_Click (:707)
  describe('showBackupLogs', () => {
    beforeEach(() => fixture.detectChanges());

    it('should clear every type checkbox', () => {
      component.theForm.get('Error').setValue(true);
      component.theForm.get('Backup').setValue(true);

      component.showBackupLogs();

      expect(component.theForm.get('Error').value).toBeFalse();
      expect(component.theForm.get('Backup').value).toBeFalse();
    });

    it('should switch to backupLogs mode and populate the folder/logs on success', () => {
      messageQueueServiceMock.getMessageQueueBackupLogs.and.returnValue(
        of({ Server: 's', Folder: '/srv/logs', Logs: [{ Filename: 'a.log', Date: '1/1/2026' }] })
      );

      component.showBackupLogs();

      expect(component.mode()).toBe('backupLogs');
      expect(component.backupFolder()).toBe('/srv/logs');
      expect(component.backupLogs().length).toBe(1);
      expect(component.isLoading()).toBeFalse();
    });

    it('should clear the folder/logs on error', () => {
      messageQueueServiceMock.getMessageQueueBackupLogs.and.returnValue(throwError(() => new Error('boom')));

      component.showBackupLogs();

      expect(component.backupFolder()).toBe('');
      expect(component.backupLogs()).toEqual([]);
      expect(component.isLoading()).toBeFalse();
    });
  });

  // Download — client-side CSV (no server round trip)
  describe('canDownload', () => {
    beforeEach(() => fixture.detectChanges());

    it('should be false when there are no results', () => {
      expect(component.canDownload).toBeFalse();
    });

    it('should be false in backup-log mode even with results present', () => {
      component.results.set([{ Code: '1', Message: 'm', Queue: 'E', Date: '1/1/2026', Time: '10:00' }]);
      component.mode.set('backupLogs');
      expect(component.canDownload).toBeFalse();
    });

    it('should be true in message mode with at least one result', () => {
      component.results.set([{ Code: '1', Message: 'm', Queue: 'E', Date: '1/1/2026', Time: '10:00' }]);
      expect(component.canDownload).toBeTrue();
    });
  });

  describe('downloadCsv', () => {
    let clickSpy: jasmine.Spy;
    let createObjectURLSpy: jasmine.Spy;
    let revokeObjectURLSpy: jasmine.Spy;

    beforeEach(() => {
      fixture.detectChanges();
      clickSpy = jasmine.createSpy('click');
      spyOn(document, 'createElement').and.returnValue({ click: clickSpy } as unknown as HTMLAnchorElement);
      createObjectURLSpy = spyOn(URL, 'createObjectURL').and.returnValue('blob:mock');
      revokeObjectURLSpy = spyOn(URL, 'revokeObjectURL');
    });

    it('should do nothing when there are no results', () => {
      component.downloadCsv();
      expect(createObjectURLSpy).not.toHaveBeenCalled();
    });

    it('should build and click a CSV download link when results exist', () => {
      component.results.set([{ Code: '1', Message: 'plain', Queue: 'E', Date: '1/1/2026', Time: '10:00' }]);

      component.downloadCsv();

      expect(createObjectURLSpy).toHaveBeenCalled();
      expect(clickSpy).toHaveBeenCalled();
      expect(revokeObjectURLSpy).toHaveBeenCalled();
    });

    it('should quote and escape a message containing a comma or quote', () => {
      component.results.set([{ Code: '1', Message: 'has,comma and "quote"', Queue: 'E', Date: '1/1/2026', Time: '10:00' }]);

      expect(() => component.downloadCsv()).not.toThrow();
      expect(clickSpy).toHaveBeenCalled();
    });
  });

  // Close / help / storage
  describe('cancelForm', () => {
    it('should purge the pill and navigate to the return route', () => {
      fixture.detectChanges();
      component.cancelForm();
      expect(routerMock.navigate).toHaveBeenCalled();
    });
  });

  describe('onHelp', () => {
    it('should load the help document with the placeholder key', () => {
      fixture.detectChanges();
      component.onHelp();
      expect(helpServiceMock.loadHelpDocument).toHaveBeenCalledWith('');
    });
  });

  describe('getDataToStore', () => {
    it('should return the current form value, variables, results, and mode', () => {
      fixture.detectChanges();
      component.addVariableRow('abc');
      component.results.set([{ Code: '1', Message: 'm', Queue: 'E', Date: '1/1/2026', Time: '10:00' }]);
      component.numberFound.set(1);

      const stored = component['getDataToStore']();

      expect(stored.Variables).toEqual(['abc']);
      expect(stored.Results?.length).toBe(1);
      expect(stored.NumberFound).toBe(1);
      expect(stored.Mode).toBe('messages');
    });

    it('should include the current message counts and variables filter so a pill reopen restores them too', () => {
      fixture.detectChanges();
      component.messageCounts.set({ error: 1, highPriority: 2, lowPriority: 3, interfaceType: 4, backup: 5 });
      component.currentVariablesFilter.set(['DATABASE']);

      const stored = component['getDataToStore']();

      expect(stored.MessageCounts).toEqual({ error: 1, highPriority: 2, lowPriority: 3, interfaceType: 4, backup: 5 });
      expect(stored.CurrentVariablesFilter).toEqual(['DATABASE']);
    });
  });

  describe('refresh - payload and side effects', () => {
    beforeEach(() => {
      spyOn(console, 'log');
      fixture.detectChanges();
      component.theForm.get('Error').setValue(true);
    });

    const lastRequest = () => messageQueueServiceMock.getMessageQueueMessages.calls.mostRecent().args[0];

    it('should append a keyword for every checked error type', () => {
      ['ErrorDatabase', 'ErrorDiscard', 'ErrorFileFull', 'ErrorLicenseLimit'].forEach((c) =>
        component.theForm.get(c).setValue(true)
      );
      component.addVariableRow('abc');

      component.refresh();

      expect(lastRequest().Variables).toEqual(['abc', 'DATABASE', 'DISCARD', 'FILE FULL', 'LICENSE']);
      expect(component.currentVariablesFilter()).toEqual(['abc', 'DATABASE', 'DISCARD', 'FILE FULL', 'LICENSE']);
    });

    it('should treat a null variable row as empty', () => {
      component.addVariableRow(null);
      component.refresh();
      expect(lastRequest().Variables).toEqual([]);
    });

    it('should write an empty cell for a null message in the CSV', async () => {
      component.results.set([{ ...message, Message: null }]);
      spyOn(URL, 'revokeObjectURL');
      const createSpy = spyOn(URL, 'createObjectURL').and.returnValue('blob:mock');
      spyOn(HTMLAnchorElement.prototype, 'click');

      component.downloadCsv();

      const text = await (createSpy.calls.mostRecent().args[0] as Blob).text();
      expect(text).toBe('Type,Time,Message\r\nE,10:00,');
    });

    it('should send the configured namespace and the contains flag', () => {
      component.theForm.get('ContainsMode').setValue('notContains');
      component.refresh();
      expect(lastRequest().Namespace).toBe('NS');
      expect(lastRequest().Contains).toBeFalse();
    });

    it('should fall back to ALL when no namespace is configured', () => {
      environmentServiceMock.Config.DBServerNameSpace = '';
      component.refresh();
      expect(lastRequest().Namespace).toBe('ALL');
    });

    it('should send an empty string when ContainsText is null', () => {
      component.theForm.get('ContainsText').setValue(null);
      component.refresh();
      expect(lastRequest().ContainsText).toBe('');
    });

    it('should show a success toast and refresh the counts with the same payload', () => {
      component.refresh();
      expect(toastServiceMock.genericToast).toHaveBeenCalledWith('Message queue refreshed.', '', 'success');
      expect(messageQueueServiceMock.getMessageQueueCounts.calls.mostRecent().args[0]).toEqual(lastRequest());
    });

    it('should default to empty results when the response is empty', () => {
      messageQueueServiceMock.getMessageQueueMessages.and.returnValue(of(null));
      component.refresh();
      expect(component.results()).toEqual([]);
      expect(component.numberFound()).toBe(0);
    });

    it('should show an error toast on failure', () => {
      messageQueueServiceMock.getMessageQueueMessages.and.returnValue(throwError(() => new Error('boom')));
      component.refresh();
      expect(toastServiceMock.ErrorToast).toHaveBeenCalled();
    });

    it('should flag overCap when more than 500 messages are found', () => {
      component.refreshedSelection.set({ error: true, highPriority: false, lowPriority: false, interfaceType: false, backup: false });
      component.messageCounts.set(null);
      component.numberFound.set(501);
      expect(component.overCap()).toBeTrue();
    });

    it('should use the count strip total for the over-cap warning once counts load', () => {
      component.numberFound.set(540);
      component.messageCounts.set({ error: 0, highPriority: 0, lowPriority: 538, interfaceType: 0, backup: 0 });
      component.refreshedSelection.set({ error: true, highPriority: false, lowPriority: true, interfaceType: false, backup: false });

      expect(component.matchedMessageCount()).toBe(538);
      expect(component.matchedMessageCount()).toBe(component.totalMessageCount());
      expect(component.overCap()).toBeTrue();
    });
  });

  describe('showBackupLogs - empty response', () => {
    it('should default to an empty folder and logs when the response is null', () => {
      spyOn(console, 'log');
      fixture.detectChanges();
      messageQueueServiceMock.getMessageQueueBackupLogs.and.returnValue(of(null));
      component.showBackupLogs();
      expect(component.backupFolder()).toBe('');
      expect(component.backupLogs()).toEqual([]);
    });
  });

  describe('fetchMessageCounts', () => {
    beforeEach(() => spyOn(console, 'log'));

    it('should not fetch counts on initial page load', () => {
      fixture.detectChanges();
      expect(messageQueueServiceMock.getMessageQueueCounts).not.toHaveBeenCalled();
      expect(component.messageCounts()).toBeNull();
    });

    it('should map the counts into the messageCounts signal', () => {
      fixture.detectChanges();
      component['fetchMessageCounts']();
      expect(component.messageCounts()).toEqual({ error: 1, highPriority: 2, lowPriority: 3, interfaceType: 4, backup: 5 });
    });

    it('should default missing counts to 0', () => {
      messageQueueServiceMock.getMessageQueueCounts.and.returnValue(of({}));
      fixture.detectChanges();
      component['fetchMessageCounts']();
      expect(component.messageCounts()).toEqual({ error: 0, highPriority: 0, lowPriority: 0, interfaceType: 0, backup: 0 });
    });

    it('should clear the counts when the request fails', () => {
      spyOn(console, 'error');
      messageQueueServiceMock.getMessageQueueCounts.and.returnValue(throwError(() => new Error('boom')));
      fixture.detectChanges();
      component.messageCounts.set({ error: 1, highPriority: 2, lowPriority: 3, interfaceType: 4, backup: 5 });
      component['fetchMessageCounts']();
      expect(component.messageCounts()).toBeNull();
    });

    it('should build a default request from the form when no request is passed', () => {
      fixture.detectChanges();
      component['fetchMessageCounts']();
      const request = messageQueueServiceMock.getMessageQueueCounts.calls.first().args[0];
      expect(request.Queues).toBe('E,H,L,I');
      expect(request.Contains).toBeTrue();
      expect(request.Namespace).toBe('NS');
    });

    it('should fall back to today and ALL when the form values and namespace are empty', () => {
      fixture.detectChanges();
      component.theForm.get('StartDate').setValue('');
      component.theForm.get('EndDate').setValue('');
      environmentServiceMock.Config.DBServerNameSpace = '';

      component['fetchMessageCounts']();

      const request = messageQueueServiceMock.getMessageQueueCounts.calls.mostRecent().args[0];
      expect(request.StartDate).toMatch(/^\d+\/\d+\/\d{4}$/);
      expect(request.Namespace).toBe('ALL');
    });

    it('should tolerate a missing form', () => {
      component.theForm = undefined;
      component['fetchMessageCounts']();
      const request = messageQueueServiceMock.getMessageQueueCounts.calls.mostRecent().args[0];
      expect(request.Contains).toBeFalse();
      expect(request.ContainsText).toBe('');
    });

    it('should bail out when the service has no getMessageQueueCounts method', () => {
      spyOn(console, 'error');
      fixture.detectChanges();
      (messageQueueServiceMock as unknown as { getMessageQueueCounts: unknown }).getMessageQueueCounts = undefined;
      expect(() => component['fetchMessageCounts']()).not.toThrow();
      expect(console.error).toHaveBeenCalled();
    });
  });

  describe('onMessageRowClick', () => {
    beforeEach(() => {
      spyOn(console, 'log');
      fixture.detectChanges();
    });

    it('should ignore a message without a Code', () => {
      component.onMessageRowClick({ ...message, Code: '' });
      component.onMessageRowClick(null);
      expect(messageQueueServiceMock.getMessageQueueError).not.toHaveBeenCalled();
    });

    it('should fetch the detail with the current variables filter and open the modal', () => {
      component.currentVariablesFilter.set(['DATABASE']);
      const detail = { Code: '1', Variables: [] };
      messageQueueServiceMock.getMessageQueueError.and.returnValue(of(detail));

      component.onMessageRowClick(message);

      const request = messageQueueServiceMock.getMessageQueueError.calls.mostRecent().args[0];
      expect(request.Code).toBe('1');
      expect(request.Variables).toEqual(['DATABASE']);
      expect(component.isLoading()).toBeFalse();
      expect(modalServiceMock.show).toHaveBeenCalledWith(
        MessageQueueDetailModalComponent,
        jasmine.objectContaining({ ignoreBackdropClick: true, initialState: { messageDetail: detail } })
      );
    });

    it('should fall back to the ALL namespace', () => {
      environmentServiceMock.Config.DBServerNameSpace = '';
      component.onMessageRowClick(message);
      expect(messageQueueServiceMock.getMessageQueueError.calls.mostRecent().args[0].Namespace).toBe('ALL');
    });

    it('should show an error toast and not open the modal on failure', () => {
      spyOn(console, 'error');
      messageQueueServiceMock.getMessageQueueError.and.returnValue(throwError(() => new Error('boom')));

      component.onMessageRowClick(message);

      expect(component.isLoading()).toBeFalse();
      expect(toastServiceMock.ErrorToast).toHaveBeenCalled();
      expect(modalServiceMock.show).not.toHaveBeenCalled();
    });
  });
});
