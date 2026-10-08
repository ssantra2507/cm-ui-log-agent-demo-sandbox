import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  effect,
  inject,
  input,
  model,
  output,
  ViewEncapsulation,
} from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule, UntypedFormGroup } from '@angular/forms';
import { ISymplRadioGroupOption } from '@symplr-ux/alloy-components';
import { merge, switchMap } from 'rxjs';

import {
  DictTerm,
  MidasFunctions,
  SmarTrackDisplayWhere,
  SmarTrackRulesIndicatorRestrictions,
} from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { SelectFirstInvalidDirective } from 'src/cm-core/directives/select-first-invalid.directive';
import { MANUAL_NOTES_MAX, ManualIndicatorErrors } from 'src/cm-model/indicator-definition';

/**
 * Indicator Definition (STDF) — the Manual Entry dialog: a centred dialog over a dimmed backdrop, rendered
 * over the landing pill (UX prototype).
 *
 * Presentational only. It binds to its host's form (`Header` / `Body` groups) and reports user intent;
 * `ManualIndicatorModalComponent` keeps the header checks, the restriction list, validation messages and
 * the save handshake.
 */
@Component({
  selector: 'cm-manual-indicator-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  // None: the Alloy radio group renders in light DOM and needs the label fix below; scoped by the root class
  encapsulation: ViewEncapsulation.None,
  templateUrl: './manual-indicator-dialog.component.html',
  styleUrls: ['./manual-indicator-dialog.component.scss'],
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule, SelectFirstInvalidDirective],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class ManualIndicatorDialogComponent {
  /** The host's form: `Header` (Name / Code / Title) and `Body` (DisplaySymbol / Notes). */
  readonly form = input.required<UntypedFormGroup>();
  readonly title = input('');
  readonly typeLabel = input('');
  readonly functionCode = input<MidasFunctions>(MidasFunctions.STDF);
  readonly readOnly = input(false);
  readonly canEditRestrictions = input(false);
  readonly restrictions = input<SmarTrackRulesIndicatorRestrictions[]>([]);
  readonly displayWhere = input<SmarTrackDisplayWhere>(SmarTrackDisplayWhere.After);
  readonly saving = input(false);
  readonly errors = input<ManualIndicatorErrors>({});
  /** Delete is only offered for a saved indicator; a new one shows it disabled, as the other types do. */
  readonly canDelete = input(false);
  /** Focus trigger for `[(appSelectFirstInvalid)]`. */
  readonly focusInvalid = model(false);

  readonly nameBlur = output<void>();
  readonly codeBlur = output<void>();
  readonly titleBlur = output<void>();
  readonly displayWhereChange = output<SmarTrackDisplayWhere>();
  readonly restrictionAdded = output<DictTerm>();
  readonly restrictionRemoved = output<number>();
  readonly cancelled = output<void>();
  readonly saved = output<void>();
  readonly help = output<void>();
  readonly deleted = output<void>();

  /** Before first, as the UX prototype lists them. */
  protected readonly displayWhereOptions: ISymplRadioGroupOption[] = [
    { key: SmarTrackDisplayWhere.Before, text: 'Before' },
    { key: SmarTrackDisplayWhere.After, text: 'After' },
  ];
  protected readonly notesMax = MANUAL_NOTES_MAX;
  /** The read-only Type box. */
  protected readonly typeDisplay = new FormControl<string>('');
  /** The inline restriction lookup; cleared after each pick. */
  protected readonly restrictionPicker = new FormControl<DictTerm | null>(null);

  /** A backdrop click only cancels when the press also started on the backdrop (not a drag out of the dialog). */
  private backdropPressed = false;
  private readonly cd = inject(ChangeDetectorRef);

  constructor() {
    effect(() => this.typeDisplay.setValue(this.typeLabel()));
    // The host patches its controls programmatically (auto-assigned code, pill restore): repaint on those.
    toObservable(this.form)
      .pipe(
        switchMap((form) => merge(form.valueChanges, form.statusChanges)),
        takeUntilDestroyed()
      )
      .subscribe(() => this.cd.markForCheck());
  }

  protected get notesLength(): number {
    return `${this.form()?.get('Body.Notes')?.value ?? ''}`.length;
  }

  protected onDisplayWhereChange(event: Event): void {
    const value = (event as CustomEvent<string>)?.detail as SmarTrackDisplayWhere;
    this.displayWhereChange.emit(value ?? SmarTrackDisplayWhere.After);
  }

  protected onRestrictionPicked(term: DictTerm): void {
    if ((term?.OID ?? 0) <= 0) {
      return;
    }
    this.restrictionAdded.emit(term);
    // Deferred: the lookup is still inside its own value setter while it emits `changed`.
    queueMicrotask(() => this.restrictionPicker.setValue(null));
  }

  /** A disabled Alloy button can still raise `click`; Delete only reports intent when it is offered. */
  protected onDelete(): void {
    if (this.canDelete() && !this.readOnly()) {
      this.deleted.emit();
    }
  }

  protected onBackdropMouseDown(event: MouseEvent): void {
    this.backdropPressed = event.target === event.currentTarget;
  }

  /** A click on the dimmed backdrop is Cancel (the host still asks about unsaved changes). */
  protected onBackdropClick(event: MouseEvent): void {
    const pressed = this.backdropPressed;
    this.backdropPressed = false;
    if (pressed && event.target === event.currentTarget) {
      this.cancelled.emit();
    }
  }
}
