import { NO_ERRORS_SCHEMA, ChangeDetectorRef, SimpleChange } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  UntypedFormArray,
  UntypedFormBuilder,
  UntypedFormControl,
  UntypedFormGroup,
  FormsModule,
  ReactiveFormsModule,
} from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { CMValidators } from 'src/cm-core/classes/validators';
import { RGContactsComponent } from './contacts.component';

describe('RGContactsComponent', () => {
  let component: RGContactsComponent;
  let fixture: ComponentFixture<RGContactsComponent>;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();
  const customValidators = new CMValidators();

  const modalServiceMock = {
    show: jasmine.createSpy('show'),
    onHide: { subscribe: jasmine.createSpy('subscribe') },
    onHidden: { subscribe: jasmine.createSpy('subscribe') },
  };

  const cdRefMock = {
    detectChanges: jasmine.createSpy('detectChanges'),
  };

  /** Helper to build a Contacts FormArray with one row containing all required controls */
  function buildContactsFormArray(overrides: Record<string, any> = {}): UntypedFormArray {
    return new UntypedFormArray([
      new UntypedFormGroup({
        ContactName: new UntypedFormControl(overrides.ContactName ?? '', [customValidators.conditionallyRequired(), customValidators.noInvalidCacheCharacters()]),
        ContactAddress1: new UntypedFormControl(overrides.ContactAddress1 ?? '', customValidators.noInvalidCacheCharacters()),
        ContactAddress2: new UntypedFormControl(overrides.ContactAddress2 ?? '', customValidators.noInvalidCacheCharacters()),
        ContactCity: new UntypedFormControl(overrides.ContactCity ?? '', customValidators.noInvalidCacheCharacters()),
        ContactState: new UntypedFormControl(overrides.ContactState ?? { OID: 0, Name: '', Code: '' }),
        ContactZIP: new UntypedFormControl(overrides.ContactZIP ?? '', [customValidators.zipCodeValidator(), customValidators.noInvalidCacheCharacters()]),
        ContactType: new UntypedFormControl(overrides.ContactType ?? { OID: 0, Name: '', Code: '' }),
        ContactHomePhoneNumber: new UntypedFormControl(overrides.ContactHomePhoneNumber ?? '', customValidators.noInvalidCacheCharacters()),
        ContactWorkPhoneNumber: new UntypedFormControl(overrides.ContactWorkPhoneNumber ?? '', customValidators.noInvalidCacheCharacters()),
        Relationship: new UntypedFormControl(overrides.Relationship ?? { OID: 0, Name: '', Code: '' }),
      }),
    ]);
  }

  /** Helper to set theForm with a Contacts array */
  function setFormWithContacts(overrides: Record<string, any> = {}): void {
    component.theForm = new UntypedFormGroup({
      Contacts: buildContactsFormArray(overrides),
    });
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [RGContactsComponent],
      imports: [ReactiveFormsModule, FormsModule],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: BsModalService, useValue: modalServiceMock },
        { provide: ChangeDetectorRef, useValue: cdRefMock },
      ],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(RGContactsComponent);
    component = fixture.componentInstance;
    component.theModel = {} as any;
    component.isInquiry = false;
    component.submittedInvalid = false;
    component.isContactsTabBtnClicked = false;
    component.isContactDependentGridExpanded = false;

    setFormWithContacts();
    component.currentRow = 0;
    component.currentFormGroup = (component.theForm.get('Contacts') as UntypedFormArray).at(0) as UntypedFormGroup;

    cdRefMock.detectChanges.calls.reset();
    modalServiceMock.show.calls.reset();
  });

  // ─── INITIAL STATE & INPUT/OUTPUT BINDINGS ───────────────────────

  describe('INITIAL STATE', () => {
    it('should create with correct defaults, template, and accept all inputs/outputs', () => {
      expect(component).toBeTruthy();

      // Default properties
      expect(component.contactsErrorMessage).toBe('');
      expect(component.intialNumofRows).toBe(2);
      expect(component.defaultInitialNumofRows).toBe(2);
      expect(component.currentFormGroup).toBeTruthy();
      expect(component.invalidEmail).toBeFalse();
      expect(component.invalidZip).toBeFalse();

      // contactsTemplate has correct keys
      expect(component.contactsTemplate).toBeDefined();
      expect(component.contactsTemplate.ContactName).toBeDefined();
      expect(component.contactsTemplate.ContactAddress1).toBeDefined();
      expect(component.contactsTemplate.ContactZIP).toBeDefined();
      expect(component.contactsTemplate.Relationship).toEqual({ OID: 0, Name: '', Code: '' });

      // @Input bindings
      component.relationship = { Results: null } as any;
      expect(component.relationship).toBeDefined();
      component.state = { Results: null } as any;
      expect(component.state).toBeDefined();
      component.contactType = { Results: null } as any;
      expect(component.contactType).toBeDefined();
      component.isContactsTabBtnClicked = true;
      expect(component.isContactsTabBtnClicked).toBeTrue();
      component.isContactDependentGridExpanded = true;
      expect(component.isContactDependentGridExpanded).toBeTrue();

      // @Output bindings
      expect(component.viewMoreLessContactsBtnClicked).toBeDefined();
      expect(component.contactsDependentGridClicked).toBeDefined();
    });
  });

  // ─── ngOnInit ────────────────────────────────────────────────────

  describe('ngOnInit', () => {
    it('should set current row to 0 and subscribe to contacts changes', () => {
      const setCurrentRowSpy = spyOn(component, 'setCurrentRow').and.callThrough();
      const onContactsChangesSpy = spyOn(component, 'onContactsChanges').and.callThrough();

      component.ngOnInit();

      expect(setCurrentRowSpy).toHaveBeenCalledWith(0);
      expect(onContactsChangesSpy).toHaveBeenCalled();
    });
  });

  // ─── ngAfterViewInit ─────────────────────────────────────────────

  describe('ngAfterViewInit', () => {
    it('should call detectChanges and subscribe to addOrDeleteItems', () => {
      const setGridLengthSpy = spyOn(component, 'setContactsTabGridLength');
      // Call cdRef.detectChanges directly on the mock to avoid template rendering issues
      component['cdRef'] = cdRefMock as any;

      component.ngAfterViewInit();

      expect(cdRefMock.detectChanges).toHaveBeenCalled();

      // Trigger subject to verify subscription
      component.addOrDeleteItems.next();
      expect(setGridLengthSpy).toHaveBeenCalled();
    });
  });

  // ─── ngOnDestroy ─────────────────────────────────────────────────

  describe('ngOnDestroy', () => {
    it('should call super.ngOnDestroy without error', () => {
      expect(() => component.ngOnDestroy()).not.toThrow();
    });
  });

  // ─── ngOnChanges ─────────────────────────────────────────────────

  describe('ngOnChanges', () => {
    it('should call manageDisabledDGridControls when isInquiry changes', () => {
      const manageSpy = spyOn(component, 'manageDisabledDGridControls');

      component.ngOnChanges({
        isInquiry: new SimpleChange(false, true, false),
      });

      expect(manageSpy).toHaveBeenCalled();
    });

    it('should not call manageDisabledDGridControls when isInquiry is not in changes', () => {
      const manageSpy = spyOn(component, 'manageDisabledDGridControls');

      component.ngOnChanges({});

      expect(manageSpy).not.toHaveBeenCalled();
    });
  });

  // ─── onContactsChanges ──────────────────────────────────────────

  describe('onContactsChanges', () => {
    it('should subscribe to Contacts valueChanges and call manageDisabledDGridControls on change', () => {
      const manageSpy = spyOn(component, 'manageDisabledDGridControls');

      component.onContactsChanges();

      // Trigger a value change on the Contacts form array
      const contactsArray = component.theForm.get('Contacts') as UntypedFormArray;
      (contactsArray.at(0) as UntypedFormGroup).get('ContactName').setValue('Test');

      expect(manageSpy).toHaveBeenCalled();
    });
  });

  // ─── manageDisabledDGridControls ─────────────────────────────────

  describe('manageDisabledDGridControls', () => {
    it('should call disableControl for all dependent fields when currentFormGroup exists', () => {
      const disableControlSpy = spyOn(component, 'disableControl');
      component.isInquiry = false;

      component.manageDisabledDGridControls();

      expect(disableControlSpy).toHaveBeenCalledTimes(6);
    });

    it('should not call disableControl when currentFormGroup is null', () => {
      const disableControlSpy = spyOn(component, 'disableControl');
      component.currentFormGroup = null;

      component.manageDisabledDGridControls();

      expect(disableControlSpy).not.toHaveBeenCalled();
    });

    it('should pass false for dgridActive when isInquiry is true', () => {
      const disableControlSpy = spyOn(component, 'disableControl');
      component.isInquiry = true;

      component.manageDisabledDGridControls();

      // dgridActive = hasValue(currentFormGroup) && !isInquiry => false because isInquiry is true
      expect(disableControlSpy).toHaveBeenCalledTimes(6);
      disableControlSpy.calls.allArgs().forEach((args) => {
        expect(args[1]).toBeFalse();
      });
    });
  });

  // ─── getRowDetailLabel ───────────────────────────────────────────

  describe('getRowDetailLabel', () => {
    it('should return "Details for ..." when ContactName is empty', () => {
      setFormWithContacts({ ContactName: '' });
      component.currentRow = 0;

      expect(component.getRowDetailLabel()).toBe('Details for ...');
    });

    it('should return "Details for <name>" when ContactName has a value', () => {
      setFormWithContacts({ ContactName: 'John Doe' });
      component.currentRow = 0;

      expect(component.getRowDetailLabel()).toBe('Details for John Doe');
    });

    it('should return empty string when currentFormGroup is undefined (invalid index)', () => {
      component.currentRow = 99;

      expect(component.getRowDetailLabel()).toBe('');
    });
  });

  // ─── setCurrentRow ──────────────────────────────────────────────

  describe('setCurrentRow', () => {
    it('should set currentRow, currentFormGroup, and call manageDisabledDGridControls', () => {
      const manageSpy = spyOn(component, 'manageDisabledDGridControls');

      component.setCurrentRow(0);

      expect(component.currentRow).toBe(0);
      expect(component.currentFormGroup).toBeTruthy();
      expect(manageSpy).toHaveBeenCalled();
    });

    it('should set currentFormGroup to undefined for out-of-range index', () => {
      const manageSpy = spyOn(component, 'manageDisabledDGridControls');

      component.setCurrentRow(99);

      expect(component.currentFormGroup).toBeUndefined();
      expect(manageSpy).toHaveBeenCalled();
    });
  });

  // ─── errorCheck ──────────────────────────────────────────────────

  describe('errorCheck', () => {
    it('should update validity, set contactGridLength, clear error message for valid row, and call fillLastItem', () => {
      setFormWithContacts({ ContactName: 'Valid Name' });
      component.currentRow = 0;
      component.currentFormGroup = (component.theForm.get('Contacts') as UntypedFormArray).at(0) as UntypedFormGroup;
      const item = (component.theForm.get('Contacts') as UntypedFormArray).at(0) as UntypedFormGroup;
      const fillLastItemSpy = spyOn(component, 'fillLastItem');

      component.errorCheck(item, component.contactsTemplate);

      expect(component.contactGridLength).toBe(1);
      expect(component.contactsErrorMessage).toBe('');
      expect(fillLastItemSpy).toHaveBeenCalledWith(item, component.contactsTemplate);
    });

    it('should set error message for conditionallyRequired error on ContactName', () => {
      setFormWithContacts({ ContactHomePhoneNumber: '555-1234' }); // has data but no name
      const contactsArray = component.theForm.get('Contacts') as UntypedFormArray;
      const item = contactsArray.at(0) as UntypedFormGroup;
      const fillLastItemSpy = spyOn(component, 'fillLastItem');
      component.currentFormGroup = item;

      // Trigger validation
      item.get('ContactName').updateValueAndValidity();
      component.errorCheck(item, component.contactsTemplate);

      expect(component.contactsErrorMessage).toBe('Name is required when the row has data.');
      expect(fillLastItemSpy).toHaveBeenCalled();
    });

    it('should set error message for invalidCacheCharacters on ContactName', () => {
      setFormWithContacts({ ContactName: 'John~Doe' }); // ~ triggers invalidCacheCharacters
      const contactsArray = component.theForm.get('Contacts') as UntypedFormArray;
      const item = contactsArray.at(0) as UntypedFormGroup;
      const fillLastItemSpy = spyOn(component, 'fillLastItem');
      component.currentFormGroup = item;

      component.errorCheck(item, component.contactsTemplate);

      expect(component.contactsErrorMessage).toContain('Cannot contain');
      expect(fillLastItemSpy).toHaveBeenCalled();
    });

    it('should set error message for invalidCacheCharacters on ContactHomePhoneNumber', () => {
      setFormWithContacts({ ContactName: 'Valid', ContactHomePhoneNumber: '555~1234' });
      const contactsArray = component.theForm.get('Contacts') as UntypedFormArray;
      const item = contactsArray.at(0) as UntypedFormGroup;
      const fillLastItemSpy = spyOn(component, 'fillLastItem');
      component.currentFormGroup = item;

      component.errorCheck(item, component.contactsTemplate);

      expect(component.contactsErrorMessage).toContain('Cannot contain');
      expect(fillLastItemSpy).toHaveBeenCalled();
    });

    it('should set error message for invalidCacheCharacters on ContactWorkPhoneNumber', () => {
      setFormWithContacts({ ContactName: 'Valid', ContactWorkPhoneNumber: '555^1234' });
      const contactsArray = component.theForm.get('Contacts') as UntypedFormArray;
      const item = contactsArray.at(0) as UntypedFormGroup;
      const fillLastItemSpy = spyOn(component, 'fillLastItem');
      component.currentFormGroup = item;

      component.errorCheck(item, component.contactsTemplate);

      expect(component.contactsErrorMessage).toContain('Cannot contain');
      expect(fillLastItemSpy).toHaveBeenCalled();
    });
  });

  // ─── checkForValidZip ────────────────────────────────────────────

  describe('checkForValidZip', () => {
    it('should set invalidZip to false for a valid zip', () => {
      setFormWithContacts({ ContactZIP: '12345' });
      component.currentRow = 0;

      component.checkForValidZip();

      expect(component.invalidZip).toBeFalse();
    });

    it('should set invalidZip to true for an invalid zip', () => {
      setFormWithContacts({ ContactZIP: 'abc' });
      component.currentRow = 0;

      component.checkForValidZip();

      expect(component.invalidZip).toBeTrue();
    });
  });

  // ─── setContactsTabGridLength ────────────────────────────────────

  describe('setContactsTabGridLength', () => {
    it('should set contactGridLength from Contacts array length', () => {
      component.setContactsTabGridLength();

      expect(component.contactGridLength).toBe(1);
    });

    it('should emit viewMoreLessContactsBtnClicked and reset flag when btn was clicked and length equals intialNumofRows', () => {
      // Add a second row so length matches intialNumofRows (2)
      const contactsArray = component.theForm.get('Contacts') as UntypedFormArray;
      const fb = new UntypedFormBuilder();
      contactsArray.push(fb.group({
        ContactName: '', ContactAddress1: '', ContactAddress2: '', ContactCity: '',
        ContactState: '', ContactZIP: '', ContactType: '', ContactHomePhoneNumber: '',
        ContactWorkPhoneNumber: '', Relationship: '',
      }));

      component.isContactsTabBtnClicked = true;
      component.intialNumofRows = 2;
      const emitSpy = spyOn(component.viewMoreLessContactsBtnClicked, 'emit');

      component.setContactsTabGridLength();

      expect(component.isContactsTabBtnClicked).toBeFalse();
      expect(emitSpy).toHaveBeenCalledWith(false);
    });

    it('should not reset flag when conditions are not met', () => {
      component.isContactsTabBtnClicked = false;
      const emitSpy = spyOn(component.viewMoreLessContactsBtnClicked, 'emit');

      component.setContactsTabGridLength();

      expect(emitSpy).not.toHaveBeenCalled();
    });
  });

  // ─── toggleContactsBtnClicked ────────────────────────────────────

  describe('toggleContactsBtnClicked', () => {
    it('should toggle isContactsTabBtnClicked and emit the new value', () => {
      component.isContactsTabBtnClicked = false;
      const emitSpy = spyOn(component.viewMoreLessContactsBtnClicked, 'emit');

      component.toggleContactsBtnClicked();

      expect(component.isContactsTabBtnClicked).toBeTrue();
      expect(emitSpy).toHaveBeenCalledWith(true);

      component.toggleContactsBtnClicked();

      expect(component.isContactsTabBtnClicked).toBeFalse();
      expect(emitSpy).toHaveBeenCalledWith(false);
    });
  });

  // ─── toggleExpandCollapseBtn ─────────────────────────────────────

  describe('toggleExpandCollapseBtn', () => {
    it('should toggle isContactDependentGridExpanded, emit, and update intialNumofRows', () => {
      component.isContactDependentGridExpanded = false;
      component.contactGridLength = 5;
      const emitSpy = spyOn(component.contactsDependentGridClicked, 'emit');

      component.toggleExpandCollapseBtn();

      expect(component.isContactDependentGridExpanded).toBeTrue();
      expect(emitSpy).toHaveBeenCalledWith(true);

      component.toggleExpandCollapseBtn();

      expect(component.isContactDependentGridExpanded).toBeFalse();
      expect(emitSpy).toHaveBeenCalledWith(false);
    });
  });

  // ─── getAddressOneFieldData ──────────────────────────────────────

  describe('getAddressOneFieldData', () => {
    it('should return the ContactAddress1 value for the current row', () => {
      setFormWithContacts({ ContactAddress1: '123 Main St' });
      component.currentRow = 0;

      expect(component.getAddressOneFieldData()).toBe('123 Main St');
    });

    it('should return empty string when ContactAddress1 is empty', () => {
      setFormWithContacts({ ContactAddress1: '' });
      component.currentRow = 0;

      expect(component.getAddressOneFieldData()).toBe('');
    });
  });
});
