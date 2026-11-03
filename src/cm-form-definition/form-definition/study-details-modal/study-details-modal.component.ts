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
import { StudyDetailsModalTestIds } from './study-details-modal.testids';

/** What the host receives on Save. `name` is uppercased, trimmed and carries **no** `@` suffix. */
export interface StudyDetailsResult {
  name: string;
  type: string;
}

/**
 * "Study details" — the definition's name and type, as a modal.
 *
 * Replaces the editor's old inline `Edit` / `Apply` header panel (`id="editBInfo"`): the header is
 * now read-only chips plus a tools bar, and `Focus study details` opens this.
 *
 * Three rules that look like details but are not:
 * 1. **The name shown here never contains the trailing `@`.** Deactivation is encoded as a `@`
 *    suffix on the stored name, not a boolean, so the host strips it before handing the value over
 *    and re-applies it on Save. Leaving it in would show — and let the user edit — the status flag
 *    as if it were part of the name.
 * 2. **Type is editable only while the definition is new.** Once saved, legacy will not let the
 *    type change, which is what the helper line states; for RDE and User Field definitions the type
 *    is fixed by the function code and is never a dropdown.
 * 3. The duplicate-name check is the editor's own (`isRdeFormExist`) with the editor's own message —
 *    no second endpoint and no second wording. A *failed* check leaves Save enabled and lets the
 *    server refuse at save time rather than silently green-lighting a duplicate.
 */
