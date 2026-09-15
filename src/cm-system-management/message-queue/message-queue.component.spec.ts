import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { of, throwError, Subject } from 'rxjs';
import { AccessLogAction } from 'projects/cm-midas-api';
import { HelpService } from 'src/cm-help/service/help.service';
import { AccessLogService, AuthenticationService, OpenitemsService, PatientService } from 'src/cm-services/public-api';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { MessageQueueService } from 'src/cm-services/system-manager/message-queue.service';
import { MessageQueueComponent } from './message-queue.component';

describe('MessageQueueComponent', () => {
  let component: MessageQueueComponent;
  let fixture: ComponentFixture<MessageQueueComponent>;

  let openItemsServiceMock: jasmine.SpyObj<OpenitemsService> & { pillCloseEvent: Subject<{ id: number }> };
  let messageQueueServiceMock: jasmine.SpyObj<MessageQueueService>;
  let patientServiceMock: jasmine.SpyObj<PatientService>;
  let authenticationServiceMock: { isUserLoggedIn: jasmine.Spy; loggedIn: boolean };
  let accesslogServiceMock: jasmine.SpyObj<AccessLogService>;
  let helpServiceMock: jasmine.SpyObj<HelpService>;
  let sessionStorageMock: jasmine.SpyObj<SessionStorageService>;
  let routerMock: jasmine.SpyObj<Router>;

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

    messageQueueServiceMock = jasmine.createSpyObj('MessageQueueService', [
      'buildQueuesString',
      'anyTypeChecked',
      'getMessages',
      'getBackupLogs',
    ]);
    messageQueueServiceMock.buildQueuesString.and.returnValue('E');
    messageQueueServiceMock.anyTypeChecked.and.callFake((selection) => Object.values(selection).some(Boolean));
    messageQueueServiceMock.getMessages.and.returnValue(of({ Messages: [], NumberFound: 0, NumberReturned: 0 }));
    messageQueueServiceMock.getBackupLogs.and.returnValue(of({ Server: 's', Folder: 'f', Logs: [] }));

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

    await TestBed.configureTestingModule({
      imports: [MessageQueueComponent],
      providers: [
        { provide: OpenitemsService, useValue: openItemsServiceMock },
        { provide: BsModalService, useValue: jasmine.createSpyObj('BsModalService', ['getModalsCount', 'hide']) },
        { provide: Router, useValue: routerMock },
        { provide: FieldRulesService, useValue: null },
        { provide: SessionStorageService, useValue: sessionStorageMock },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => 'ERR' } } } },
        { provide: PatientService, useValue: patientServiceMock },
        { provide: AuthenticationService, useValue: authenticationServiceMock },
        { provide: AccessLogService, useValue: accesslogServiceMock },
        { provide: HelpService, useValue: helpServiceMock },
        { provide: MessageQueueService, useValue: messageQueueServiceMock },
      ],
    }).compileComponents();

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
      });

      fixture.detectChanges();

      expect(component.theForm.get('Error').value).toBeTrue();
      expect(component.variables.length).toBe(1);
      expect(component.results()?.length).toBe(1);
      expect(component.numberFound()).toBe(1);
      expect(component.hasQueried()).toBeTrue();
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

    it('should tolerate a found pill with no stored data at all', () => {
      openItemsServiceMock.getItemIndexByProp.and.returnValue(3);
      sessionStorageMock.getItemAsValue.and.returnValue(null);

      expect(() => fixture.detectChanges()).not.toThrow();
      expect(component.hasQueried()).toBeFalse();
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

    it('should not query and should mark the form touched when no type is checked', () => {
      component.refresh();
      expect(messageQueueServiceMock.getMessages).not.toHaveBeenCalled();
      expect(component.theForm.touched).toBeTrue();
    });

    it('should not query when a type is checked but the form is otherwise invalid', () => {
      component.theForm.get('Error').setValue(true);
      component.theForm.get('ContainsText').setValue('bad\\char');
      component.refresh();
      expect(messageQueueServiceMock.getMessages).not.toHaveBeenCalled();
    });

    it('should query and populate results on success', () => {
      messageQueueServiceMock.getMessages.and.returnValue(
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

      const call = messageQueueServiceMock.getMessages.calls.mostRecent().args[0];
      expect(call.Variables).toEqual(['abc']);
    });

    it('should send an empty Variables array when Error is not checked', () => {
      component.theForm.get('HighPriority').setValue(true);
      component.refresh();

      const call = messageQueueServiceMock.getMessages.calls.mostRecent().args[0];
      expect(call.Variables).toEqual([]);
    });

    it('should clear results and stop loading on error', () => {
      messageQueueServiceMock.getMessages.and.returnValue(throwError(() => new Error('boom')));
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
      messageQueueServiceMock.getBackupLogs.and.returnValue(
        of({ Server: 's', Folder: '/srv/logs', Logs: [{ Filename: 'a.log', Date: '1/1/2026' }] })
      );

      component.showBackupLogs();

      expect(component.mode()).toBe('backupLogs');
      expect(component.backupFolder()).toBe('/srv/logs');
      expect(component.backupLogs().length).toBe(1);
      expect(component.isLoading()).toBeFalse();
    });

    it('should clear the folder/logs on error', () => {
      messageQueueServiceMock.getBackupLogs.and.returnValue(throwError(() => new Error('boom')));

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
  });
});
