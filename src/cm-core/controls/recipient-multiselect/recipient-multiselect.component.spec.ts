import { Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, forwardRef, Input, Output } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ControlValueAccessor, NG_VALUE_ACCESSOR, ReactiveFormsModule } from '@angular/forms';
import { By } from '@angular/platform-browser';
import { of } from 'rxjs';

import { DictTerm } from 'projects/cm-midas-api';
import { ScheduleReportingService } from 'projects/cm-midas-api/api/scheduleReporting.service';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { CoreService } from 'src/cm-services/public-api';
import { Recipient, RecipientMultiselectComponent } from './recipient-multiselect.component';

// minimal cm-dictionary stand-in so [formControl] has a value accessor
@Component({
  selector: 'cm-dictionary',
  standalone: true,
  template: '',
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => CmDictionaryStubComponent), multi: true }],
})
class CmDictionaryStubComponent implements ControlValueAccessor {
  @Input() dictionary: string;
  @Input() filterParameter: string;
  @Input() fieldLabelText: string;
  @Input() oidIgnoreList: number[];
  @Input() dictionaryFilter: number[];
  @Input() maxToReturn: string;
  @Input() cmclass = '';
  @Output() changed = new EventEmitter<DictTerm>();
  writeValue(): void {}
  registerOnChange(): void {}
  registerOnTouched(): void {}
}

