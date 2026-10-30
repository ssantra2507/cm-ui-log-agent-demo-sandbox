import {
  ChangeDetectionStrategy,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  ElementRef,
  EventEmitter,
  OnInit,
  Output,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, Validators } from '@angular/forms';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { constantFocusDefinition, constantRDE } from 'src/cm-core/classes/constant';
import { isIOSDevice } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { SubSink } from 'subsink';
import { DuplicateFocusStudyModalTestIds } from './duplicate-focus-study-modal.testids';

/** What the host receives on confirm. `name` is already uppercased and validated. */
export interface DuplicateFocusStudyResult {
  name: string;
  authentication: boolean;
  displayDeactivatedItems: boolean;
  preview: boolean;
}

/** The one place the 35-character definition-name cap is stated for this modal. */
export const FOCUS_NAME_MAX_LENGTH = 35;

/**
 * Duplicate Focus Study — spec-02 §3a.
 *
 * The single row action that is **not** an immediate write: it collects a name and the three
 * option flags, and the host commits on `confirmed`. Cancel issues nothing at all.
 *
 * Three rules that look like bugs but are not:
 * 1. The `COPY OF <NAME>` prefill is uppercased up front (definition names are stored uppercase by
 *    the editor's `ValidateFormName`) and is shown **whole**, even past 35 characters. There is
 *    deliberately **no** `[maxlength]` on this field — a silently clipped prefill reads like a
 *    saved name and hides the constraint, so instead `Duplicate` is disabled and the field
 *    carries a validation message until the user shortens it.
 * 2. `Type` is static text. Legacy lets a copy change type; this modal deliberately does not,
 *    and the source's type is what the host passes to `UserFormDefnCopy`.
 * 3. The info line is static. Legacy warned when the source carried computed/elapsed fields
 *    (`HasComputedOrElapsedFields`); that notice is deliberately dropped, and the flag is read
 *    nowhere in this feature.
 */
