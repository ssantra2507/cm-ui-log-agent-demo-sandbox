import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  ElementRef,
  inject,
  input,
  OnInit,
  output,
  viewChildren,
} from '@angular/core';
import { AbstractControl, FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { BsModalService } from 'ngx-bootstrap/modal';
import { DictTerm, MidasFunctions, SmarTrackEmail } from 'projects/cm-midas-api';
import { firstValueFrom } from 'rxjs';
import { askSmarTrackMessage } from 'src/cm-core/classes/smartrack-definition-listing';
import { HIDDEN_INVALID_ROW_MESSAGE, revalidateRow, showUnresolvedErrorsModal } from 'src/cm-core/classes/grid-messages';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { MessageAction, MessageButtonType } from 'src/cm-core/modal/message/message.component';
import { WorklistRuleDefinitionApiService } from 'src/cm-services/system-management/worklist-rule-definition-api.service';
import {
  RECIPIENT_EMAIL_OPTIONS,
  SEND_EMAIL_OPTIONS,
  WRD_DIALOG_TITLE,
  WRD_MESSAGES,
} from '../models/worklist-rule-definition.constants';
import { formEventTick, inlineError } from '../models/worklist-rule-definition.form-state';
import { RuleMatrix } from '../models/worklist-rule-definition.matrix';
import { AssignKind, DictValue, hasTerm } from '../models/worklist-rule-definition.model';
import { WorklistRuleAssigneeTabTestIds } from './worklist-rule-assignee-tab.testids';

export interface RecipientRowControls {
  Recipient: FormControl<DictValue>;
  EmailOption: FormControl<SmarTrackEmail | ''>;
}

/** A recipients row (resx `grdOtherEmailRecipients`: both columns mandatory); new rows default to Daily (L3497-3505). */
export const newRecipientRow = (
  recipient: DictValue = null,
  option: SmarTrackEmail | '' = 'Daily'
): FormGroup<RecipientRowControls> =>
  new FormGroup<RecipientRowControls>({
    Recipient: new FormControl<DictValue>(recipient, [
      (control: AbstractControl) => (hasTerm(control.value as DictValue) ? null : { required: true }),
    ]),
    EmailOption: new FormControl<SmarTrackEmail | ''>(option, [Validators.required]),
  });

/**
 * Worklist / Rule Definition — **Assignee** tab (legacy `tpAssignment`, Worklist rules only; L5314 / L5358
 * remove it for Focus and Patient Tracking List). Renders the editor's `Assignee` group.
 *
 * - **Assign to** (D-19): Employee / Provider radio and one lookup — a single primary assignee (PO-4, D-18).
 *   Switching clears the other side, mirroring legacy's exclusive `dicAssignTo` / `dicProviderAssignTo`
 *   (L2334-2340, L3562-3571).
 * - **Send email** (D-20): `EMail` for an employee, `SendProviderEmail` for a provider; the legacy e-mail
 *   presence checks reset it to None with the legacy message (L2302-2343, L2644-2667, L3530-3604).
 * - **Virtual worklist target** (PO-10, D-22), enabled per `VirtualWorklistIsEnabled("*")`.
 * - **Other email recipients** (D-21: employees only) — a local row list modelled on `restriction-multiselect`
 *   (engg-task Component gap 1); CF-021: Add is refused while any row is invalid; Remove is never disabled.
 */
@Component({
  selector: 'cm-app-worklist-rule-assignee-tab',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './worklist-rule-assignee-tab.component.html',
  styleUrls: ['./worklist-rule-assignee-tab.component.scss'],
  imports: [CommonModule, ReactiveFormsModule, AlloyFormsModule, CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class WorklistRuleAssigneeTabComponent implements OnInit {
  /** Test IDs for e2e testing */
  public readonly testIds = WorklistRuleAssigneeTabTestIds;
  protected readonly sendEmailOptions = SEND_EMAIL_OPTIONS;
  protected readonly recipientOptions = RECIPIENT_EMAIL_OPTIONS;
  protected readonly assignKindOptions: { key: AssignKind; text: string }[] = [
    { key: 'Employee', text: 'Employee' },
    { key: 'Provider', text: 'Provider' },
  ];

  /** The editor's `Assignee` group. */
  readonly form = input.required<FormGroup>();
  readonly matrix = input.required<RuleMatrix>();
  readonly functionCode = input.required<MidasFunctions>();
  readonly readOnly = input<boolean>(false);
  readonly submittedInvalid = input<boolean>(false);
  /** `VirtualWorklistIsEnabled("*")` (L3896-3899). */
  readonly vwlEnabled = input<boolean>(false);

  /** The Virtual worklist target changed (the parent applies the AHRQ rule to Appear More Than Once, L2185-2195). */
  readonly virtualWorklistChanged = output<DictTerm | null>();
  /** Any user edit the parent must reflect (dirty state, sidebar summary). */
  readonly edited = output<void>();

  protected readonly vwlReadonly = computed(() => this.readOnly() || !this.vwlEnabled() || this.matrix().vwlDisabled);

  private readonly api = inject(WorklistRuleDefinitionApiService);
  private readonly modalService = inject(BsModalService);
  private readonly cd = inject(ChangeDetectorRef);
  private readonly kindRadios = viewChildren<ElementRef<HTMLInputElement>>('kindRadio');
  /** Last recipient OID checked per row, so a programmatic write (or the dictionary's echo) is not re-checked. */
  private readonly recipientOid = new WeakMap<AbstractControl, number>();
  private lastAssignTo = 0;
  private lastProvider = 0;

  /**
   * The lookups echo their first value as `(changed)` when they render; seeding the last-checked OIDs first
   * keeps a loaded assignee / recipient from being re-checked and reported as a user edit.
   */
  ngOnInit(): void {
    this.primeLoadedValues();
  }

  protected control(name: string): AbstractControl | null {
    return this.form()?.get(name) ?? null;
  }

  protected readonly recipients = computed(
    () => this.form()?.get('Recipients') as FormArray<FormGroup<RecipientRowControls>>
  );

  /**
   * Bumps on every value / status / touched event of the group (Angular's unified `AbstractControl.events`), so
   * the computed view state below follows the reactive form without template-bound methods.
   */
  private readonly formTick = formEventTick(this.form);

  /** The kind currently selected. */
  protected readonly kind = computed<AssignKind>(() => {
    this.formTick();
    return (this.control('AssignKind')?.value as AssignKind) === 'Provider' ? 'Provider' : 'Employee';
  });

  protected readonly sendEmailValue = computed<SmarTrackEmail>(() => {
    this.formTick();
    return (this.control(this.kind() === 'Provider' ? 'SendProviderEmail' : 'SendEmail')?.value as SmarTrackEmail) ?? 'No';
  });

  /** Recipients: not for an Indicator monitor (L5357-5360) nor a provider assignee (L3562-3571). */
  protected readonly recipientsEditable = computed(
    () => !this.readOnly() && this.matrix().recipientsAllowed && this.kind() === 'Employee'
  );

  /** CF-021: any invalid row (even an untouched new one) disables Add. */
  protected readonly hasInvalidRow = computed(() => {
    this.formTick();
    return this.recipientsEditable() && !!this.recipients()?.invalid;
  });

  /** CF-021 (flat list, Add-only half): a new row only once every existing row is valid. */
  protected readonly canAddRecipient = computed(() => this.recipientsEditable() && !this.hasInvalidRow());

  /** Per-row errors (CF-001: cm-dictionary does not self-render). Shown once the row is touched or Save was tried. */
  protected readonly rowErrors = computed(() => {
    this.formTick();
    const submitted = this.submittedInvalid();
    return (this.recipients()?.controls ?? []).map((row) => ({
      Recipient: this.rowError(row, 'Recipient', 'Recipient', submitted),
      EmailOption: this.rowError(row, 'EmailOption', 'Send email', submitted),
      invalid: row.invalid && (row.touched || submitted),
    }));
  });

  /** CF-021 path 3: the grid hint shows only while a row displays an inline error (AB#1789078), not for an untouched new row. */
  protected readonly showInvalidRowHint = computed(
    () => this.recipientsEditable() && this.rowErrors().some((row) => row.invalid)
  );

  protected readonly invalidRowHint = HIDDEN_INVALID_ROW_MESSAGE;

  private rowError(row: AbstractControl, name: keyof RecipientRowControls, label: string, submitted: boolean): string {
    const control = row?.get(name);
    return inlineError(control, label, submitted || !!control?.touched);
  }

  // ---------------------------------------------------------------------------
  // Assign to
  // ---------------------------------------------------------------------------

  protected async onKindChange(value: AssignKind): Promise<void> {
    const current = this.kind();
    this.kindRadios().forEach(({ nativeElement }) => (nativeElement.checked = nativeElement.value === current));
    const control = this.control('AssignKind');
    if (this.readOnly() || !control || value === current) {
      return;
    }
    const assigned = this.control(current === 'Provider' ? 'ProviderAssignTo' : 'AssignTo')?.value as DictValue;
    const prompt = value === 'Provider' ? WRD_MESSAGES.assignToProviderConfirm : WRD_MESSAGES.assignToEmployeeConfirm;
    if (hasTerm(assigned) && !(await this.confirm(prompt))) {
      return;
    }
    // cm-dictionary emits (changed) on a programmatic clear; reset these first or it raises the Send email popup.
    if (value === 'Provider') {
      this.lastAssignTo = 0;
      this.control('SendEmail')?.setValue('No');
      this.control('AssignTo')?.setValue(null);
      // L3562-3571: a provider assignee locks and clears the recipients grid.
      this.recipients()?.clear();
    } else {
      this.lastProvider = 0;
      this.control('SendProviderEmail')?.setValue('No');
      this.control('ProviderAssignTo')?.setValue(null);
    }
    control.setValue(value);
    control.markAsDirty();
    this.afterEdit();
  }

  /** `dicAssignTo_Validated` (L2302-2343). */
  protected async onAssignToChanged(term: DictTerm | null): Promise<void> {
    const oid = Number(term?.OID) || 0;
    if (this.readOnly() || oid === this.lastAssignTo) {
      return;
    }
    this.lastAssignTo = oid;
    const send = this.control('SendEmail');
    if (oid > 0) {
      if (send?.value !== 'No' && !(await this.employeeHasEmail(oid))) {
        await this.message(WRD_MESSAGES.noEmailChangedToNo(`${term?.Name ?? ''}`.trim()));
        send?.setValue('No');
      }
    } else if (send?.value !== 'No') {
      await this.message(WRD_MESSAGES.employeeRequiredChangedToNo);
      send?.setValue('No');
    }
    this.afterEdit();
  }

  /** `dicProviderAssignTo_Validated` (L3530-3575). */
  protected async onProviderChanged(term: DictTerm | null): Promise<void> {
    const oid = Number(term?.OID) || 0;
    if (this.readOnly() || oid === this.lastProvider) {
      return;
    }
    this.lastProvider = oid;
    const send = this.control('SendProviderEmail');
    if (oid > 0) {
      if (send?.value !== 'No' && !(await this.providerHasEmail(oid))) {
        await this.message(WRD_MESSAGES.noEmailChangedToNo(`${term?.Name ?? ''}`.trim()));
        send?.setValue('No');
      }
      this.recipients()?.clear();
    } else if (send?.value !== 'No') {
      await this.message(WRD_MESSAGES.providerRequiredChangedToNo);
      send?.setValue('No');
    }
    this.afterEdit();
  }

  /**
   * `cboSendEMail_SelectedIndexChanged` (L2644-2667) and `cboSendEMailProvider_SelectedIndexChange`
   * (L3577-3604): reset to None when no assignee is selected (legacy kept the employee's value).
   */
  protected async onSendEmailChanged(event: Event): Promise<void> {
    const value = `${(event as CustomEvent<unknown>)?.detail ?? ''}` as SmarTrackEmail;
    const provider = this.kind() === 'Provider';
    const control = this.control(provider ? 'SendProviderEmail' : 'SendEmail');
    if (this.readOnly() || !control || control.value === value || !value) {
      return;
    }
    control.setValue(value);
    control.markAsDirty();
    this.afterEdit();
    if (value === 'No') {
      return;
    }
    const term = this.control(provider ? 'ProviderAssignTo' : 'AssignTo')?.value as DictValue;
    if (!hasTerm(term)) {
      await this.message(provider ? WRD_MESSAGES.providerRequiredEnterRecipient : WRD_MESSAGES.employeeRequiredEnterRecipient);
      control.setValue('No');
      this.afterEdit();
      return;
    }
    const hasEmail = provider ? await this.providerHasEmail(Number(term.OID)) : await this.employeeHasEmail(Number(term.OID));
    if (!hasEmail) {
      await this.message(WRD_MESSAGES.noEmailChangedToNo(`${term.Name ?? ''}`));
      control.setValue('No');
    }
    this.afterEdit();
  }

  protected onVirtualWorklist(term: DictTerm | null): void {
    if (!this.readOnly()) {
      this.virtualWorklistChanged.emit(hasTerm(term) ? term : null);
    }
  }

  // ---------------------------------------------------------------------------
  // Other email recipients (D-21)
  // ---------------------------------------------------------------------------

  protected addRecipient(): void {
    // A disabled Alloy button still raises click (CF-021 path 2): guard in TS too.
    if (!this.canAddRecipient()) {
      // CF-021: surface the real errors on the offending rows (never `setErrors`), and explain the block.
      const blocked = (this.recipients()?.controls ?? []).filter((row) => revalidateRow(row));
      if (blocked.length && this.recipientsEditable()) {
        showUnresolvedErrorsModal(this.modalService);
      }
      this.afterEdit();
      return;
    }
    this.recipients().push(newRecipientRow());
    this.recipients().markAsDirty();
    this.afterEdit();
  }

  /** Remove is never disabled — the escape hatch for an unfixable row (CF-021). */
  protected removeRecipient(index: number): void {
    if (this.readOnly()) {
      return;
    }
    this.recipients().removeAt(index);
    this.recipients().markAsDirty();
    this.afterEdit();
  }

  /** `grdOtherEmailRecipients_BeforeColUpdate` (L3477-3495): no recipient without an e-mail address. */
  protected async onRecipientChanged(row: AbstractControl, term: DictTerm | null): Promise<void> {
    const oid = Number(term?.OID) || 0;
    if (!row || this.recipientOid.get(row) === oid) {
      return;
    }
    this.recipientOid.set(row, oid);
    if (!(oid > 0) || this.readOnly()) {
      return;
    }
    if (!(await this.employeeHasEmail(oid))) {
      this.recipientOid.set(row, 0);
      row.get('Recipient')?.setValue(null);
      row.get('Recipient')?.markAsTouched();
      await this.message(WRD_MESSAGES.recipientNoEmail(`${term?.Name ?? ''}`));
    }
    this.afterEdit();
  }

  protected onRecipientOption(row: AbstractControl, event: Event): void {
    const value = `${(event as CustomEvent<unknown>)?.detail ?? ''}` as SmarTrackEmail;
    const control = row?.get('EmailOption');
    if (!control || control.value === value || this.readOnly() || !this.recipientsEditable() || !value) {
      return;
    }
    control.setValue(value);
    control.markAsDirty();
    this.afterEdit();
  }

  /** Seeds the per-row "last checked" OIDs after the parent loads a record, so loaded values are not re-checked. */
  public primeLoadedValues(): void {
    this.lastAssignTo = Number((this.control('AssignTo')?.value as DictValue)?.OID) || 0;
    this.lastProvider = Number((this.control('ProviderAssignTo')?.value as DictValue)?.OID) || 0;
    this.recipients()?.controls.forEach((row) =>
      this.recipientOid.set(row, Number((row.get('Recipient')?.value as DictValue)?.OID) || 0)
    );
  }

  private afterEdit(): void {
    this.edited.emit();
    this.cd.markForCheck();
  }

  private async employeeHasEmail(oid: number): Promise<boolean> {
    try {
      return !!(await firstValueFrom(this.api.employeeEmailCheck(oid)))?.HasEmail;
    } catch {
      // A failed check must not block the user; the server re-validates nothing here, as legacy.
      return true;
    }
  }

  private async providerHasEmail(oid: number): Promise<boolean> {
    try {
      return !!(await firstValueFrom(this.api.providerEmailCheck(oid)))?.HasEmail;
    } catch {
      return true;
    }
  }

  private message(text: string): Promise<string> {
    return firstValueFrom(
      askSmarTrackMessage(this.modalService, WRD_DIALOG_TITLE, text, [
        { text: 'OK', value: 'ok', buttonType: MessageButtonType.primary, action: MessageAction.close },
      ]),
      { defaultValue: '' }
    );
  }

  private async confirm(text: string): Promise<boolean> {
    const answer = await firstValueFrom(
      askSmarTrackMessage(this.modalService, WRD_DIALOG_TITLE, text, [
        { text: 'Yes', value: 'yes', buttonType: MessageButtonType.primary, action: MessageAction.save },
        { text: 'No', value: 'no', buttonType: MessageButtonType.secondary, action: MessageAction.close },
      ]),
      { defaultValue: '' }
    );
    return answer === 'yes';
  }
}