describe('RecipientMultiselectComponent', () => {
  let component: RecipientMultiselectComponent;
  let fixture: ComponentFixture<RecipientMultiselectComponent>;
  let emitted: Recipient[][];
  let emailById: Record<number, boolean>;

  const scheduleReportingService = {
    userDefnCheckMailID: jasmine.createSpy('userDefnCheckMailID'),
  };
  const authService = { getUser: jasmine.createSpy('getUser') };
  const coreService = { dictItemGet: jasmine.createSpy('dictItemGet') };

  const recipient = (id: number, name: string, hasEmail = true, sendEmail = hasEmail): Recipient => ({
    id,
    name,
    sendEmail,
    hasEmail,
  });

  const term = (OID: number | string, Name: string): DictTerm => ({ OID, Name }) as unknown as DictTerm;

  const q = <T extends HTMLElement = HTMLElement>(selector: string): T =>
    fixture.nativeElement.querySelector(selector) as T;
  const qAll = (selector: string): HTMLElement[] => Array.from(fixture.nativeElement.querySelectorAll(selector));

  const setInputs = (inputs: Record<string, unknown>): void => {
    Object.entries(inputs).forEach(([key, value]) => fixture.componentRef.setInput(key, value));
    fixture.detectChanges();
  };

  const dict = (): CmDictionaryStubComponent =>
    fixture.debugElement.query(By.directive(CmDictionaryStubComponent)).componentInstance as CmDictionaryStubComponent;

  beforeEach(async () => {
    emitted = [];
    emailById = {};

    scheduleReportingService.userDefnCheckMailID.calls.reset();
    scheduleReportingService.userDefnCheckMailID.and.callFake((oid: number) => of(emailById[Number(oid)] ?? false));
    authService.getUser.calls.reset();
    authService.getUser.and.returnValue(null);
    coreService.dictItemGet.calls.reset();
    coreService.dictItemGet.and.returnValue(of({ Name: 'Current, User' }));

    await TestBed.configureTestingModule({
      imports: [RecipientMultiselectComponent],
      providers: [
        { provide: ScheduleReportingService, useValue: scheduleReportingService },
        { provide: AuthenticationService, useValue: authService },
        { provide: CoreService, useValue: coreService },
      ],
    })
      .overrideComponent(RecipientMultiselectComponent, {
        set: { imports: [ReactiveFormsModule, CmDictionaryStubComponent], schemas: [CUSTOM_ELEMENTS_SCHEMA] },
      })
      .compileComponents();

    fixture = TestBed.createComponent(RecipientMultiselectComponent);
    component = fixture.componentInstance;
    component.recipientsChanged.subscribe((v) => emitted.push(v));
  });

  describe('defaults', () => {
    beforeEach(() => fixture.detectChanges());

    it('uses default input values and starts empty', () => {
      expect(component.label()).toBe('Recipients');
      expect(component.required()).toBeTrue();
      expect(component.invalid()).toBeFalse();
      expect(component.initialRecipients()).toBeNull();
      expect(component.selectedRecipients()).toEqual([]);
      expect(component.selectedIds()).toEqual([]);
      expect(component.selectedTerm.value).toBeNull();
      expect(q('.recipients-list')).toBeNull();
      expect(q('.count-text')).toBeNull();
    });

    it('renders label and required marker', () => {
      setInputs({ label: 'Send to' });
      expect(q('.field-label').textContent?.trim()).toBe('Send to');
      expect(q('.field-label').classList).toContain('required');
    });

    it('omits the required marker when not required', () => {
      setInputs({ required: false });
      expect(q('.field-label').classList).not.toContain('required');
    });

    it('configures cm-dictionary for the users dictionary', () => {
      setInputs({ label: 'Send to' });
      expect(dict().dictionary).toBe('UserDefn');
      expect(dict().filterParameter).toBe('UserDefnUsers');
      expect(dict().fieldLabelText).toBe('Send to');
      expect(dict().maxToReturn).toBe('10000');
    });

    it('passes the invalid class only when invalid and nothing is selected', () => {
      expect(dict().cmclass).toBe('');
      setInputs({ invalid: true });
      expect(dict().cmclass).toBe('form-icon-field-invalid');
      setInputs({ initialRecipients: [recipient(1, 'Doe, Jane')] });
      expect(dict().cmclass).toBe('');
    });
  });

  describe('already-selected recipients', () => {
    beforeEach(() => fixture.detectChanges());

    it('passes selected ids to both the typeahead and lookup ignore lists', () => {
      expect(dict().oidIgnoreList).toEqual([]);
      expect(dict().dictionaryFilter).toEqual([]);

      setInputs({ initialRecipients: [recipient(1, 'Doe, Jane'), recipient(2, 'Roe, Rick')] });

      expect(dict().oidIgnoreList).toEqual([1, 2]);
      expect(dict().dictionaryFilter).toEqual([1, 2]);
    });

    it('updates the ignore lists after a recipient is added and removed', () => {
      dict().changed.emit(term(7, 'Ann'));
      fixture.detectChanges();
      expect(dict().dictionaryFilter).toEqual([7]);

      component.onRemoveRecipient(7);
      fixture.detectChanges();
      expect(dict().dictionaryFilter).toEqual([]);
      expect(dict().oidIgnoreList).toEqual([]);
    });
  });

  describe('default user load', () => {
    it('does not load when there is no logged-in user', () => {
      fixture.detectChanges();
      expect(coreService.dictItemGet).not.toHaveBeenCalled();
      expect(emitted).toEqual([]);
    });

    it('adds the logged-in user as the default recipient', () => {
      authService.getUser.and.returnValue({ OID: 5 });
      emailById[5] = true;
      fixture.detectChanges();

      expect(coreService.dictItemGet).toHaveBeenCalledOnceWith(DictionaryEnum.UserDefn, 5, 0);
      expect(scheduleReportingService.userDefnCheckMailID).toHaveBeenCalledWith(5);
      expect(component.selectedRecipients()).toEqual([recipient(5, 'Current, User', true)]);
      expect(emitted).toEqual([[recipient(5, 'Current, User', true)]]);
      fixture.detectChanges();
      expect(dict().dictionaryFilter).toEqual([5]);
    });

    it('skips the default recipient when the user name does not resolve', () => {
      authService.getUser.and.returnValue({ OID: 5 });
      coreService.dictItemGet.and.returnValue(of(null));
      fixture.detectChanges();
      expect(component.selectedRecipients()).toEqual([]);
      expect(emitted).toEqual([]);
    });

    it('loads only once while initialRecipients stays null', () => {
      authService.getUser.and.returnValue({ OID: 5 });
      fixture.detectChanges();
      setInputs({ label: 'Other' });
      expect(coreService.dictItemGet).toHaveBeenCalledTimes(1);
    });

    it('reloads the default user after initialRecipients goes back to null', () => {
      authService.getUser.and.returnValue({ OID: 5 });
      setInputs({ initialRecipients: [recipient(1, 'Doe, Jane')] });
      expect(coreService.dictItemGet).not.toHaveBeenCalled();

      setInputs({ initialRecipients: null });
      expect(coreService.dictItemGet).toHaveBeenCalledTimes(1);
      expect(component.selectedIds()).toEqual([5]);
    });
  });

  describe('initialRecipients', () => {
    it('applies and emits the provided recipients', () => {
      const list = [recipient(1, 'Doe, Jane'), recipient(2, 'Roe, Rick', false)];
      setInputs({ initialRecipients: list });
      expect(component.selectedRecipients()).toBe(list);
      expect(emitted).toEqual([list]);
      expect(q('.count-text').textContent?.trim()).toBe('2 selected');
      expect(qAll('.recipient-name').map((e) => e.textContent?.trim())).toEqual(['Doe, Jane', 'Roe, Rick']);
    });

    it('applies an empty list as-is without loading the default user', () => {
      authService.getUser.and.returnValue({ OID: 5 });
      setInputs({ initialRecipients: [] });
      expect(component.selectedRecipients()).toEqual([]);
      expect(coreService.dictItemGet).not.toHaveBeenCalled();
    });

    it('applies a new list reference', () => {
      setInputs({ initialRecipients: [recipient(1, 'Doe, Jane')] });
      setInputs({ initialRecipients: [recipient(3, 'Poe, Ed')] });
      expect(component.selectedIds()).toEqual([3]);
      expect(emitted.length).toBe(2);
    });
  });

  describe('onRecipientSelected', () => {
    beforeEach(() => fixture.detectChanges());

    it('ignores a null term', () => {
      component.onRecipientSelected(null);
      expect(scheduleReportingService.userDefnCheckMailID).not.toHaveBeenCalled();
      expect(emitted).toEqual([]);
    });

    it('ignores a term without an OID', () => {
      component.onRecipientSelected(term(0, 'Zero'));
      expect(scheduleReportingService.userDefnCheckMailID).not.toHaveBeenCalled();
    });

    it('adds a new recipient with its email flag, clears the field and emits', () => {
      emailById[7] = true;
      component.selectedTerm.setValue(term(7, 'Ann'));

      component.onRecipientSelected(term(7, 'Ann'));
      fixture.detectChanges();

      expect(scheduleReportingService.userDefnCheckMailID).toHaveBeenCalledOnceWith(7);
      expect(component.selectedRecipients()).toEqual([recipient(7, 'Ann', true)]);
      expect(component.selectedTerm.value).toBeNull();
      expect(emitted).toEqual([[recipient(7, 'Ann', true)]]);
      expect(q('.count-text').textContent?.trim()).toBe('1 selected');
    });

    it('records no-email recipients as not sending email', () => {
      component.onRecipientSelected(term(8, 'Bob'));
      expect(component.selectedRecipients()).toEqual([recipient(8, 'Bob', false)]);
    });

    it('rejects a duplicate by numeric OID and clears the field', () => {
      setInputs({ initialRecipients: [recipient(1, 'Doe, Jane')] });
      emitted = [];
      component.selectedTerm.setValue(term(1, 'Doe, Jane'));

      component.onRecipientSelected(term(1, 'Doe, Jane'));

      expect(scheduleReportingService.userDefnCheckMailID).not.toHaveBeenCalled();
      expect(component.selectedTerm.value).toBeNull();
      expect(component.selectedIds()).toEqual([1]);
      expect(emitted).toEqual([]);
    });

    it('rejects a duplicate when the term OID is a string', () => {
      setInputs({ initialRecipients: [recipient(1, 'Doe, Jane')] });
      component.onRecipientSelected(term('1', 'Doe, Jane'));
      expect(scheduleReportingService.userDefnCheckMailID).not.toHaveBeenCalled();
      expect(component.selectedIds()).toEqual([1]);
    });

    it('is triggered by the cm-dictionary changed event', () => {
      dict().changed.emit(term(9, 'Cy'));
      expect(component.selectedIds()).toEqual([9]);
    });
  });

  describe('recipient cards', () => {
    beforeEach(() => {
      setInputs({ initialRecipients: [recipient(1, 'Doe, Jane', true), recipient(2, 'Roe, Rick', false)] });
      emitted = [];
    });

    it('shows the send-email toggle for users with email and a badge otherwise', () => {
      const cards = qAll('.recipient-card');
      expect(cards[0].querySelector('.email-checkbox')).not.toBeNull();
      expect(cards[0].querySelector<HTMLInputElement>('.email-checkbox')?.checked).toBeTrue();
      expect(cards[1].querySelector('.email-checkbox')).toBeNull();
      expect(cards[1].querySelector('.no-email-badge')?.textContent?.trim()).toBe('NO EMAIL ON FILE');
    });

    it('onSendEmailToggle flips only the targeted recipient and emits', () => {
      component.onSendEmailToggle(1);
      expect(component.selectedRecipients()).toEqual([
        recipient(1, 'Doe, Jane', true, false),
        recipient(2, 'Roe, Rick', false),
      ]);
      expect(emitted).toEqual([component.selectedRecipients()]);
    });

    it('toggles via the email checkbox', () => {
      q('.email-checkbox').dispatchEvent(new Event('change'));
      expect(component.selectedRecipients()[0].sendEmail).toBeFalse();
    });

    it('onRemoveRecipient removes the recipient and emits the remainder', () => {
      component.onRemoveRecipient(1);
      expect(component.selectedIds()).toEqual([2]);
      expect(emitted).toEqual([[recipient(2, 'Roe, Rick', false)]]);
    });

    it('removes via the remove icon and hides the list when empty', () => {
      qAll('.remove-icon')[1].click();
      fixture.detectChanges();
      expect(qAll('.recipient-card').length).toBe(1);
      qAll('.remove-icon')[0].click();
      fixture.detectChanges();
      expect(q('.recipients-list')).toBeNull();
      expect(q('.count-text')).toBeNull();
    });
  });
});