@Component({
  selector: 'cm-app-study-details-modal',
  standalone: true,
  imports: [CommonModule, CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './study-details-modal.component.html',
  styleUrl: './study-details-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.Default,
})
export class StudyDetailsModalComponent implements OnInit {
  readonly testIds: Readonly<Record<string, string>> = StudyDetailsModalTestIds;


  // ---- initialState, set by the host through `Utilities.getModalOptions` ----

  /** Display name — the trailing `@` already stripped by the host. */
  public studyName = '';
  /** Current type (`Patient` / `Encounter` / `Process`, or the RDE/ESD fixed type). */
  public studyType = '';
  /** True while the pill holds an unsaved definition: Type is a dropdown and Cancel closes the pill. */
  public isNewDefinition = false;
  /** Focus Definition (`FD`) — drives the Focus wording and whether Type is offered at all. */
  public isFocusDefinition = false;
  /** Remote Data Entry Definition (any RDE code) — the RDE title and labels (Task 11.11, 3.3). */
  public isRDE = false;
  /**
   * A new definition launched from the combined RDE listing (`RDED`): the user picks the RDE type here,
   * from the types they are granted (`typeOptions`), and the host swaps to that type's code.
   */
  public isRDEListing = false;
  /** Selectable types, empty when Type is not editable. */
  public typeOptions: Array<{ type: string }> = [];
  /** Name cap: 35 for a definition, 41 for a User Field screen. */
  public nameMaxLength = 35;
  /**
   * Whether the Type field is shown. Absent: `true`. Medical Records Definition (engg-task 11.12) passes
   * `false` — every `MRS` definition is `Encounter`, so the modal asks for the name only.
   */
  public showType = true;
  /** Overrides the duplicate-name suffix after `<NAME> ` (Medical Records Definition wording, D-17). */
  public duplicateNameMessage = '';
  /** Overrides the modal title (Medical Records Definition: `Medical Records Definition details`, AB#1788195). */
  public headerTitle = '';

  /** Emitted on Save, after this modal has closed itself. */
  @Output() public confirmed = new EventEmitter<StudyDetailsResult>();
  /** Emitted on Cancel / dismiss. The host closes the pill when the definition was new. */
  @Output() public cancelled = new EventEmitter<void>();

  public readonly nameControl = new FormControl('', [Validators.required]);
  public readonly typeControl = new FormControl('', [Validators.required]);
  public isDuplicateName = false;
  public isCheckingName = false;
  public duplicateMessage = '';
  public isIOSDevice = isIOSDevice;

  private readonly subSink = new SubSink();
  /** The name the last duplicate check was issued for — see `duplicate-focus-study-modal`. */
  private lastCheckedName: string | null = null;
  /** A Save click that arrived while a check was in flight, replayed when it settles. */
  private confirmAfterCheck = false;
  /** Set once Save or Cancel has been handled, so a backdrop dismiss cannot emit twice. */
  private settled = false;
  /**
   * Set by the first `Apply` click. `Required` is an on-demand message, not a greeting: an untouched
   * modal shows no error, and `Apply` stays enabled so the click is what asks for the verdict.
   */
  private saveAttempted = false;
  /** The pending focus hop, cancelled on destroy so it can never run against a detached modal. */
  private focusTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    public modalRef: BsModalRef,
    private formDefinitionService: FormDefinitionService,
    private customValidators: CMValidators,
    private hostRef: ElementRef<HTMLElement>,
    destroyRef: DestroyRef
  ) {
    // A backdrop or Escape dismiss tears the modal down without going through `cancel()`, so the
    // timer is cleared here rather than in `hide()` — this is the one path every exit takes.
    destroyRef.onDestroy(() => this.clearFocusTimer());
  }

  public ngOnInit(): void {
    // `\ / : * ? < > | "` plus Cache's `^ ~` are hard-rejected on a definition name — the path-reserved
    // set because the name reaches the filesystem through document/export naming, `^ ~` by legacy
    // (`DictLU/DLUcontrol.vb:864-885`). Attached here, not in the field initializer, because
    // `customValidators` is a constructor parameter property.
    this.nameControl.addValidators(this.customValidators.noInvalidFormNameCharacters());
    // `addValidators` does not re-run validation on its own; explicit so the order here is not load-bearing.
    this.nameControl.updateValueAndValidity();
    this.nameControl.setValue((this.studyName ?? '').toUpperCase());
    this.typeControl.setValue(this.studyType ?? '');
    if (!this.isTypeEditable) {
      this.typeControl.clearValidators();
      this.typeControl.updateValueAndValidity();
    }
  }

  /** Type is a choice only while the definition is new **and** the function code offers types. */
  public get isTypeEditable(): boolean {
    return this.showType && this.isNewDefinition && (this.isFocusDefinition || this.isRDEListing);
  }

  /**
   * `sympl-dropdown`'s `{ key, text }` shape, built from the host's `{ type }` list.
   *
   * When the type is locked the list is the current value alone: RDE/ESD types never appear in the
   * Focus list at all, and a dropdown whose value is absent from its options renders empty — which
   * is how the locked field ended up looking blank/mis-styled rather than showing the saved type.
   */
  public get typeDropdownOptions(): Array<{ key: string; text: string }> {
    if (!this.isTypeEditable) {
      return this.studyType ? [{ key: this.studyType, text: this.studyType }] : [];
    }
    return (this.typeOptions ?? [])
      .filter((option) => !!option?.type)
      .map((option) => ({ key: option.type, text: option.type }));
  }

  /** `<Form> Definition details` per form (AB#1788195). Medical Records Definition passes its own via `headerTitle`. */
  public get headerText(): string {
    if (this.headerTitle) {
      return this.headerTitle;
    }
    if (this.isFocusDefinition) {
      return 'Focus Study Definition details';
    }
    return this.isRDE ? 'Remote Data Entry Definition details' : 'Details';
  }

  public get nameLabel(): string {
    if (this.isFocusDefinition) {
      return 'Focus Study name';
    }
    return this.isRDE ? 'Remote Data Entry name' : 'Name';
  }

  public get typeLabel(): string {
    if (this.isFocusDefinition) {
      return 'Focus Study type';
    }
    return this.isRDE ? 'Remote Data Entry type' : 'Type';
  }

  /** The canonical name: trimmed and uppercased, matching the editor's `ValidateFormName`. */
  public get name(): string {
    return (this.nameControl.value ?? '').trim().toUpperCase();
  }

  public get type(): string {
    return this.typeControl.value ?? '';
  }

  public get isTooLong(): boolean {
    return this.name.length > this.nameMaxLength;
  }

  public get isEmpty(): boolean {
    return this.name.length === 0;
  }

  /** The offending characters, already formatted by the validator as `^`, `^ or ~`, `^, ~, or \`. */
  public get invalidCacheCharacters(): string {
    return (this.nameControl.errors?.invalidCacheCharacters as string) ?? '';
  }

  /** One message under the field — required, then invalid characters, then length, then duplicate. */
  public get validationMessage(): string {
    if (this.isEmpty) {
      // Withheld until Apply is clicked (rule 2); wording is the app-wide `Required` (rule 3).
      return this.saveAttempted ? constantRDE.required : '';
    }
    // Typing is not blocked: the module surfaces the characters instead (`fields-tab-v2` does the same).
    if (this.invalidCacheCharacters) {
      return CMValidators.noInvalidCacheCharactersErrMsg(this.invalidCacheCharacters);
    }
    if (this.isTooLong) {
      return `${this.nameLabel} must be ${this.nameMaxLength} characters or fewer.`;
    }
    return this.isDuplicateName ? this.duplicateMessage : '';
  }

  /**
   * `Required` under the Type dropdown. Only while Type is a choice at all — a locked Type keeps its
   * `*` and its "cannot be changed" hint but can never be the thing blocking Apply.
   */
  public get typeValidationMessage(): string {
    return this.isTypeEditable && !this.type && this.saveAttempted ? constantRDE.required : '';
  }

  /**
   * The commit gate, **not** the button's `[disabled]` — `Apply` is always clickable so that clicking
   * it is how an empty name gets told it is required. `save()` reads this and refuses silently.
   *
   * Deliberately excludes `isCheckingName`: the blur a Save mousedown causes can start a check, and
   * refusing on that same tick would eat the click. A mid-check click is queued instead.
   */
  public get isSaveDisabled(): boolean {
    return (
      this.isEmpty ||
      !!this.invalidCacheCharacters ||
      this.isTooLong ||
      this.isDuplicateName ||
      (this.isTypeEditable && !this.type)
    );
  }

  public onNameBlur(): void {
    // Uppercase **and** trim before the duplicate check, so the check runs on the value that is saved
    // (legacy `ValidateFormName`).
    this.nameControl.setValue((this.nameControl.value ?? '').trim().toUpperCase());
    this.checkForDuplicate();
  }

  public onNameInput(): void {
    // A fresh keystroke invalidates the previous verdict; re-checked on blur.
    this.isDuplicateName = false;
    this.duplicateMessage = '';
    this.lastCheckedName = null;
  }

  /** `sympl-dropdown` emits the selected `key` on `event.detail`, not a PrimeNG `{ value }`. */
  public onTypeChange(event: { detail?: string }): void {
    // Only a key the list actually offers is a selection; anything else (Alloy's type-ahead emits `0`
    // for string keys, AB#1774740) is "nothing chosen", so Type stays blank and Apply still says Required.
    // The option's own key, not `detail`: always a `string`, so the control is never set to `undefined`/`null`.
    const selected = this.typeDropdownOptions.find((option) => option.key === event?.detail)?.key ?? '';
    if (selected === this.typeControl.value) {
      return;
    }
    this.typeControl.setValue(selected);
    this.typeControl.markAsDirty();
  }

  public save(): void {
    this.saveAttempted = true;
    if (this.isSaveDisabled) {
      this.focusFirstInvalidField();
      return;
    }
    if (this.isCheckingName) {
      this.confirmAfterCheck = true;
      return;
    }
    this.settled = true;
    const result: StudyDetailsResult = { name: this.name, type: this.type };
    // Close first, then emit: the host may reopen this modal (a duplicate name refused at save
    // time), and emitting while still shown would stack one modal on top of another.
    this.hide();
    this.confirmed.emit(result);
  }

  /**
   * Puts the caret in the first field in error after a refused `Apply`.
   *
   * Without this the focus stayed on the `Apply` button: the click surfaces the messages but moves
   * nothing, so a keyboard user had to walk back up the modal to find the field `Required` was about.
   * Name is checked first because it is the first field on the modal — that is the field order the
   * user reads, and the messages are read from the same getters the template renders.
   *
   * Each field is matched against **its own** message rather than inferring Type from "not Name":
   * the two messages do not have to be exhaustive, so a refusal neither of them explains must move
   * no focus at all instead of sending the caret to a field that is perfectly valid.
   *
   * Two details the DOM forces:
   * - the `setTimeout` waits for the change-detection pass this click schedules, so the field the
   *   message belongs to has rendered before it is looked for;
   * - the Type field is an Alloy `sympl-dropdown`, and `focus()` on a custom element is a silent
   *   no-op — the caret has to go to the `input` the component renders inside it.
   */
  private focusFirstInvalidField(): void {
    this.clearFocusTimer();
    this.focusTimer = setTimeout(() => {
      this.focusTimer = null;
      const selector = this.validationMessage
        ? '#study-details-name input'
        : this.typeValidationMessage
          ? '.study-details-type input'
          : '';
      if (!selector) {
        return;
      }
      this.hostRef?.nativeElement?.querySelector<HTMLElement>(selector)?.focus();
    });
  }

  private clearFocusTimer(): void {
    if (this.focusTimer !== null) {
      clearTimeout(this.focusTimer);
      this.focusTimer = null;
    }
  }

  public cancel(): void {
    if (this.settled) {
      return;
    }
    this.settled = true;
    this.hide();
    this.cancelled.emit();
  }

  private hide(): void {
    this.subSink.unsubscribe();
    this.modalRef?.hide();
  }

  /** Reuses the editor's own check and message — no new endpoint, no second wording. */
  private checkForDuplicate(): void {
    const candidate = this.name;
    // A name carrying a delimiter can never be saved — nothing to ask the server.
    if (
      !candidate ||
      this.isTooLong ||
      !!this.invalidCacheCharacters ||
      candidate === (this.studyName ?? '').toUpperCase()
    ) {
      // The name it already has is not a duplicate of itself.
      this.isDuplicateName = false;
      this.lastCheckedName = null;
      return;
    }
    if (candidate === this.lastCheckedName) {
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
              (this.isFocusDefinition
                ? constantFocusDefinition?.duplicateFocusDefinitionEntryMsg
                : constantRDE?.DuplicateMessage)
            }`
          : '';
        this.replayQueuedSave();
      },
      error: () => {
        // A failed check must not green-light a duplicate: leave Save enabled and let the server refuse.
        this.isCheckingName = false;
        this.isDuplicateName = false;
        this.lastCheckedName = null;
        this.replayQueuedSave();
      },
    });
  }

  private replayQueuedSave(): void {
    if (!this.confirmAfterCheck) {
      return;
    }
    this.confirmAfterCheck = false;
    this.save();
  }
}
