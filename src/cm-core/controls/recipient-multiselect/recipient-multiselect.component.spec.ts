import { Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, forwardRef, Input, Output } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ControlValueAccessor, NG_VALUE_ACCESSOR, ReactiveFormsModule } from '@angular/forms';
import { By } from '@angular/platform-browser';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { of, Subject } from 'rxjs';

import { ScheduleReportingService } from 'projects/cm-midas-api/api/scheduleReporting.service';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { DictLookupComponent } from 'src/cm-core/modal/dictlookup/dictlookup.component';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { CoreService } from 'src/cm-services/public-api';
import { Recipient, RecipientMultiselectComponent } from './recipient-multiselect.component';

// minimal cm-text stand-in so [formControl] has a value accessor
@Component({
  selector: 'cm-text',
  standalone: true,
  template: '',
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => CmTextStubComponent), multi: true }],
})
class CmTextStubComponent implements ControlValueAccessor {
  @Input() cmclass = '';
  @Output() keyPressed = new EventEmitter<KeyboardEvent>();
  writeValue(): void {}
  registerOnChange(): void {}
  registerOnTouched(): void {}
}

describe('RecipientMultiselectComponent', () => {
  let component: RecipientMultiselectComponent;
  let fixture: ComponentFixture<RecipientMultiselectComponent>;
  let modalService: jasmine.SpyObj<BsModalService>;
  let onHide: Subject<unknown>;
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

  const q = <T extends HTMLElement = HTMLElement>(selector: string): T =>
    fixture.nativeElement.querySelector(selector) as T;
  const qAll = (selector: string): HTMLElement[] => Array.from(fixture.nativeElement.querySelectorAll(selector));

  const setInputs = (inputs: Record<string, unknown>): void => {
    Object.entries(inputs).forEach(([key, value]) => fixture.componentRef.setInput(key, value));
    fixture.detectChanges();
  };

  const cmText = (): CmTextStubComponent =>
    fixture.debugElement.query(By.directive(CmTextStubComponent)).componentInstance as CmTextStubComponent;

  const mockModal = (content: unknown): BsModalRef => {
    const ref = { content, onHide } as unknown as BsModalRef;
    modalService.show.and.returnValue(ref);
    return ref;
  };

  const initialState = (): Record<string, unknown> =>
    modalService.show.calls.mostRecent().args[1]?.initialState as Record<string, unknown>;

  beforeEach(async () => {
    modalService = jasmine.createSpyObj<BsModalService>('BsModalService', ['show']);
    onHide = new Subject<unknown>();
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
        { provide: BsModalService, useValue: modalService },
        { provide: ScheduleReportingService, useValue: scheduleReportingService },
        { provide: AuthenticationService, useValue: authService },
        { provide: CoreService, useValue: coreService },
      ],
    })
      .overrideComponent(RecipientMultiselectComponent, {
        set: { imports: [ReactiveFormsModule, CmTextStubComponent], schemas: [CUSTOM_ELEMENTS_SCHEMA] },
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
      expect(component.searchText.value).toBe('');
      expect(q('.recipients-list')).toBeNull();
      expect(q('.count-text')).toBeNull();
    });

    it('renders label, required marker and search button aria label', () => {
      setInputs({ label: 'Send to' });
      expect(q('.field-label').textContent?.trim()).toBe('Send to');
      expect(q('.field-label').classList).toContain('required');
      expect(q('button').getAttribute('aria-label')).toBe('Search Send to');
    });

    it('omits the required marker when not required', () => {
      setInputs({ required: false });
      expect(q('.field-label').classList).not.toContain('required');
    });

    it('passes the invalid class to cm-text only when invalid and nothing is selected', () => {
      expect(cmText().cmclass).toBe('');
      setInputs({ invalid: true });
      expect(cmText().cmclass).toBe('form-icon-field-invalid');
      setInputs({ initialRecipients: [recipient(1, 'Doe, Jane')] });
      expect(cmText().cmclass).toBe('');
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

  describe('openRecipientLookup', () => {
    beforeEach(() => fixture.detectChanges());

    it('opens a multi-select UserDefn lookup with picked recipients ignored', () => {
      mockModal({});
      setInputs({ label: 'Send to', initialRecipients: [recipient(1, 'Doe, Jane'), recipient(2, 'Roe, Rick')] });
      component.searchText.setValue('  smi  ');

      component.openRecipientLookup();

      expect(modalService.show).toHaveBeenCalledTimes(1);
      const [comp, options] = modalService.show.calls.mostRecent().args;
      expect(comp).toBe(DictLookupComponent);
      expect(options?.class).toBe('dictionary-lookup-modal');
      expect(options?.animated).toBeFalse();
      expect(initialState()).toEqual(
        jasmine.objectContaining({
          dictionary: DictionaryEnum.UserDefn,
          fieldLabelText: 'Send to',
          seedValue: 'smi',
          selectionMode: 'multiple',
          searchSelectors: ['Code', 'Description'],
          ignoreList: [1, 2],
          filterParameter: 'UserDefnUsers',
        })
      );
    });

    it('passes a null seed when the search text is blank', () => {
      mockModal({});
      component.searchText.setValue('   ');
      component.openRecipientLookup();
      expect(initialState()['seedValue']).toBeNull();
    });

    it('passes a null seed when the search text is null', () => {
      mockModal({});
      component.searchText.setValue(null);
      component.openRecipientLookup();
      expect(initialState()['seedValue']).toBeNull();
    });

    it('appends every picked recipient with its own email flag', () => {
      mockModal({ selectedData: [{ OID: '7', Name: 'Ann' }, { OID: 8, Name: 'Bob' }] });
      emailById[7] = true;
      setInputs({ initialRecipients: [recipient(1, 'Doe, Jane')] });
      emitted = [];
      component.searchText.setValue('an');

      component.openRecipientLookup();
      onHide.next(undefined);
      fixture.detectChanges();

      expect(scheduleReportingService.userDefnCheckMailID).toHaveBeenCalledWith('7');
      expect(scheduleReportingService.userDefnCheckMailID).toHaveBeenCalledWith(8);
      expect(component.selectedRecipients()).toEqual([
        recipient(1, 'Doe, Jane'),
        recipient(7, 'Ann', true),
        recipient(8, 'Bob', false),
      ]);
      expect(component.searchText.value).toBe('');
      expect(emitted).toEqual([component.selectedRecipients()]);
      expect(q('.count-text').textContent?.trim()).toBe('3 selected');
    });

    it('skips already-selected recipients and rows without an OID', () => {
      mockModal({ selectedData: [{ OID: '1', Name: 'Doe, Jane' }, { OID: 0, Name: 'Zero' }, null, { OID: 9, Name: 'Cy' }] });
      setInputs({ initialRecipients: [recipient(1, 'Doe, Jane')] });

      component.openRecipientLookup();
      onHide.next(undefined);

      expect(scheduleReportingService.userDefnCheckMailID).toHaveBeenCalledOnceWith(9);
      expect(component.selectedIds()).toEqual([1, 9]);
    });

    it('does nothing when every picked row is already selected', () => {
      mockModal({ selectedData: [{ OID: 1, Name: 'Doe, Jane' }] });
      setInputs({ initialRecipients: [recipient(1, 'Doe, Jane')] });
      emitted = [];

      component.openRecipientLookup();
      onHide.next(undefined);

      expect(scheduleReportingService.userDefnCheckMailID).not.toHaveBeenCalled();
      expect(emitted).toEqual([]);
    });

    it('does nothing when the lookup closes without a selection', () => {
      mockModal({ selectedData: [] });
      component.searchText.setValue('keep');
      component.openRecipientLookup();
      onHide.next(undefined);
      expect(component.selectedRecipients()).toEqual([]);
      expect(component.searchText.value).toBe('keep');
      expect(emitted).toEqual([]);
    });

    it('does nothing when the modal has no content', () => {
      mockModal(undefined);
      component.openRecipientLookup();
      onHide.next(undefined);
      expect(scheduleReportingService.userDefnCheckMailID).not.toHaveBeenCalled();
      expect(emitted).toEqual([]);
    });

    it('only handles the first hide event', () => {
      mockModal({ selectedData: [{ OID: 7, Name: 'Ann' }] });
      component.openRecipientLookup();
      onHide.next(undefined);
      onHide.next(undefined);
      expect(emitted.length).toBe(1);
      expect(component.selectedIds()).toEqual([7]);
    });

    it('is triggered by the search button', () => {
      mockModal({});
      q('button').click();
      expect(modalService.show).toHaveBeenCalledTimes(1);
    });

    it('is triggered by Enter from cm-text and prevents the default action', () => {
      mockModal({});
      const event = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true });
      cmText().keyPressed.emit(event);
      expect(modalService.show).toHaveBeenCalledTimes(1);
      expect(event.defaultPrevented).toBeTrue();
    });

    it('is not triggered by other keys from cm-text', () => {
      mockModal({});
      const event = new KeyboardEvent('keydown', { key: 'a', cancelable: true });
      cmText().keyPressed.emit(event);
      expect(modalService.show).not.toHaveBeenCalled();
      expect(event.defaultPrevented).toBeFalse();
    });

    it('onSearchKeyPressed opens the lookup only for Enter', () => {
      mockModal({});
      component.onSearchKeyPressed(new KeyboardEvent('keydown', { key: 'Tab' }));
      expect(modalService.show).not.toHaveBeenCalled();
      component.onSearchKeyPressed(new KeyboardEvent('keydown', { key: 'Enter' }));
      expect(modalService.show).toHaveBeenCalledTimes(1);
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
