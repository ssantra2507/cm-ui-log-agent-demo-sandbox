import {
  AbstractControl,
  UntypedFormBuilder,
  UntypedFormGroup,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { Observable, of, ReplaySubject, Subscription } from 'rxjs';
import { catchError, defaultIfEmpty, finalize, map, switchMap } from 'rxjs/operators';

import { Dictionary } from 'projects/cm-midas-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';

/** Legacy reserved system-rule code shape (`txtCode_Validating`): `...:nnn...`. */
export const RESERVED_CODE = /^[A-Z0-9]*[:]\d{3}(.*)?$/;

/** `customPattern` is the error key `Utilities.validationError` renders verbatim. */
export const patternValidator =
  (pattern: RegExp, message: string): ValidatorFn =>
  (control: AbstractControl): ValidationErrors | null => {
    const value = `${control.value ?? ''}`;
    return value === '' || pattern.test(value) ? null : { customPattern: message };
  };

/** The header messages a SmarTrack definition screen shows. Each rule kind supplies its own wording. */
export interface SmarTrackHeaderMessages {
  /** Soft duplicate Yes/No prompt (legacy `dicDesc_Validating`). */
  nameDuplicate: string;
  /** Inline text for a duplicate Name when the screen blocks it (D-6). */
  nameDuplicateBlock: string;
  codeDuplicate: (holder: string) => string;
  codeReserved: string;
  titleDuplicate: string;
}

/** SmarTrack header messages, verbatim legacy (D-8). Another rule kind spreads them and overrides `titleDuplicate`. */
export const SMARTRACK_HEADER_MSG: SmarTrackHeaderMessages = {
  nameDuplicate: 'A term already exists with this name.\n\nProceed?',
  nameDuplicateBlock: 'A term already exists with this name.',
  codeDuplicate: (holder: string) => `This code is already assigned to ${holder}.`,
  codeReserved: 'Codes of form "...:nnn..." are reserved for system rules. Use another pattern for your code.',
  titleDuplicate: 'This indicator title already exists. Duplicate indicator titles are not allowed.',
};

/** Length limits and the conditional Title requirement of a screen's header. */
export interface SmarTrackHeaderOptions {
  nameMax?: number;
  codeMax?: number;
  titleMax?: number;
  /** Title is mandatory only while this returns true (Worklist rules). Default: never. */
  titleRequired?: () => boolean;
}

/** What a header-check host stores to resume the checks where they left off (pill restore, draft). */
export interface SmarTrackHeaderState {
  pendingAutoCode?: string;
  lastName?: string;
  lastCode?: string;
  lastTitle?: string;
  codeServerError?: string;
  titleServerError?: string;
  nameServerError?: string;
}

export interface SmarTrackHeaderDeps {
  /** The `Header` group (Name / Code / Title) built by {@link SmarTrackDefinitionHeaderChecks.buildHeader}. */
  header: () => UntypedFormGroup;
  /** The record's OID; 0 for a new one. Sent with the duplicate checks so a record never clashes with itself. */
  oid: () => number;
  /** Name duplicate check: '' when free, otherwise the duplicate's text. */
  checkName: (name: string, oid: number) => Observable<string>;
  /** Code duplicate check: '' when free, otherwise the holder's text. */
  checkCode: (code: string, oid: number) => Observable<string>;
  /** Title duplicate check: true when another record already uses the title. */
  checkTitle: (title: string, oid: number) => Observable<boolean>;
  dictionaryService: DictionaryService;
  askYesNo: (message: string) => Observable<boolean>;
  messages: SmarTrackHeaderMessages;
  /** D-6: a duplicate Name is a hard block (inline error, no prompt) instead of the legacy soft Yes/No. Default false. */
  nameDuplicateBlocks?: boolean;
  /** Called after a programmatic header change (the auto-assigned code) so the host can repaint. */
  changed?: () => void;
}

/**
 * SmarTrack definition header leave-checks (BL-2) and code lifecycle (BL-1), shared by Indicator Definition
 * (STDF, Manual Entry modal) and Worklist / Rule Definition (STDW). The server calls are injected so each
 * screen keeps its own function-code-gated controller (CF-002).
 *
 * - **Name**: soft duplicate — Yes/No, No clears the name (legacy `dicDesc_Validating`); or a hard block when
 *   `nameDuplicateBlocks` is set.
 * - **Code**: reserved pattern + duplicate are hard blocks; replacing the auto code cancels it.
 * - **Title**: duplicate is a hard block; blank is allowed unless `titleRequired`.
 *
 * The `last*` values are what a check last accepted (legacy `msDescText` & co.) — a re-check guard. The allocated code must be released on every abandon exit ({@link releaseAutoCode}) and
 * committed once saved ({@link commitAutoCode}); the host calls {@link dispose} on teardown.
 */
export class SmarTrackDefinitionHeaderChecks implements SmarTrackHeaderState {
  pendingAutoCode = '';
  lastName = '';
  lastCode = '';
  lastTitle = '';
  codeServerError = '';
  titleServerError = '';
  nameServerError = '';

  private readonly subscriptions = new Subscription();
  /** Emits once the in-flight {@link allocateAutoCode} request settles; `null` when none is pending. */
  private allocation: ReplaySubject<void> | null = null;

  constructor(private readonly deps: SmarTrackHeaderDeps) {}

  /** The `Header` group. Its server-error validators read this instance. */
  buildHeader(fb: UntypedFormBuilder, cv: CMValidators, options: SmarTrackHeaderOptions = {}): UntypedFormGroup {
    const titleRequired = options.titleRequired ?? ((): boolean => false);
    return fb.group({
      Name: [
        '',
        [
          Validators.required,
          Validators.maxLength(options.nameMax ?? 65),
          cv.noInvalidCacheCharacters(),
          () => (this.nameServerError ? { customPattern: this.nameServerError } : null),
        ],
      ],
      Code: [
        '',
        [
          Validators.required,
          Validators.maxLength(options.codeMax ?? 15),
          cv.noInvalidCacheCharacters(),
          patternValidator(/^(?![A-Z0-9]*[:]\d{3}).*$/, this.deps.messages.codeReserved),
          () => (this.codeServerError ? { customPattern: this.codeServerError } : null),
        ],
      ],
      Title: [
        '',
        [
          (control: AbstractControl) => (titleRequired() ? Validators.required(control) : null),
          Validators.maxLength(options.titleMax ?? 60),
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
    if (this.deps.oid() > 0 || this.allocation) {
      return;
    }
    const allocation = new ReplaySubject<void>(1);
    this.allocation = allocation;
    this.subscriptions.add(
      this.deps.dictionaryService
        .getAutoAssignCode(Dictionary.SmarTrackRules136)
        .pipe(
          catchError(() => of('')),
          defaultIfEmpty(''),
          finalize(() => {
            // Settled (or disposed): a waiting checkCode resumes.
            if (this.allocation === allocation) {
              this.allocation = null;
            }
            allocation.next();
            allocation.complete();
          })
        )
        .subscribe((code) => {
          const value = `${code ?? ''}`.trim();
          if (!value) {
            return;
          }
          if (`${this.control('Code')?.value ?? ''}`.trim()) {
            // The user typed a code while the request was in flight: theirs wins, the reserved one goes back.
            this.deps.dictionaryService
              .cancelAutoAssignCode(Dictionary.SmarTrackRules136, value)
              .subscribe({ error: () => undefined });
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
      map((checksOk) => {
        this.deps.header().updateValueAndValidity();
        // A declined check (No on the duplicate-name prompt) stops here even if the header is valid.
        return checksOk && this.deps.header().valid;
      })
    );
  }

  checkName(prompt = true): Observable<boolean> {
    const control = this.control('Name');
    const name = `${control?.value ?? ''}`.trim();
    if (name !== `${control?.value ?? ''}`) {
      control.setValue(name);
    }
    if (this.nameServerError) {
      // A changed name drops the previous block before it is re-checked.
      this.nameServerError = '';
      control.updateValueAndValidity();
    }
    if (!name || control.invalid) {
      return of(false);
    }
    if (name === this.lastName) {
      return of(true);
    }
    return this.deps.checkName(name, this.deps.oid()).pipe(
      catchError(() => of('')),
      switchMap((duplicate) => {
        if (!`${duplicate ?? ''}`) {
          return of(true);
        }
        if (this.deps.nameDuplicateBlocks || !prompt) {
          this.nameServerError = this.deps.messages.nameDuplicateBlock;
          control.updateValueAndValidity();
          control.markAsTouched();
          return of(null);
        }
        return this.deps.askYesNo(this.deps.messages.nameDuplicate);
      }),
      map((accepted: boolean | null) => {
        if (accepted === null) {
          return false;
        }
        if (accepted) {
          this.lastName = name;
          if (!`${this.control('Code')?.value ?? ''}`.trim() && !this.pendingAutoCode) {
            this.allocateAutoCode();
          }
        } else {
          // No clears the name so the duplicate can't be saved.
          this.lastName = '';
          control.setValue('');
        }
        return accepted && !!this.lastName;
      })
    );
  }

  checkCode(): Observable<boolean> {
    if (this.allocation) {
      // The name was just accepted and its code is still being reserved: check the code once it lands, not the
      // empty field (which would block the first Confirm / Save with "Required").
      return this.allocation.pipe(switchMap(() => this.checkCode()));
    }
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
    return this.deps.checkCode(code, this.deps.oid()).pipe(
      catchError(() => of('')),
      map((holder) => {
        this.codeServerError = `${holder ?? ''}` ? this.deps.messages.codeDuplicate(`${holder}`) : '';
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
    return this.deps.checkTitle(title, this.deps.oid()).pipe(
      catchError(() => of(false)),
      map((duplicate) => {
        this.titleServerError = duplicate === true ? this.deps.messages.titleDuplicate : '';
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

  snapshot(): SmarTrackHeaderState {
    return {
      pendingAutoCode: this.pendingAutoCode,
      lastName: this.lastName,
      lastCode: this.lastCode,
      lastTitle: this.lastTitle,
      codeServerError: this.codeServerError,
      titleServerError: this.titleServerError,
      // Only a blocking screen (D-6) ever sets it; omitted otherwise so a soft-prompt host stores what it always did.
      ...(this.nameServerError ? { nameServerError: this.nameServerError } : {}),
    };
  }

  restore(state: SmarTrackHeaderState | null | undefined): void {
    this.pendingAutoCode = typeof state?.pendingAutoCode === 'string' ? state.pendingAutoCode : '';
    this.lastName = state?.lastName ?? '';
    this.lastCode = state?.lastCode ?? '';
    this.lastTitle = state?.lastTitle ?? '';
    this.codeServerError = state?.codeServerError ?? '';
    this.titleServerError = state?.titleServerError ?? '';
    this.nameServerError = state?.nameServerError ?? '';
  }
}
