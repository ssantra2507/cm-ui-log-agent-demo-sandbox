import { Component, computed, CUSTOM_ELEMENTS_SCHEMA, input, output, ChangeDetectionStrategy } from '@angular/core';

/** A single option in the Save split-button menu */
export interface FormFooterSaveOption {
  key: string;
  text: string;
}

/** Labels for the footer action buttons, overridable per form */
export interface FormFooterLabels {
  cancel: string;
  save: string;
  saveClose: string;
  close: string;
}

/**
 * Optional `data-testid` values for the action buttons.
 *
 * Bound with `[attr.data-testid]` — the universal form, legal on the `sympl-*` custom elements this
 * footer renders. Optional so an existing consumer needs no change; a consumer following the
 * `test-ready-angular` convention passes its own colocated constants and keeps per-button hooks
 * instead of losing them when it migrates off a hand-rolled footer strip.
 */
export interface FormFooterTestIds {
  cancel?: string;
  save?: string;
  saveClose?: string;
  close?: string;
}

/** Default action labels — match the labels used by every existing module footer */
export const DEFAULT_FORM_FOOTER_LABELS: FormFooterLabels = {
  cancel: 'Cancel',
  save: 'Save',
  saveClose: 'Save & close',
  close: 'Close',
};

/**
 * Shared form action bar (bottom band) for module entry forms.
 *
 * Replaces the per-module `cm-app-footer` copies. Existing modules keep their own copy for now;
 * new modules should use this component. Renders Cancel -> Save -> Save & close in edit mode and
 * a single Close in inquiry mode, matching the established button order.
 *
 * Spacing values that differ per module are exposed as CSS custom properties
 * (`--cm-form-footer-padding-right`, `--cm-form-footer-padding-right-tablet`) so a consumer can
 * tune them from its own stylesheet instead of overriding rules.
 */
@Component({
  selector: 'cm-form-footer',
  standalone: true,
  imports: [],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './form-footer.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './form-footer.component.scss',
})
export class FormFooterComponent {
  /** `'inquiry'` renders only the Close button; `'edit'` renders the save actions */
  public mode = input<'edit' | 'inquiry'>('edit');

  /** Disables Save and Save & close (e.g. record locked, save in flight) */
  public disabled = input<boolean>(false);

  /** Set false to hide Cancel in edit mode */
  public showCancel = input<boolean>(true);

  /**
   * Set false to hide the plain Save (stay-open) button in edit mode, leaving just Save & close.
   * For a form whose one action is atomic/final (nothing to keep editing after a successful save),
   * a "Save, stay open" option has no state to return to — showing it anyway invites a click that
   * does nothing distinguishable from Save & close.
   */
  public showSave = input<boolean>(true);

  /**
   * Set false to hide the Save & close (primary / split) button in edit mode, leaving Cancel as the
   * only edit-mode action. For a form whose one mutating action lives somewhere else on the screen —
   * Patient Data Management's Move Encounter, which belongs to its docked sidebar next to the
   * destination patient it acts on — a second copy of that action down here would be a duplicate
   * trigger for the same atomic operation.
   *
   * Defaults to `true`, so every existing consumer keeps rendering it.
   */
  public showSaveClose = input<boolean>(true);

  /**
   * When non-null, Save & close renders as a `sympl-split-button` with these menu options
   * (e.g. Support Services' "Save & add new entry"). When null, a plain primary button.
   */
  public saveMenuOptions = input<FormFooterSaveOption[] | null>(null);

  /** Overridable button labels */
  public labels = input<FormFooterLabels>(DEFAULT_FORM_FOOTER_LABELS);

  /** Adds the `bottom-buttons` top-border band. Set false to omit the divider. */
  public showDivider = input<boolean>(true);

  /** Per-button `data-testid` values; omit to render none. */
  public testIds = input<FormFooterTestIds | null>(null);

  /**
   * Emits on a save action: `true` = save & close, `false` = save (stay on form),
   * `null` = a split-button option other than the default was chosen (see `saveOption`).
   */
  public save = output<boolean | null>();

  /** Emits the `key` of the chosen split-button menu option */
  public saveOption = output<string>();

  /**
   * Emits when Cancel (edit mode) or Close (inquiry mode) is clicked.
   * Named `cancelled` rather than `cancel` — the latter is a native DOM event name and is rejected
   * by the `@angular-eslint/no-output-native` rule.
   */
  public cancelled = output<void>();

  /** True when the save actions should render */
  protected readonly isEditMode = computed(() => this.mode() === 'edit');

  /** True when Save & close should render as a split button */
  protected readonly hasSaveMenu = computed(() => (this.saveMenuOptions()?.length ?? 0) > 0);

  /** Emits a save action. @param closeAfterSave true to close the form after saving */
  protected saveForm(closeAfterSave: boolean | null): void {
    this.save.emit(closeAfterSave);
  }

  /** Emits cancel/close */
  protected cancelForm(): void {
    this.cancelled.emit();
  }

  /**
   * Handles a split-button menu selection. The default option (matching the Save & close label)
   * emits `save(true)`; any other option emits its key on `saveOption` plus `save(null)`,
   * mirroring the existing Support Services footer behaviour.
   * @param event the `sympl-split-button` selected event, whose `detail` carries the option text
   */
  protected onSaveOptionSelected(event: Event): void {
    const selected = (event as CustomEvent<string>).detail;
    const options = this.saveMenuOptions() ?? [];
    const match = options.find((option) => option.key === selected || option.text === selected);

    if (match) {
      this.saveOption.emit(match.key);
    }

    this.saveForm(match && match.text === this.labels().saveClose ? true : null);
  }
}