@Component({
  selector: 'cm-app-duplicate-focus-study-modal',
  standalone: true,
  imports: [CommonModule, CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './duplicate-focus-study-modal.component.html',
  styleUrl: './duplicate-focus-study-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.Default,
})
export class DuplicateFocusStudyModalComponent implements OnInit {
  readonly testIds: Readonly<Record<string, string>> = DuplicateFocusStudyModalTestIds;


  /** Source display name — the trailing `@` already stripped by the host. */
  public sourceName = '';
  /** `COPY OF <DISPLAY NAME>`, in full. Never pre-clipped. */
  public proposedName = '';
  /** The source's type, rendered as static text. RDE passes the listing's type label (`Risk` / �). */
  public sourceType = '';
  /** RDE listing: RDE title and RDE duplicate-name wording (as `study-details-modal`'s RDE mode). */
  public isRDE = false;
  /**
   * Medical Records Definition (engg-task 11.12) passes its own title, hides the `Type` + info lines and the
   * option checkboxes, and names its own duplicate wording. All absent for FD/RDE, which behave as before.
   */
  public titleOverride = '';
  public showType = true;
  public showOptions = true;
  /** Overrides the FD/RDE duplicate-name suffix after `<NAME> `. */
  public duplicateNameMessage = '';
  public authentication = false;
  public displayDeactivatedItems = false;
  public preview = false;

  @Output() public confirmed = new EventEmitter<DuplicateFocusStudyResult>();

  public readonly nameControl = new FormControl('', [Validators.required]);
  public readonly maxLength = FOCUS_NAME_MAX_LENGTH;
  public isDuplicateName = false;
  public isCheckingName = false;
  public duplicateMessage = '';
  public isIOSDevice = isIOSDevice;

  public get title(): string {
    if (this.titleOverride) {
      return this.titleOverride;
    }
    return this.isRDE ? 'Duplicate RDE' : 'Duplicate Focus Study';
  }

  private readonly subSink = new SubSink();
  /**
   * The name the last duplicate-check was issued for. Blur re-checking an *unchanged* name would
   * flip `isCheckingName` on the same tick the `Duplicate` mousedown blurs the field, disabling the
   * button before its click lands — the "duplicate needs two clicks" symptom. Cleared on error and
   * on every keystroke so a genuinely new value is always re-checked.
   */
  private lastCheckedName: string | null = null;
  /** A `Duplicate` click that arrived while a check was in flight, replayed when it settles. */
  private confirmAfterCheck = false;
  /**
   * Set by the first `Duplicate` click. `Required` is an on-demand message, not a greeting: an
   * untouched modal shows no error, and the button stays enabled so the click asks for the verdict.
   */
  private confirmAttempted = false;
  /** The pending focus hop, cancelled on destroy so it can never run against a detached modal. */
  private focusTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    public modalRef: BsModalRef,
    private formDefinitionService: FormDefinitionService,
    private customValidators: CMValidators,
    private hostRef: ElementRef<HTMLElement>,
    destroyRef: DestroyRef
  ) {
    // A backdrop or Escape dismiss tears the modal down without going through `close()`, so the
    // timer is cleared here rather than there — this is the one path every exit takes.
    destroyRef.onDestroy(() => this.clearFocusTimer());
  }

  public ngOnInit(): void {
    // Same delimiter rule as the editor's `Focus Study detail` modal — `^ ~ \` are hard-rejected on a
    // definition name by legacy (`DictLU/DLUcontrol.vb:864-885`), and the copy's name is typed here.
    this.nameControl.addValidators(this.customValidators.noInvalidCacheCharacters());
    // `addValidators` does not re-run validation on its own; explicit so the order here is not load-bearing.
    this.nameControl.updateValueAndValidity();
    // The full proposed name, over-length or not (spec-02 §3a — never clip the prefill).
    this.nameControl.setValue((this.proposedName ?? '').toUpperCase());
    this.checkForDuplicate();
  }

  /**
   * The canonical name: trimmed **and uppercased**. Blur normalises the control itself, but every
   * consumer (the `isRdeFormExist` check and the emitted result) reads it through here so a value
   * that has not been blurred yet can never reach the API in mixed case.
   */
  public get name(): string {
    return (this.nameControl.value ?? '').trim().toUpperCase();
  }

  public get isTooLong(): boolean {
    return this.name.length > this.maxLength;
  }

  public get isEmpty(): boolean {
    return this.name.length === 0;
  }

  /** The offending delimiters, already formatted by the validator as `^`, `^ or ~`, `^, ~, or \`. */
  public get invalidCacheCharacters(): string {
    return (this.nameControl.errors?.invalidCacheCharacters as string) ?? '';
  }

  /** The single message shown under the field — invalid characters, then length, then duplicate. */
  public get validationMessage(): string {
    if (this.isEmpty) {
      // Withheld until Duplicate is clicked; wording is the app-wide `Required`.
      return this.confirmAttempted ? constantRDE.required : '';
    }
    // Typing is not blocked: the module surfaces the characters instead (`fields-tab-v2` does the same).
    if (this.invalidCacheCharacters) {
      return CMValidators.noInvalidCacheCharactersErrMsg(this.invalidCacheCharacters);
    }
    if (this.isTooLong) {
      return `Name must be ${this.maxLength} characters or fewer.`;
    }
    return this.isDuplicateName ? this.duplicateMessage : '';
  }

  /**
   * The commit gate, **not** the button's `[disabled]` — `Duplicate` is always clickable so that
   * clicking it is how an empty name gets told it is required. `confirm()` reads this and refuses.
   *
   * Deliberately does **not** include `isCheckingName`: the blur that a `Duplicate` mousedown
   * causes can start a check, and refusing in that same tick eats the click. A click landing
   * mid-check is queued by `confirm()` instead.
   */
  public get isConfirmDisabled(): boolean {
    return this.isEmpty || !!this.invalidCacheCharacters || this.isTooLong || this.isDuplicateName;
  }

  /**
   * Uppercases on blur, matching the editor's `ValidateFormName`
   * (`form-definition.component.ts` → `setValue(value?.toUpperCase())`), so one record's name
   * never changes case depending on which screen last touched it.
   */
  public onNameBlur(): void {
    const upper = (this.nameControl.value ?? '').toUpperCase();
    this.nameControl.setValue(upper);
    this.checkForDuplicate();
  }

  public onNameInput(): void {
    // A fresh keystroke invalidates the previous verdict; re-checked on blur.
    this.isDuplicateName = false;
    this.duplicateMessage = '';
    this.lastCheckedName = null;
  }

  public confirm(): void {
    this.confirmAttempted = true;
    if (this.isConfirmDisabled) {
      this.focusNameField();
      return;
    }
    if (this.isCheckingName) {
      // Wait for the in-flight duplicate check rather than losing the click.
      this.confirmAfterCheck = true;
      return;
    }
    this.confirmed.emit({
      name: this.name,
      authentication: !!this.authentication,
      displayDeactivatedItems: !!this.displayDeactivatedItems,
      preview: !!this.preview,
    });
    this.close();
  }

  /**
   * Puts the caret back in `Name` after a refused `Duplicate`.
   *
   * Name is the only field that can block the commit, so there is no "first invalid" to work out.
   * Without this the focus stayed on the `Duplicate` button — the click surfaces the message but
   * moves nothing, leaving a keyboard user to walk back up the modal to the field it is about.
   *
   * The `setTimeout` waits for the change-detection pass this click schedules, so the message and
   * its invalid styling have rendered before the field is looked for.
   */
  private focusNameField(): void {
    this.clearFocusTimer();
    this.focusTimer = setTimeout(() => {
      this.focusTimer = null;
      this.hostRef?.nativeElement?.querySelector<HTMLElement>('#duplicate-focus-name input')?.focus();
    });
  }

  private clearFocusTimer(): void {
    if (this.focusTimer !== null) {
      clearTimeout(this.focusTimer);
      this.focusTimer = null;
    }
  }

  public close(): void {
    this.subSink.unsubscribe();
    this.modalRef?.hide();
  }

  public onOptionChange(option: 'authentication' | 'displayDeactivatedItems' | 'preview', event: Event): void {
    const detail = (event as CustomEvent<boolean>)?.detail;
    this[option] = !!detail;
  }

  /** Reuses the editor's own check + message — no new endpoint, no second wording. */
  private checkForDuplicate(): void {
    const candidate = this.name;
    // A name carrying a delimiter can never be saved — nothing to ask the server.
    if (!candidate || this.isTooLong || !!this.invalidCacheCharacters) {
      this.isDuplicateName = false;
      this.lastCheckedName = null;
      return;
    }
    if (candidate === this.lastCheckedName) {
      // Already verdicted; re-issuing would disable Duplicate mid-click for no new information.
      return;
    }
    this.lastCheckedName = candidate;
    this.isCheckingName = true;
    this.subSink.sink = this.formDefinitionService.isRdeFormExist(candidate).subscribe({
      next: (response) => {
        this.isCheckingName = false;
        this.isDuplicateName = !!response?.IsDuplicate;
        this.duplicateMessage = this.isDuplicateName
          ? `${candidate} ${
              this.duplicateNameMessage ||
              (this.isRDE ? constantRDE.DuplicateMessage.trim() : constantFocusDefinition.duplicateFocusDefinitionEntryMsg)
            }`
          : '';
        this.replayQueuedConfirm();
      },
      error: () => {
        // A failed check must not silently green-light a duplicate name; leave the button
        // enabled and let the server's own save-time check refuse it.
        this.isCheckingName = false;
        this.isDuplicateName = false;
        this.lastCheckedName = null;
        this.replayQueuedConfirm();
      },
    });
  }

  /** Completes a click that arrived mid-check, now that the verdict is in. */
  private replayQueuedConfirm(): void {
    if (!this.confirmAfterCheck) {
      return;
    }
    this.confirmAfterCheck = false;
    this.confirm();
  }
}
