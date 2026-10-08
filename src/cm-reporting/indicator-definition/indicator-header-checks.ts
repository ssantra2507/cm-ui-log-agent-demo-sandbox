import {
  AbstractControl,
  UntypedFormBuilder,
  UntypedFormGroup,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { Observable, of, Subscription } from 'rxjs';
import { catchError, map, switchMap } from 'rxjs/operators';

import { Dictionary, IndicatorDefinitionService } from 'projects/cm-midas-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';

/** Legacy header messages, verbatim (D-8). */
export const HEADER_MSG = {
  nameDuplicate: 'A term already exists with this name.\n\nProceed?',
  codeDuplicate: (holder: string) => `This code is already assigned to ${holder}.`,
  codeReserved: 'Codes of form "...:nnn..." are reserved for system rules. Use another pattern for your code.',
  titleDuplicate: 'This indicator title already exists. Duplicate indicator titles are not allowed.',
};

const RESERVED_CODE = /^[A-Z0-9]*[:]\d{3}(.*)?$/;

/** `customPattern` is the error key `Utilities.validationError` renders verbatim. */
export const patternValidator =
  (pattern: RegExp, message: string): ValidatorFn =>
  (control: AbstractControl): ValidationErrors | null => {
    const value = `${control.value ?? ''}`;
    return value === '' || pattern.test(value) ? null : { customPattern: message };
  };

/** What the landing's Manual Entry draft stores to resume the checks where they left off. */
export interface IndicatorHeaderState {
  pendingAutoCode?: string;
  lastName?: string;
  lastCode?: string;
  lastTitle?: string;
  codeServerError?: string;
  titleServerError?: string;
}

export interface IndicatorHeaderDeps {
  /** The `Header` group (Name / Code / Title) built by {@link IndicatorHeaderChecks.buildHeader}. */
  header: () => UntypedFormGroup;
  /** The record's OID; 0 for a new one. Sent with the duplicate checks so a record never clashes with itself. */
  oid: () => number;
  indicatorService: IndicatorDefinitionService;
  dictionaryService: DictionaryService;
  askYesNo: (message: string) => Observable<boolean>;
  /** Called after a programmatic header change (the auto-assigned code) so the host can repaint. */
  changed?: () => void;
}

/**
 * Indicator Definition (STDF) — the Manual Entry modal's header leave-checks (BL-2) and code lifecycle
 * (BL-1). The same rules as the Count / Sum / Rate / Days At Risk editor's own checks
 * (`IndicatorDefinitionEditorComponent`), kept separate so Manual Entry does not change that editor.
 *
 * - **Name**: soft duplicate — Yes/No, No reverts (legacy `dicDesc_Validating`).
 * - **Code**: reserved pattern + duplicate are hard blocks; replacing the auto code cancels it.
 * - **Title**: duplicate is a hard block; blank is allowed.
 *
 * The `last*` values are what a check last accepted (legacy `msDescText` & co.) — a revert target and a
 * re-check guard. The allocated code must be released on every abandon exit ({@link releaseAutoCode}) and
 * committed once saved ({@link commitAutoCode}); the host calls {@link dispose} on teardown.
 */
export class IndicatorHeaderChecks implements IndicatorHeaderState {
  pendingAutoCode = '';
  lastName = '';
  lastCode = '';
  lastTitle = '';
  codeServerError = '';
  titleServerError = '';

  private readonly subscriptions = new Subscription();

  constructor(private readonly deps: IndicatorHeaderDeps) {}

  /** The `Header` group. Its server-error validators read this instance. */
  buildHeader(fb: UntypedFormBuilder, cv: CMValidators): UntypedFormGroup {
    return fb.group({
      Name: ['', [Validators.required, Validators.maxLength(65), cv.noInvalidCacheCharacters()]],
      Code: [
        '',
        [
          Validators.required,
          Validators.maxLength(15),
          cv.noInvalidCacheCharacters(),
          patternValidator(/^(?![A-Z0-9]*[:]\d{3}).*$/, HEADER_MSG.codeReserved),
          () => (this.codeServerError ? { customPattern: this.codeServerError } : null),
        ],
      ],
      Title: [
        '',
        [
          Validators.maxLength(60),
          cv.noInvalidCacheCharacters(),
          () => (this.titleServerError ? { customPattern: this.titleServerError } : null),
        ],
      ],
    });
  }

  private control(name: 'Name' | 'Code' | 'Title'): AbstractControl {
    return this.deps.header()?.get(name);
  }

  /** Restrictions (BL-3) are available once Name has been accepted. */
  get nameAccepted(): boolean {
    const control = this.control('Name');
    const name = `${control?.value ?? ''}`.trim();
    return !!name && !!control?.valid && name === this.lastName;
  }

  // ---------------------------------------------------------------------------
  // Code auto-assign (BL-1)
  // ---------------------------------------------------------------------------

  allocateAutoCode(): void {
    if (this.deps.oid() > 0) {
      return;
    }
    this.subscriptions.add(
      this.deps.dictionaryService
        .getAutoAssignCode(Dictionary.SmarTrackRules136)
        .pipe(catchError(() => of('')))
        .subscribe((code) => {
          const value = `${code ?? ''}`.trim();
          if (!value) {
            return;
          }
          this.pendingAutoCode = value;
          this.control('Code')?.setValue(value);
          this.control('Code')?.markAsPristine();
          this.lastCode = '';
          this.deps.changed?.();
        })
    );
  }

  /**
   * Idempotent, fire-and-forget: deliberately outside {@link subscriptions}, because this runs while the
   * host is being torn down and {@link dispose} would cancel the request, leaking the code.
   */
  releaseAutoCode(): void {
    const code = this.pendingAutoCode;
    this.pendingAutoCode = '';
    if (code) {
      this.deps.dictionaryService
        .cancelAutoAssignCode(Dictionary.SmarTrackRules136, code)
        .subscribe({ error: () => undefined }); // best effort: the code is reclaimed server-side
    }
  }

  /** The code now belongs to the saved term; it must never be cancelled afterwards. */
  commitAutoCode(): void {
    this.pendingAutoCode = '';
  }

  dispose(): void {
    this.subscriptions.unsubscribe();
  }

  // ---------------------------------------------------------------------------
  // Leave-checks (BL-2)
  // ---------------------------------------------------------------------------

  /** Name → Code → Title, stopping at the first failure; then the whole header's validity. */
  checkAll(): Observable<boolean> {
    return this.checkName().pipe(
      switchMap((nameOk) => (nameOk ? this.checkCode() : of(false))),
      switchMap((codeOk) => (codeOk ? this.checkTitle() : of(false))),
      map(() => {
        this.deps.header().updateValueAndValidity();
        return this.deps.header().valid;
      })
    );
  }

  checkName(): Observable<boolean> {
    const control = this.control('Name');
    const name = `${control?.value ?? ''}`.trim();
    if (name !== `${control?.value ?? ''}`) {
      control.setValue(name);
    }
    if (!name || control.invalid) {
      return of(false);
    }
    if (name === this.lastName) {
      return of(true);
    }
    return this.deps.indicatorService.indicatorDefnNameCheck(name, this.deps.oid()).pipe(
      catchError(() => of('')),
      switchMap((duplicate) => (`${duplicate ?? ''}` ? this.deps.askYesNo(HEADER_MSG.nameDuplicate) : of(true))),
      map((accepted) => {
        if (accepted) {
          this.lastName = name;
          if (!`${this.control('Code')?.value ?? ''}`.trim() && !this.pendingAutoCode) {
            this.allocateAutoCode();
          }
        } else {
          control.setValue(this.lastName);
        }
        return accepted && !!this.lastName;
      })
    );
  }

  checkCode(): Observable<boolean> {
    const control = this.control('Code');
    const code = `${control?.value ?? ''}`.trim();
    if (code !== `${control?.value ?? ''}`) {
      control.setValue(code);
    }
    if (this.pendingAutoCode && code !== this.pendingAutoCode) {
      this.releaseAutoCode();
    }
    if (code === this.lastCode) {
      return of(control.valid);
    }
    this.codeServerError = '';
    control.updateValueAndValidity();
    if (!code || control.invalid || RESERVED_CODE.test(code)) {
      this.lastCode = code;
      return of(false);
    }
    return this.deps.indicatorService.indicatorDefnCodeCheck(code, this.deps.oid()).pipe(
      catchError(() => of('')),
      map((holder) => {
        this.codeServerError = `${holder ?? ''}` ? HEADER_MSG.codeDuplicate(`${holder}`) : '';
        this.lastCode = code;
        control.updateValueAndValidity();
        control.markAsTouched();
        return control.valid;
      })
    );
  }

  checkTitle(): Observable<boolean> {
    const control = this.control('Title');
    const title = `${control?.value ?? ''}`.trim();
    if (title !== `${control?.value ?? ''}`) {
      control.setValue(title);
    }
    if (title === this.lastTitle) {
      return of(control.valid);
    }
    this.titleServerError = '';
    control.updateValueAndValidity();
    if (!title || control.invalid) {
      this.lastTitle = title;
      return of(control.valid);
    }
    return this.deps.indicatorService.indicatorDefnTitleCheck(title, this.deps.oid()).pipe(
      catchError(() => of(false)),
      map((duplicate) => {
        this.titleServerError = duplicate === true ? HEADER_MSG.titleDuplicate : '';
        this.lastTitle = title;
        control.updateValueAndValidity();
        control.markAsTouched();
        return control.valid;
      })
    );
  }

  /** Copy From clears Title: drop what the title check last accepted with it. */
  resetTitle(): void {
    this.control('Title')?.setValue('');
    this.lastTitle = '';
    this.titleServerError = '';
    this.control('Title')?.updateValueAndValidity();
  }

  // ---------------------------------------------------------------------------
  // Persistence
  // ---------------------------------------------------------------------------

  snapshot(): IndicatorHeaderState {
    return {
      pendingAutoCode: this.pendingAutoCode,
      lastName: this.lastName,
      lastCode: this.lastCode,
      lastTitle: this.lastTitle,
      codeServerError: this.codeServerError,
      titleServerError: this.titleServerError,
    };
  }

  restore(state: IndicatorHeaderState | null | undefined): void {
    this.pendingAutoCode = typeof state?.pendingAutoCode === 'string' ? state.pendingAutoCode : '';
    this.lastName = state?.lastName ?? '';
    this.lastCode = state?.lastCode ?? '';
    this.lastTitle = state?.lastTitle ?? '';
    this.codeServerError = state?.codeServerError ?? '';
    this.titleServerError = state?.titleServerError ?? '';
  }
}
