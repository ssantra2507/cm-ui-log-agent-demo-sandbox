import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  effect,
  inject,
  input,
  model,
  output,
  viewChild,
  ViewEncapsulation,
} from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule, UntypedFormGroup } from '@angular/forms';
import { ISymplRadioGroupOption } from '@symplr-ux/alloy-components';
import { BsModalService } from 'ngx-bootstrap/modal';
import { merge, switchMap, take } from 'rxjs';

import {
  DictTerm,
  MidasFunctions,
  SmarTrackDisplayWhere,
  SmarTrackRulesIndicatorRestrictions,
} from 'projects/cm-midas-api';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { DictionaryComponent } from 'src/cm-core/controls/dictionary/dictionary.component';
import { SelectFirstInvalidDirective } from 'src/cm-core/directives/select-first-invalid.directive';
import { DictlookupSelectValueComponent } from 'src/cm-core/modal/dictlookup-select-value/dictlookup-select-value.component';
import { INDICATOR_NOTES_MAX, ManualIndicatorErrors } from 'src/cm-model/indicator-definition';
import { ManualIndicatorDialogTestIds } from './manual-indicator-dialog.testids';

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
  /** Test IDs for e2e testing */
  public readonly testIds = ManualIndicatorDialogTestIds;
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
  protected readonly notesMax = INDICATOR_NOTES_MAX;
  /** The read-only Type box. */
  protected readonly typeDisplay = new FormControl<string>('');
  /** The inline restriction lookup; cleared after each pick. */
  protected readonly restrictionPicker = new FormControl<DictTerm | null>(null);
  /** The restriction `cm-dictionary`, whose search icon is pointed at the multi-select lookup. */
  private readonly restrictionDict = viewChild<DictionaryComponent>('restrictionDict');
  /** Same signature as `DictionaryComponent.openDictionarySearch`, which the search icon calls. */
  private readonly restrictionLookupFn = (_index?: unknown, _item?: unknown, seed?: string): void =>
    this.openRestrictionLookup(seed);

  /** A backdrop click only cancels when the press also started on the backdrop (not a drag out of the dialog). */
  private backdropPressed = false;
  private readonly cd = inject(ChangeDetectorRef);
  private readonly modalService = inject(BsModalService);
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    effect(() => this.typeDisplay.setValue(this.typeLabel()));
    // Multi-select restriction dictionary: as `FormlyDictionaryComponent` does for `multiple` fields, swap the
    // control's search for the checkbox lookup. The typeahead stays single-pick.
    effect(() => {
      const dict = this.restrictionDict();
      if (dict && dict.openDictionarySearch !== this.restrictionLookupFn) {
        dict.openDictionarySearch = this.restrictionLookupFn;
      }
    });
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

  /**
   * The restriction dictionary's search icon: the multi-select lookup. Listed restrictions start checked; on Save
   * new terms are reported as added and unchecked ones as removed.
   */
  protected openRestrictionLookup(seed?: string): void {
    if (this.readOnly() || !this.canEditRestrictions()) {
      return;
    }
    // OIDs can arrive as numbers or strings, so compare as numbers but report removals with the row's own value:
    // the host matches them with `!==`.
    const listed = this.restrictions()
      .map((row) => row?.IndicatorRestrictions?.OID)
      .filter((oid) => Number(oid ?? 0) > 0);
    const current = listed.map(Number);
    const modalOptions = Utilities.getModalOptions<DictlookupSelectValueComponent>(
      {
        dictionary: DictionaryEnum.IndicatorRestriction,
        title: 'Restriction',
        lookuptitle: 'Restriction',
        fieldLabelText: 'Restriction',
        seedValue: seed || null,
        functionCode: this.functionCode(),
        ignoreList: [...current],
        selectionMode: 'multiple',
        searchSelectors: ['Code', 'Description'],
      },
      'dictionary-lookup-modal',
      false
    );
    const modalRef = this.modalService.show(DictlookupSelectValueComponent, modalOptions);
    modalRef.onHide.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      if (modalRef.content?.isClosedByXButton !== false) {
        return;
      }
      const picked = (modalRef.content.selectedData ?? []).filter((term) => Number(term?.OID ?? 0) > 0);
      const pickedOids = new Set(picked.map((term) => Number(term.OID)));
      picked
        .filter((term) => !current.includes(Number(term.OID)))
        .forEach((term) => this.restrictionAdded.emit({ ...term, OID: Number(term.OID) }));
      listed.filter((oid) => !pickedOids.has(Number(oid))).forEach((oid) => this.restrictionRemoved.emit(oid));
    });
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
