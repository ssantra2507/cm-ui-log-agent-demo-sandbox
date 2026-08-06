/// <reference types="jasmine" />
import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { of, Subject } from 'rxjs';
import { RecipientMultiselectComponent, Recipient } from './recipient-multiselect.component';
import { ScheduleReportingService } from 'projects/cm-midas-api/api/scheduleReporting.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { CoreService } from 'src/cm-services/public-api';

const makeRecipient = (overrides: Partial<Recipient> = {}): Recipient => ({
  id: 1,
  name: 'Alice',
  sendEmail: false,
  hasEmail: false,
  ...overrides,
});

describe('RecipientMultiselectComponent', () => {
  let component: RecipientMultiselectComponent;
  let fixture: ComponentFixture<RecipientMultiselectComponent>;
  let scheduleReportingServiceSpy: jasmine.SpyObj<ScheduleReportingService>;
  let authServiceSpy: jasmine.SpyObj<AuthenticationService>;
  let coreServiceSpy: jasmine.SpyObj<CoreService>;

  beforeEach(async () => {
    scheduleReportingServiceSpy = jasmine.createSpyObj('ScheduleReportingService', ['userDefnCheckMailID']);
    scheduleReportingServiceSpy.userDefnCheckMailID.and.returnValue(of(false) as any);

    authServiceSpy = jasmine.createSpyObj('AuthenticationService', ['getUser']);
    authServiceSpy.getUser.and.returnValue({ OID: 10 } as any);

    coreServiceSpy = jasmine.createSpyObj('CoreService', ['dictItemGet']);
    coreServiceSpy.dictItemGet.and.returnValue(of({ OID: 10, Name: 'DefaultUser', Code: '' }));

    await TestBed.configureTestingModule({
      imports: [RecipientMultiselectComponent],
      providers: [
        { provide: ScheduleReportingService, useValue: scheduleReportingServiceSpy },
        { provide: AuthenticationService, useValue: authServiceSpy },
        { provide: CoreService, useValue: coreServiceSpy },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(RecipientMultiselectComponent);
    component = fixture.componentInstance;
  });

  // ── initialRecipients race-condition guard ─────────────────────────────────

  describe('initialRecipients race-condition guard', () => {
    it('should not overwrite initialRecipients with default user when forkJoin resolves after initialRecipients is set', fakeAsync(() => {
      const userDefnSubject = new Subject<{ OID: number; Name: string; Code: string }>();
      const hasEmailSubject = new Subject<boolean>();
      coreServiceSpy.dictItemGet.and.returnValue(userDefnSubject.asObservable());
      scheduleReportingServiceSpy.userDefnCheckMailID.and.returnValue(hasEmailSubject.asObservable() as any);

      fixture.detectChanges();

      // While forkJoin is in flight, set initialRecipients (edit mode kicks in)
      const editRecipients: Recipient[] = [
        makeRecipient({ id: 42, name: 'Bob', sendEmail: true, hasEmail: true }),
        makeRecipient({ id: 99, name: 'Carol', sendEmail: false, hasEmail: false }),
      ];
      fixture.componentRef.setInput('initialRecipients', editRecipients);
      fixture.detectChanges();

      expect(component.selectedRecipients()).toEqual(editRecipients);

      // Now the forkJoin resolves — should NOT overwrite
      userDefnSubject.next({ OID: 10, Name: 'DefaultUser', Code: '' });
      userDefnSubject.complete();
      hasEmailSubject.next(true);
      hasEmailSubject.complete();
      tick();

      expect(component.selectedRecipients()).toEqual(editRecipients);
      expect(component.selectedRecipients().length).toBe(2);
    }));

    it('should apply initialRecipients immediately when non-null', () => {
      const recipients: Recipient[] = [
        makeRecipient({ id: 42, name: 'Bob' }),
        makeRecipient({ id: 99, name: 'Carol' }),
      ];
      fixture.componentRef.setInput('initialRecipients', recipients);
      fixture.detectChanges();
      expect(component.selectedRecipients()).toEqual(recipients);
    });

    it('should load default user when initialRecipients is null', fakeAsync(() => {
      fixture.componentRef.setInput('initialRecipients', null);
      fixture.detectChanges();
      tick();
      expect(component.selectedRecipients().length).toBe(1);
      expect(component.selectedRecipients()[0].id).toBe(10);
    }));

    it('should emit recipientsChanged with initialRecipients when set', () => {
      spyOn(component.recipientsChanged, 'emit');
      const recipients: Recipient[] = [makeRecipient({ id: 42, name: 'Bob' })];
      fixture.componentRef.setInput('initialRecipients', recipients);
      fixture.detectChanges();
      expect(component.recipientsChanged.emit).toHaveBeenCalledWith(recipients);
    });

    it('should not overwrite multi-recipient edit list with single default user', fakeAsync(() => {
      const userDefnSubject = new Subject<{ OID: number; Name: string; Code: string }>();
      const hasEmailSubject = new Subject<boolean>();
      coreServiceSpy.dictItemGet.and.returnValue(userDefnSubject.asObservable());
      scheduleReportingServiceSpy.userDefnCheckMailID.and.returnValue(hasEmailSubject.asObservable() as any);

      // Start with null — triggers forkJoin
      fixture.componentRef.setInput('initialRecipients', null);
      fixture.detectChanges();

      // Edit mode sets 3 recipients before forkJoin resolves
      const editRecipients: Recipient[] = [
        makeRecipient({ id: 1, name: 'Alice' }),
        makeRecipient({ id: 2, name: 'Bob' }),
        makeRecipient({ id: 3, name: 'Carol' }),
      ];
      fixture.componentRef.setInput('initialRecipients', editRecipients);
      fixture.detectChanges();

      // forkJoin resolves — guard should prevent overwrite
      userDefnSubject.next({ OID: 10, Name: 'DefaultUser', Code: '' });
      userDefnSubject.complete();
      hasEmailSubject.next(false);
      hasEmailSubject.complete();
      tick();

      expect(component.selectedRecipients().length).toBe(3);
    }));
  });

  // ── onRecipientSelected ───────────────────────────────────────────────────

  describe('onRecipientSelected', () => {
    it('should add a new recipient and resolve hasEmail from API', fakeAsync(() => {
      scheduleReportingServiceSpy.userDefnCheckMailID.and.returnValue(of(true) as any);
      fixture.detectChanges();
      component.onRecipientSelected({ OID: 55, Name: 'Dave', Code: '' });
      tick();
      const added = component.selectedRecipients().find(r => r.id === 55);
      expect(added).toBeTruthy();
      expect(added?.hasEmail).toBeTrue();
      expect(added?.name).toBe('Dave');
    }));

    it('should not add a duplicate recipient', fakeAsync(() => {
      fixture.componentRef.setInput('initialRecipients', [makeRecipient({ id: 55, name: 'Dave' })]);
      fixture.detectChanges();
      component.onRecipientSelected({ OID: 55, Name: 'Dave', Code: '' });
      tick();
      expect(component.selectedRecipients().filter(r => r.id === 55).length).toBe(1);
    }));

    it('should not add recipient when OID is missing', () => {
      fixture.detectChanges();
      expect(() => component.onRecipientSelected({ OID: null, Name: 'NoOid', Code: '' })).not.toThrow();
      expect(component.selectedRecipients().find(r => r.name === 'NoOid')).toBeUndefined();
    });
  });

  // ── onRemoveRecipient ─────────────────────────────────────────────────────

  describe('onRemoveRecipient', () => {
    it('should remove recipient by id and emit', () => {
      fixture.componentRef.setInput('initialRecipients', [
        makeRecipient({ id: 1, name: 'Alice' }),
        makeRecipient({ id: 2, name: 'Bob' }),
      ]);
      fixture.detectChanges();
      spyOn(component.recipientsChanged, 'emit');
      component.onRemoveRecipient(1);
      expect(component.selectedRecipients().find(r => r.id === 1)).toBeUndefined();
      expect(component.selectedRecipients().length).toBe(1);
      expect(component.recipientsChanged.emit).toHaveBeenCalled();
    });
  });

  // ── onSendEmailToggle ─────────────────────────────────────────────────────

  describe('onSendEmailToggle', () => {
    it('should toggle sendEmail for the matching recipient', () => {
      fixture.componentRef.setInput('initialRecipients', [makeRecipient({ id: 1, sendEmail: false })]);
      fixture.detectChanges();
      component.onSendEmailToggle(1);
      expect(component.selectedRecipients()[0].sendEmail).toBeTrue();
      component.onSendEmailToggle(1);
      expect(component.selectedRecipients()[0].sendEmail).toBeFalse();
    });

    it('should not affect other recipients when toggling', () => {
      fixture.componentRef.setInput('initialRecipients', [
        makeRecipient({ id: 1, sendEmail: false }),
        makeRecipient({ id: 2, sendEmail: true }),
      ]);
      fixture.detectChanges();
      component.onSendEmailToggle(1);
      expect(component.selectedRecipients().find(r => r.id === 2)?.sendEmail).toBeTrue();
    });
  });
});
