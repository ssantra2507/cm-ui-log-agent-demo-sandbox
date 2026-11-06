import { NO_ERRORS_SCHEMA } from '@angular/core';
import { By } from '@angular/platform-browser';
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { Subject, of, throwError } from 'rxjs';
import { FocusCriteriaDefnCheckName, FocusDefnCriteriaOrigin } from 'projects/cm-midas-api';
import { constantRDE } from 'src/cm-core/classes/constant';
import { CMValidators } from 'src/cm-core/classes/validators';
import { StaticdropdownComponent } from 'src/cm-core/controls/staticdropdown/staticdropdown.component';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { StudyDetailsModalComponent } from './study-details-modal.component';

describe('StudyDetailsModalComponent', () => {
  let component: StudyDetailsModalComponent;
  let fixture: ComponentFixture<StudyDetailsModalComponent>;
  let formDefinitionService: jasmine.SpyObj<FormDefinitionService>;
  let modalRef: jasmine.SpyObj<BsModalRef>;
  let duplicate$: Subject<FocusCriteriaDefnCheckName>;

  beforeEach(async () => {
    duplicate$ = new Subject<FocusCriteriaDefnCheckName>();
    formDefinitionService = jasmine.createSpyObj<FormDefinitionService>('FormDefinitionService', ['isRdeFormExist']);
    formDefinitionService.isRdeFormExist.and.returnValue(duplicate$.asObservable() as never);
    modalRef = jasmine.createSpyObj<BsModalRef>('BsModalRef', ['hide']);

    await TestBed.configureTestingModule({
      imports: [StudyDetailsModalComponent],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: BsModalRef, useValue: modalRef },
        { provide: FormDefinitionService, useValue: formDefinitionService },
        CMValidators,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(StudyDetailsModalComponent);
    component = fixture.componentInstance;
  });

  const settle = (isDuplicate = false): void => duplicate$.next({ IsDuplicate: isDuplicate });

  /**
   * Stands in for the modal host so the focus assertions can read the selector that was used.
   *
   * The real `cm-text` / `cm-staticdropdown` never render under `NO_ERRORS_SCHEMA`, so a live fixture
   * has no `input` to find — and the selector *is* the fix: the name field is looked up by its `id`,
   * the Type field through its class, and the caret has to land on the `input` inside the Alloy
   * dropdown rather than on the custom element.
   */
  const stubHost = (target: { focus: jasmine.Spy } | null = { focus: jasmine.createSpy('focus') }) => {
    const querySelector = jasmine.createSpy('querySelector').and.returnValue(target);
    component['hostRef'] = { nativeElement: { querySelector } } as never;
    return { querySelector, target };
  };

  describe('ngOnInit', () => {
    it('uppercases the incoming name and copies the type', () => {
      component.studyName = 'alpha';
      component.studyType = 'Patient';
      component.ngOnInit();
      expect(component.nameControl.value).toBe('ALPHA');
      expect(component.typeControl.value).toBe('Patient');
    });

    it('tolerates a null studyName/studyType', () => {
      component.studyName = null as unknown as string;
      component.studyType = null as unknown as string;
      component.ngOnInit();
      expect(component.nameControl.value).toBe('');
      expect(component.typeControl.value).toBe('');
    });

    it('drops the required validator on Type when Type is not editable', () => {
      component.isNewDefinition = false;
      component.ngOnInit();
      component.typeControl.setValue('');
      expect(component.typeControl.valid).toBeTrue();
    });

    it('keeps the required validator on Type while it is editable', () => {
      component.isNewDefinition = true;
      component.isFocusDefinition = true;
      component.ngOnInit();
      component.typeControl.setValue('');
      expect(component.typeControl.valid).toBeFalse();
    });
  });

  describe('isTypeEditable', () => {
    it('is true only when new and a Focus definition', () => {
      component.isNewDefinition = true;
      component.isFocusDefinition = true;
      expect(component.isTypeEditable).toBeTrue();
    });

    it('is false once the definition is saved', () => {
      component.isNewDefinition = false;
      component.isFocusDefinition = true;
      expect(component.isTypeEditable).toBeFalse();
    });

    it('is false for a non-Focus definition even when new', () => {
      component.isNewDefinition = true;
      component.isFocusDefinition = false;
      expect(component.isTypeEditable).toBeFalse();
    });

    it('is true for a new definition launched from the combined RDE listing', () => {
      component.isNewDefinition = true;
      component.isFocusDefinition = false;
      component.isRDEListing = true;
      expect(component.isTypeEditable).toBeTrue();
    });

    it('is false for a saved definition from the RDE listing', () => {
      component.isNewDefinition = false;
      component.isRDEListing = true;
      expect(component.isTypeEditable).toBeFalse();
    });

    // Medical Records Definition (MRS, task 11.12): every MRS definition is Encounter, so Type is hidden.
    it('is false when showType is false, even for a new Focus definition', () => {
      component.showType = false;
      component.isNewDefinition = true;
      component.isFocusDefinition = true;
      expect(component.isTypeEditable).toBeFalse();
    });

    it('is false when showType is false for a new RDE listing definition', () => {
      component.showType = false;
      component.isNewDefinition = true;
      component.isRDEListing = true;
      expect(component.isTypeEditable).toBeFalse();
    });
  });

  describe('typeDropdownOptions', () => {
    it('offers only the current value when the type is locked and set', () => {
      component.isNewDefinition = false;
      component.studyType = 'Patient';
      expect(component.typeDropdownOptions).toEqual([{ key: 'Patient', text: 'Patient' }]);
    });

    it('offers nothing when the type is locked and empty', () => {
      component.isNewDefinition = false;
      component.studyType = '';
      expect(component.typeDropdownOptions).toEqual([]);
    });

    it('maps the host type list, filtering out blank entries', () => {
      component.isNewDefinition = true;
      component.isFocusDefinition = true;
      component.typeOptions = [{ type: 'Patient' }, { type: '' }, { type: 'Encounter' }];
      expect(component.typeDropdownOptions).toEqual([
        { key: 'Patient', text: 'Patient' },
        { key: 'Encounter', text: 'Encounter' },
      ]);
    });

    it('handles a missing typeOptions list', () => {
      component.isNewDefinition = true;
      component.isFocusDefinition = true;
      component.typeOptions = null as unknown as Array<{ type: string }>;
      expect(component.typeDropdownOptions).toEqual([]);
    });
  });

  describe('header / label text', () => {
    it('uses Focus wording for a Focus definition', () => {
      component.isFocusDefinition = true;
      expect(component.headerText).toBe('Focus Study Definition details');
      expect(component.nameLabel).toBe('Focus Study name');
      expect(component.typeLabel).toBe('Focus Study type');
    });

    it('uses generic wording otherwise', () => {
      component.isFocusDefinition = false;
      expect(component.headerText).toBe('Details');
      expect(component.nameLabel).toBe('Name');
      expect(component.typeLabel).toBe('Type');
    });

    it('uses Remote Data Entry wording for an RDE definition', () => {
      component.isFocusDefinition = false;
      component.isRDE = true;
      expect(component.headerText).toBe('Remote Data Entry Definition details');
      expect(component.nameLabel).toBe('Remote Data Entry name');
      expect(component.typeLabel).toBe('Remote Data Entry type');
    });
  });

  describe('name / type getters', () => {
    it('name trims and uppercases the raw control value', () => {
      component.nameControl.setValue('  copy of alpha  ');
      expect(component.name).toBe('COPY OF ALPHA');
    });

    it('name defaults to empty string for a null control value', () => {
      component.nameControl.setValue(null);
      expect(component.name).toBe('');
    });

    it('type defaults to empty string for a null control value', () => {
      component.typeControl.setValue(null);
      expect(component.type).toBe('');
    });

    it('isTooLong is false at the cap and true past it', () => {
      component.nameControl.setValue('A'.repeat(component.nameMaxLength));
      expect(component.isTooLong).toBeFalse();
      component.nameControl.setValue('A'.repeat(component.nameMaxLength + 1));
      expect(component.isTooLong).toBeTrue();
    });

    it('isEmpty reflects the trimmed length', () => {
      component.nameControl.setValue('   ');
      expect(component.isEmpty).toBeTrue();
      component.nameControl.setValue('A');
      expect(component.isEmpty).toBeFalse();
    });
  });

  describe('validationMessage', () => {
    it('returns empty string for an empty name before any save attempt', () => {
      component.nameControl.setValue('');
      expect(component.validationMessage).toBe('');
    });

    it('returns Required for an empty name after save is attempted', () => {
      component.nameControl.setValue('');
      component.save();
      expect(component.validationMessage).toBe(constantRDE.required);
    });

    it('clears Required once a name is typed', () => {
      component.nameControl.setValue('');
      component.save();
      expect(component.validationMessage).toBe(constantRDE.required);
      component.nameControl.setValue('ALPHA');
      expect(component.validationMessage).toBe('');
    });

    it('reports the length message without waiting for a save attempt', () => {
      component.nameControl.setValue('A'.repeat(component.nameMaxLength + 1));
      expect(component.validationMessage).toBe(`${component.nameLabel} must be ${component.nameMaxLength} characters or fewer.`);
    });

    it('reports the duplicate message only when flagged, without waiting for a save attempt', () => {
      component.nameControl.setValue('ALPHA');
      component.isDuplicateName = false;
      expect(component.validationMessage).toBe('');
      component.isDuplicateName = true;
      component.duplicateMessage = 'ALPHA is duplicate';
      expect(component.validationMessage).toBe('ALPHA is duplicate');
    });

    it('returns empty string for a valid prefilled name before any save attempt', () => {
      component.studyName = 'VALID NAME';
      component.ngOnInit();
      expect(component.validationMessage).toBe('');
    });
  });

  describe('typeValidationMessage', () => {
    it('returns empty string before any save attempt', () => {
      component.isNewDefinition = true;
      component.isFocusDefinition = true;
      component.typeControl.setValue('');
      expect(component.typeValidationMessage).toBe('');
    });

    it('returns Required after save() when Type is editable and unset', () => {
      component.isNewDefinition = true;
      component.isFocusDefinition = true;
      component.nameControl.setValue('ALPHA');
      component.typeControl.setValue('');
      component.save();
      expect(component.typeValidationMessage).toBe(constantRDE.required);
    });

    it('clears once a Type is selected', () => {
      component.isNewDefinition = true;
      component.isFocusDefinition = true;
      component.nameControl.setValue('ALPHA');
      component.typeControl.setValue('');
      component.save();
      expect(component.typeValidationMessage).toBe(constantRDE.required);
      component.typeControl.setValue('Patient');
      expect(component.typeValidationMessage).toBe('');
    });

    it('returns empty string when Type is not editable, even after a save attempt', () => {
      component.isNewDefinition = false;
      component.nameControl.setValue('ALPHA');
      component.typeControl.setValue('');
      component.save();
      expect(component.typeValidationMessage).toBe('');
    });
  });

  // AB#1763977 — `^ ~ \` are hard-rejected on a definition name by legacy
  // (`DictLU/DLUcontrol.vb:864-885`). Typing is allowed; the message is inline.
  describe('invalid Cache characters (AB#1763977)', () => {
    beforeEach(() => component.ngOnInit());

    it('attaches noInvalidCacheCharacters to the name control in ngOnInit', () => {
      component.nameControl.setValue('ALPHA~');
      expect(component.nameControl.hasError('invalidCacheCharacters')).toBeTrue();
    });

    it('reports no offending characters for a clean name', () => {
      component.nameControl.setValue('ALPHA STUDY');
      expect(component.invalidCacheCharacters).toBe('');
      expect(component.validationMessage).toBe('');
      expect(component.isSaveDisabled).toBeFalse();
    });

    it('does not block typing — the value is kept, not stripped', () => {
      component.nameControl.setValue('ALPHA~^\\');
      expect(component.nameControl.value).toBe('ALPHA~^\\');
    });

    it('surfaces a single offending character', () => {
      component.nameControl.setValue('ALPHA~');
      expect(component.invalidCacheCharacters).toBe('~');
      expect(component.validationMessage).toBe('Cannot contain ~');
    });

    it('surfaces two offending characters in the validator’s wording', () => {
      component.nameControl.setValue('ALPHA^~');
      expect(component.validationMessage).toBe('Cannot contain ^ or ~');
    });

    it('surfaces all three offending characters, as the bug reproduced them', () => {
      component.nameControl.setValue('TESTTEST~^\\');
      expect(component.validationMessage).toBe('Cannot contain ^, ~, or \\');
    });

    it('surfaces a lone backslash', () => {
      component.nameControl.setValue('ALPHA\\BETA');
      expect(component.validationMessage).toBe('Cannot contain \\');
    });

    // The path-reserved set, restricted on create and edit alongside the Cache characters above.
    ['/', ':', '*', '?', '<', '>', '|', '"'].forEach((char) => {
      it(`refuses the path-reserved ${char} and blocks Apply`, () => {
        component.nameControl.setValue(`ALPHA${char}BETA`);
        expect(component.invalidCacheCharacters).toBe(char);
        expect(component.validationMessage).toBe(`Cannot contain ${char}`);
        expect(component.isSaveDisabled).toBeTrue();
      });
    });

    it('does not block typing a path-reserved character — the value is kept, not stripped', () => {
      component.nameControl.setValue('ALPHA/BETA');
      expect(component.nameControl.value).toBe('ALPHA/BETA');
    });

    it('surfaces Cache and path-reserved characters together, in the declared order', () => {
      component.nameControl.setValue('A|B/C^');
      expect(component.validationMessage).toBe('Cannot contain ^, /, or |');
    });

    it('keeps the deactivation marker legal', () => {
      component.nameControl.setValue('ALPHA STUDY@');
      expect(component.invalidCacheCharacters).toBe('');
      expect(component.isSaveDisabled).toBeFalse();
    });

    it('ranks the character message above length and duplicate', () => {
      component.nameControl.setValue('A'.repeat(component.nameMaxLength + 1) + '^');
      component.isDuplicateName = true;
      component.duplicateMessage = 'dupe';
      expect(component.validationMessage).toBe('Cannot contain ^');
    });

    it('reports Required ahead of the character message, but only after a save attempt', () => {
      component.nameControl.setValue('');
      expect(component.validationMessage).toBe('');
      component.save();
      expect(component.validationMessage).toBe(constantRDE.required);
    });

    it('disables Apply while the name carries a delimiter, and re-enables it when removed', () => {
      component.nameControl.setValue('ALPHA^');
      expect(component.isSaveDisabled).toBeTrue();
      component.nameControl.setValue('ALPHA');
      expect(component.isSaveDisabled).toBeFalse();
    });

    it('save() commits nothing while the name carries a delimiter', () => {
      const confirmed = jasmine.createSpy('confirmed');
      component.confirmed.subscribe(confirmed);
      component.nameControl.setValue('ALPHA^');
      component.save();
      expect(confirmed).not.toHaveBeenCalled();
      expect(modalRef.hide).not.toHaveBeenCalled();
    });

    it('does not issue a duplicate check for a name that can never be saved', () => {
      formDefinitionService.isRdeFormExist.calls.reset();
      component.nameControl.setValue('ALPHA^');
      component.onNameBlur();
      expect(formDefinitionService.isRdeFormExist).not.toHaveBeenCalled();
    });

    it('resumes duplicate checking once the delimiter is removed', () => {
      formDefinitionService.isRdeFormExist.calls.reset();
      component.nameControl.setValue('ALPHA^');
      component.onNameBlur();
      component.nameControl.setValue('ALPHA');
      component.onNameInput();
      component.onNameBlur();
      expect(formDefinitionService.isRdeFormExist).toHaveBeenCalledWith('ALPHA');
    });
  });

  describe('isSaveDisabled', () => {
    it('is disabled when empty, too long, or duplicate', () => {
      component.nameControl.setValue('');
      expect(component.isSaveDisabled).toBeTrue();

      component.nameControl.setValue('A'.repeat(component.nameMaxLength + 1));
      expect(component.isSaveDisabled).toBeTrue();

      component.nameControl.setValue('ALPHA');
      component.isDuplicateName = true;
      expect(component.isSaveDisabled).toBeTrue();

      component.isDuplicateName = false;
      expect(component.isSaveDisabled).toBeFalse();
    });

    it('is disabled while Type is editable and unset', () => {
      component.isNewDefinition = true;
      component.isFocusDefinition = true;
      component.nameControl.setValue('ALPHA');
      component.typeControl.setValue('');
      expect(component.isSaveDisabled).toBeTrue();
      component.typeControl.setValue('Patient');
      expect(component.isSaveDisabled).toBeFalse();
    });

    it('is not affected by isCheckingName', () => {
      component.nameControl.setValue('ALPHA');
      component.isDuplicateName = false;
      component.isCheckingName = true;
      expect(component.isSaveDisabled).toBeFalse();
    });
  });

  describe('onNameBlur / onNameInput', () => {
    it('onNameBlur uppercases the control and re-checks for a duplicate', () => {
      component.studyName = 'existing';
      component.nameControl.setValue('alpha');
      component.onNameBlur();
      expect(component.nameControl.value).toBe('ALPHA');
      expect(formDefinitionService.isRdeFormExist).toHaveBeenCalledWith('ALPHA');
    });

    it('onNameBlur coerces a null control value to empty string', () => {
      component.studyName = 'existing';
      component.nameControl.setValue(null);
      component.onNameBlur();
      expect(component.nameControl.value).toBe('');
      expect(formDefinitionService.isRdeFormExist).not.toHaveBeenCalled();
    });

    it('onNameInput clears the duplicate verdict and cache', () => {
      component.isDuplicateName = true;
      component.duplicateMessage = 'x';
      component['lastCheckedName'] = 'ALPHA';
      component.onNameInput();
      expect(component.isDuplicateName).toBeFalse();
      expect(component.duplicateMessage).toBe('');
      expect(component['lastCheckedName']).toBeNull();
    });
  });

  describe('onTypeChange', () => {
    // Type is a choice: a new Focus definition offering Patient / Encounter.
    beforeEach(() => {
      component.isNewDefinition = true;
      component.isFocusDefinition = true;
      component.typeOptions = [{ type: 'Patient' }, { type: 'Encounter' }];
    });

    it('reads the selected key from event.detail and dirties the control', () => {
      component.typeControl.setValue('Patient');
      component.onTypeChange({ detail: 'Encounter' });
      expect(component.typeControl.value).toBe('Encounter');
      expect(component.typeControl.dirty).toBeTrue();
    });

    it('does nothing when the selection has not changed', () => {
      component.typeControl.setValue('Patient');
      component.onTypeChange({ detail: 'Patient' });
      expect(component.typeControl.dirty).toBeFalse();
    });

    it('coerces a missing detail to an empty string', () => {
      component.typeControl.setValue('Patient');
      component.onTypeChange({});
      expect(component.typeControl.value).toBe('');
    });

    it('tolerates a missing event entirely', () => {
      component.typeControl.setValue('Patient');
      component.onTypeChange(undefined as never);
      expect(component.typeControl.value).toBe('');
    });

    // AB#1774740 — Alloy's non-searchable type-ahead reads the key off `<li>.value`, which the DOM
    // coerces to `0` for string keys; the modal must never take that as a pick.
    describe('keys that are not in the list (AB#1774740)', () => {
      it('treats the type-ahead`s numeric 0 as nothing chosen', () => {
        component.typeControl.setValue('');
        component.onTypeChange({ detail: 0 as never });
        expect(component.typeControl.value).toBe('');
        expect(component.type).toBe('');
        expect(component.typeControl.dirty).toBeFalse();
      });

      it('clears a previous pick when an unknown key arrives', () => {
        component.typeControl.setValue('Patient');
        component.onTypeChange({ detail: 'Ri' });
        expect(component.typeControl.value).toBe('');
        expect(component.typeControl.dirty).toBeTrue();
      });

      it('treats an empty-string key as nothing chosen', () => {
        component.typeControl.setValue('Encounter');
        component.onTypeChange({ detail: '' });
        expect(component.typeControl.value).toBe('');
      });

      it('treats a null key (filter cleared) as nothing chosen', () => {
        component.typeControl.setValue('Encounter');
        component.onTypeChange({ detail: null as never });
        expect(component.typeControl.value).toBe('');
      });

      it('matches keys exactly — a case variant is not a pick', () => {
        component.typeControl.setValue('');
        component.onTypeChange({ detail: 'patient' });
        expect(component.typeControl.value).toBe('');
      });

      it('rejects every key when the type list is empty', () => {
        component.typeOptions = [];
        component.typeControl.setValue('');
        component.onTypeChange({ detail: 'Patient' });
        expect(component.typeControl.value).toBe('');
      });

      it('accepts only the saved value while Type is locked', () => {
        component.isNewDefinition = false;
        component.studyType = 'Patient';
        component.typeControl.setValue('Patient');
        component.onTypeChange({ detail: 'Encounter' });
        expect(component.typeControl.value).toBe('');
        component.onTypeChange({ detail: 'Patient' });
        expect(component.typeControl.value).toBe('Patient');
      });

      it('keeps Apply refused and shows Required after an unknown key', () => {
        component.nameControl.setValue('ALPHA');
        component.onTypeChange({ detail: 0 as never });
        component.save();
        expect(component.isSaveDisabled).toBeTrue();
        expect(component.typeValidationMessage).toBe(constantRDE.required);
        expect(modalRef.hide).not.toHaveBeenCalled();
      });

      it('lets Apply through once a real option is then picked', () => {
        const confirmed = jasmine.createSpy('confirmed');
        component.confirmed.subscribe(confirmed);
        component.nameControl.setValue('ALPHA');
        component.onTypeChange({ detail: 0 as never });
        component.onTypeChange({ detail: 'Encounter' });
        component.save();
        expect(confirmed).toHaveBeenCalledWith({ name: 'ALPHA', type: 'Encounter' });
      });
    });
  });

  // The template half of AB#1774740: `searchable` is read off the rendered `cm-staticdropdown`
  // instance (CmCoreModule declares it), `nospell` off its host element, where RapidSpell looks for it.
  describe('Type dropdown template bindings (AB#1774740)', () => {
    const typeDebug = () => fixture.debugElement.query(By.css('cm-staticdropdown.study-details-type'));
    const typeHost = (): HTMLElement => typeDebug().nativeElement;
    const typeInstance = (): StaticdropdownComponent => typeDebug().componentInstance;

    beforeEach(() => {
      component.isNewDefinition = true;
      component.isRDE = true;
      component.isRDEListing = true;
      component.typeOptions = [{ type: 'Risk' }];
      fixture.detectChanges();
    });

    it('renders the Type dropdown', () => {
      expect(typeHost()).toBeTruthy();
    });

    it('makes the dropdown searchable so the broken type-ahead is never used', () => {
      expect(typeInstance().searchable).toBeTrue();
    });

    it('opts the dropdown out of RapidSpell with nospell="true"', () => {
      expect(typeHost().getAttribute('nospell')).toBe('true');
    });

    it('stays searchable and spell-exempt once Type is locked', () => {
      fixture = TestBed.createComponent(StudyDetailsModalComponent);
      component = fixture.componentInstance;
      component.isNewDefinition = false;
      component.studyType = 'Risk';
      fixture.detectChanges();
      expect(typeInstance().searchable).toBeTrue();
      expect(typeHost().getAttribute('nospell')).toBe('true');
      expect(typeHost().classList).toContain('study-details-type-locked');
    });
  });

  describe('checkForDuplicate (via onNameBlur)', () => {
    it('is not a duplicate of its own unchanged name', () => {
      component.studyName = 'Alpha';
      component.nameControl.setValue('alpha');
      component.onNameBlur();
      expect(formDefinitionService.isRdeFormExist).not.toHaveBeenCalled();
      expect(component.isDuplicateName).toBeFalse();
    });

    it('is not a duplicate when studyName is null and candidate matches the coerced empty string', () => {
      component.studyName = null as unknown as string;
      component.nameControl.setValue('');
      component.onNameBlur();
      expect(formDefinitionService.isRdeFormExist).not.toHaveBeenCalled();
      expect(component.isDuplicateName).toBeFalse();
    });

    // The spec above never reaches `(this.studyName ?? '')` — the empty candidate short-circuits on
    // `!candidate` first. A new definition (no prior studyName) with a real name typed in is the only
    // path that actually evaluates the coercion, and it must still go out to the server check.
    it('coerces a null studyName and still checks a real candidate against the server', () => {
      component.studyName = null as unknown as string;
      component.nameControl.setValue('BRAND NEW STUDY');
      component.onNameBlur();
      expect(formDefinitionService.isRdeFormExist).toHaveBeenCalled();
    });

    it('short-circuits on an empty candidate', () => {
      component.nameControl.setValue('   ');
      component.onNameBlur();
      expect(formDefinitionService.isRdeFormExist).not.toHaveBeenCalled();
    });

    it('short-circuits when the candidate is too long', () => {
      component.nameControl.setValue('A'.repeat(component.nameMaxLength + 1));
      component.onNameBlur();
      expect(formDefinitionService.isRdeFormExist).not.toHaveBeenCalled();
    });

    it('does not re-issue a check for an already-verdicted name', () => {
      component.nameControl.setValue('BETA');
      component.onNameBlur();
      settle(false);
      formDefinitionService.isRdeFormExist.calls.reset();
      component.onNameBlur();
      expect(formDefinitionService.isRdeFormExist).not.toHaveBeenCalled();
    });

    // AB#1794480: the noun names the definition that already owns the name, not this screen.
    describe('duplicate wording follows the existing definition (AB#1794480)', () => {
      const blurAndSettle = (check: FocusCriteriaDefnCheckName): void => {
        component.nameControl.setValue('BETA');
        component.onNameBlur();
        duplicate$.next({ IsDuplicate: true, ...check });
      };

      it('says "Remote Data Entry" on a Focus screen when an RDE definition owns the name (the reported case)', () => {
        component.isFocusDefinition = true;
        blurAndSettle({ FocusOrigin: FocusDefnCriteriaOrigin.RiskManagement });
        expect(component.isDuplicateName).toBeTrue();
        expect(component.duplicateMessage).toBe('BETA is an existing Remote Data Entry name. Use another name.');
      });

      it('says "Focus" on an RDE screen when a Focus definition owns the name', () => {
        component.isFocusDefinition = false;
        blurAndSettle({ FocusOrigin: FocusDefnCriteriaOrigin.Focus });
        expect(component.duplicateMessage).toBe('BETA is an existing Focus name. Use another name.');
      });

      it('says "Medical Records QM" when a Medical Records definition owns the name', () => {
        blurAndSettle({ FocusOrigin: FocusDefnCriteriaOrigin.MedicalRecordsQM });
        expect(component.duplicateMessage).toBe('BETA is an existing Medical Records QM name. Use another name.');
      });

      it('adds "system " for a system definition', () => {
        blurAndSettle({ FocusOrigin: FocusDefnCriteriaOrigin.Focus, IsSystem: true });
        expect(component.duplicateMessage).toBe('BETA is an existing system Focus name. Use another name.');
      });
    });

    it('clears the duplicate flag when the response says not-a-duplicate', () => {
      component.nameControl.setValue('BETA');
      component.onNameBlur();
      settle(false);
      expect(component.isDuplicateName).toBeFalse();
      expect(component.duplicateMessage).toBe('');
    });

    it('leaves Save enabled and clears the cache on a failed check', () => {
      formDefinitionService.isRdeFormExist.and.returnValue(throwError(() => new Error('boom')) as never);
      component.nameControl.setValue('BETA');
      component.onNameBlur();
      expect(component.isCheckingName).toBeFalse();
      expect(component.isDuplicateName).toBeFalse();
      expect(component['lastCheckedName']).toBeNull();
    });
  });

  describe('save', () => {
    it('does nothing while disabled', () => {
      component.nameControl.setValue('');
      let emitted = false;
      component.confirmed.subscribe(() => (emitted = true));
      component.save();
      expect(emitted).toBeFalse();
      expect(modalRef.hide).not.toHaveBeenCalled();
    });

    it('emits nothing when called with an empty name, and shows Required', () => {
      component.nameControl.setValue('');
      let emitted = false;
      component.confirmed.subscribe(() => (emitted = true));
      component.save();
      expect(emitted).toBeFalse();
      expect(modalRef.hide).not.toHaveBeenCalled();
      expect(component.validationMessage).toBe(constantRDE.required);
    });

    it('closes and emits the trimmed/uppercased name and type', () => {
      component.nameControl.setValue('alpha');
      component.typeControl.setValue('Patient');
      let result: unknown = null;
      component.confirmed.subscribe((value) => (result = value));
      component.save();
      expect(result).toEqual({ name: 'ALPHA', type: 'Patient' });
      expect(modalRef.hide).toHaveBeenCalled();
    });

    it('queues the click while a check is in flight and replays it once settled', () => {
      component.nameControl.setValue('BETA');
      component.isCheckingName = true;
      let emitted = false;
      component.confirmed.subscribe(() => (emitted = true));

      component.save();
      expect(emitted).toBeFalse();
      expect(component['confirmAfterCheck']).toBeTrue();

      component['isCheckingName'] = false;
      component['replayQueuedSave']();
      expect(emitted).toBeTrue();
    });

    it('replays a queued save once a real in-flight check settles', () => {
      component.nameControl.setValue('BETA');
      component.onNameBlur();
      component.isCheckingName = true;
      component.save();
      expect(component['confirmAfterCheck']).toBeTrue();

      let emitted = false;
      component.confirmed.subscribe(() => (emitted = true));
      settle(false);

      expect(emitted).toBeTrue();
      expect(component['confirmAfterCheck']).toBeFalse();
    });

    it('does not emit twice when save is called again after settling', () => {
      component.nameControl.setValue('alpha');
      let emitCount = 0;
      component.confirmed.subscribe(() => emitCount++);
      component.save();
      expect(emitCount).toBe(1);
    });
  });

  // A refused `Apply` must move the caret to the field the message is about — without this the focus
  // stayed on the button, so a keyboard user had to walk back up the modal to find it.
  describe('focus after a refused Apply', () => {
    it('puts the caret in the name field when the name is what blocks Apply', fakeAsync(() => {
      const { querySelector, target } = stubHost();
      component.nameControl.setValue('');

      component.save();
      tick();

      expect(querySelector).toHaveBeenCalledWith('#study-details-name input');
      expect(target.focus).toHaveBeenCalled();
    }));

    it('puts the caret in the Type dropdown when only Type is unset', fakeAsync(() => {
      const { querySelector, target } = stubHost();
      component.isNewDefinition = true;
      component.isFocusDefinition = true;
      component.nameControl.setValue('ALPHA');
      component.typeControl.setValue('');

      component.save();
      tick();

      expect(component.validationMessage).toBe('');
      expect(querySelector).toHaveBeenCalledWith('.study-details-type input');
      expect(target.focus).toHaveBeenCalled();
    }));

    it('prefers the name field when both fields are in error', fakeAsync(() => {
      const { querySelector } = stubHost();
      component.isNewDefinition = true;
      component.isFocusDefinition = true;
      component.nameControl.setValue('');
      component.typeControl.setValue('');

      component.save();
      tick();

      expect(querySelector).toHaveBeenCalledOnceWith('#study-details-name input');
    }));

    it('moves no focus when Apply is accepted', fakeAsync(() => {
      const { querySelector } = stubHost();
      component.nameControl.setValue('ALPHA');

      component.save();
      tick();

      expect(querySelector).not.toHaveBeenCalled();
    }));

    it('does not throw when the field cannot be found', fakeAsync(() => {
      stubHost(null);
      component.nameControl.setValue('');

      component.save();

      expect(() => tick()).not.toThrow();
    }));

    it('does not throw when the host is unavailable', fakeAsync(() => {
      component['hostRef'] = null as never;
      component.nameControl.setValue('');

      component.save();

      expect(() => tick()).not.toThrow();
    }));

    // The two messages are not required to explain every refusal between them. A selector that
    // inferred Type from "not Name" would send the caret to a field that is perfectly valid.
    it('moves no focus when neither message explains the refusal', fakeAsync(() => {
      const { querySelector } = stubHost();
      component.nameControl.setValue('ALPHA');
      component.isDuplicateName = true;
      component.duplicateMessage = '';

      component.save();
      tick();

      expect(component.isSaveDisabled).toBeTrue();
      expect(component.validationMessage).toBe('');
      expect(component.typeValidationMessage).toBe('');
      expect(querySelector).not.toHaveBeenCalled();
    }));

    // A backdrop or Escape dismiss destroys the modal without going through `cancel()`, so the
    // pending hop has to be cancelled on destroy or it runs against a detached DOM.
    it('cancels the pending focus hop when the modal is destroyed first', fakeAsync(() => {
      const { querySelector } = stubHost();
      component.nameControl.setValue('');

      component.save();
      fixture.destroy();
      tick();

      expect(querySelector).not.toHaveBeenCalled();
    }));

    it('keeps only one pending hop when Apply is clicked twice', fakeAsync(() => {
      const { target } = stubHost();
      component.nameControl.setValue('');

      component.save();
      component.save();
      tick();

      expect(target.focus).toHaveBeenCalledTimes(1);
    }));
  });

  describe('cancel', () => {
    it('hides the modal and emits cancelled', () => {
      let emitted = false;
      component.cancelled.subscribe(() => (emitted = true));
      component.cancel();
      expect(emitted).toBeTrue();
      expect(modalRef.hide).toHaveBeenCalled();
    });

    it('does nothing once already settled by a prior save', () => {
      component.nameControl.setValue('alpha');
      component.save();
      modalRef.hide.calls.reset();
      let emitted = false;
      component.cancelled.subscribe(() => (emitted = true));

      component.cancel();

      expect(emitted).toBeFalse();
      expect(modalRef.hide).not.toHaveBeenCalled();
    });

    it('does nothing on a second cancel call', () => {
      component.cancel();
      let emitted = false;
      component.cancelled.subscribe(() => (emitted = true));
      component.cancel();
      expect(emitted).toBeFalse();
    });
  });

  describe('hide', () => {
    it('unsubscribes pending work and tolerates a missing modalRef', () => {
      const unsub = spyOn(component['subSink'], 'unsubscribe');
      component.modalRef = null as unknown as BsModalRef;
      expect(() => component.cancel()).not.toThrow();
      expect(unsub).toHaveBeenCalled();
    });
  });
});
