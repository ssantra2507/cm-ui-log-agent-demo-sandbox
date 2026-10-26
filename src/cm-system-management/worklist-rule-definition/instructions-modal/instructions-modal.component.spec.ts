import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { of } from 'rxjs';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { CoreService } from 'src/cm-services/core/core.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { AuthenticationService, DictionaryService } from 'src/cm-services/public-api';
import { INSTRUCTIONS_MAX_LENGTH } from '../models/worklist-rule-definition.constants';
import { InstructionsModalComponent } from './instructions-modal.component';

describe('InstructionsModalComponent', () => {
  let fixture: ComponentFixture<InstructionsModalComponent>;
  let component: InstructionsModalComponent;
  let modalRef: jasmine.SpyObj<BsModalRef>;

  beforeEach(() => {
    modalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
    TestBed.configureTestingModule({
      imports: [InstructionsModalComponent],
      providers: [
        CMValidators,
        { provide: BsModalRef, useValue: modalRef },
        {
          provide: AuthenticationService,
          useValue: {
            getUser: jasmine.createSpy('getUser').and.returnValue({ OID: 100 }),
            hasFunctionOrWorklistFunctionSecurity: jasmine.createSpy().and.returnValue(true),
            isUserLoggedIn: jasmine.createSpy().and.returnValue(true),
            loggedIn: true,
          },
        },
        {
          provide: CommonPropertiesService,
          useValue: {
            commentTextArea: of(undefined),
            getInvalidCacheChars: jasmine.createSpy().and.returnValue(''),
            getShowFavorites: jasmine.createSpy().and.returnValue(false),
            getShowReminderNotes: jasmine.createSpy().and.returnValue(false),
          },
        },
        {
          provide: RulesService,
          useValue: { warnings: [], clearWarnings: jasmine.createSpy(), setOnLoad: jasmine.createSpy() },
        },
        {
          provide: DictionaryService,
          useValue: { updateFavoriteList: jasmine.createSpy().and.callFake((items: unknown) => items) },
        },
        {
          provide: CoreService,
          useValue: {
            userHasSecurityForPatient: jasmine.createSpy(),
            userHasSecurityForEncounter: jasmine.createSpy(),
          },
        },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({}) }, params: of({}) } },
      ],
    });
    fixture = TestBed.createComponent(InstructionsModalComponent);
    component = fixture.componentInstance;
  });

  it('exposes the legacy max length (SmarTrackInstructions.vb L108)', () => {
    expect(component.maxLength).toBe(INSTRUCTIONS_MAX_LENGTH);
    expect(component.maxLength).toBe(32500);
  });

  // ─── ngOnInit ───────────────────────────────────────────────────────────

  describe('ngOnInit', () => {
    it('builds the caption from the default " - Worklist" suffix and seeds the control from instructions', () => {
      component.instructions = 'Call the patient before closing.';
      component.ngOnInit();
      expect(component.caption).toBe('Rule Definition Instructions - Worklist');
      expect(component.form.controls.Instructions.value).toBe('Call the patient before closing.');
      expect(component.form.disabled).toBeFalse();
    });

    it('uses a custom caption suffix when one is set through initialState', () => {
      component.captionSuffix = ' - Focus';
      component.ngOnInit();
      expect(component.caption).toBe('Rule Definition Instructions - Focus');
    });

    it('falls back to no suffix when captionSuffix is nullish', () => {
      component.captionSuffix = undefined as unknown as string;
      component.ngOnInit();
      expect(component.caption).toBe('Rule Definition Instructions');
    });

    it('defaults the control to "" when instructions is nullish', () => {
      component.instructions = undefined as unknown as string;
      component.ngOnInit();
      expect(component.form.controls.Instructions.value).toBe('');
    });

    it('disables the form when readOnly is true (lock contention)', () => {
      component.readOnly = true;
      component.ngOnInit();
      expect(component.form.disabled).toBeTrue();
    });
  });

  // ─── onOk ───────────────────────────────────────────────────────────────

  describe('onOk', () => {
    it('saves the typed value and hides', () => {
      component.ngOnInit();
      component.form.controls.Instructions.setValue('Updated text.');
      component.onOk();
      expect(component.saved).toBeTrue();
      expect(component.value).toBe('Updated text.');
      expect(modalRef.hide).toHaveBeenCalled();
    });

    it('defaults value to "" when the control is nullish', () => {
      component.ngOnInit();
      component.form.controls.Instructions.setValue(null as unknown as string);
      component.onOk();
      expect(component.value).toBe('');
    });

    it('behaves as Close (no save) when read-only', () => {
      component.readOnly = true;
      component.ngOnInit();
      component.onOk();
      expect(component.saved).toBeFalse();
      expect(modalRef.hide).toHaveBeenCalled();
    });
  });

  // ─── onClose ────────────────────────────────────────────────────────────

  it('onClose() leaves saved false and hides', () => {
    component.saved = true;
    component.onClose();
    expect(component.saved).toBeFalse();
    expect(modalRef.hide).toHaveBeenCalled();
  });
});
