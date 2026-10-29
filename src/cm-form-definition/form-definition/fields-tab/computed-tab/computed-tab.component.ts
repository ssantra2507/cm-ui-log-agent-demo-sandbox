import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  Input,
  OnInit,
  ViewEncapsulation,
  inject,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormArray, FormBuilder, FormGroup } from '@angular/forms';
import { Utilities } from 'src/cm-core/classes/utilities';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { ComputedTabTestIds } from './computed-tab.testids';

/**
 * Computed tab: the weighted list of other fields ("Field | Weight" rows, `ComputedFields`) that a
 * COMPUTED field's value is derived from. Mirrors `CategoricalTabComponent`'s shape — one editable
 * `p-table` over a `FormArray` on the row, with add/duplicate/delete rows.
 */
@Component({
  standalone: false,
  selector: 'cm-app-computed-tab',
  templateUrl: './computed-tab.component.html',
  styleUrls: ['./computed-tab.component.scss'],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ComputedTabComponent implements OnInit {
  readonly testIds: Readonly<Record<string, string>> = ComputedTabTestIds;

  @Input() definitionGridData: FormGroup;
  @Input() isInquiryMode: boolean;

  public computedTab: FormArray;
  public computedContextList: Array<{}> = [];
  /** Mirrors `computedTab.invalid`. Held as a field rather than read straight from the template because
   * `cm-dictionary` emits no change output, so picking a Field never marks this OnPush view dirty. */
  public addRowDisabled = true;
  private readonly destroyRef = inject(DestroyRef);
  /** `FocusDefnComputedFields` dictionary lookup scope — same `SessionID.workId` shape every other
   * per-definition dictionary picker on this tab uses (see `CategoricalTabComponent`, `ElapsedComponent`). */
  public lookUpID;

  constructor(private cdRef: ChangeDetectorRef, private fieldTabService: FieldTabService, private fb: FormBuilder) {}

  ngOnInit(): void {
    const midasUser = JSON.parse(sessionStorage?.getItem('MidasUser')) || {};
    this.lookUpID = `${midasUser?.SessionID}.${this.fieldTabService?.workId}`;

    this.computedTab = this.definitionGridData?.get('ComputedFields') as FormArray;
    // Mirrors `CategoricalTabComponent`: the panel opens on an empty table otherwise, so seed one
    // row on first render rather than making the user click Add Row before they can configure anything.
    if (!this.computedTab?.value?.length) {
      this.addRow();
    }

    this.addRowDisabled = !!this.computedTab?.invalid;
    this.computedTab?.statusChanges?.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.addRowDisabled = this.computedTab?.invalid;
      this.cdRef?.markForCheck();
    });
  }

  validationError(validate: AbstractControl) {
    return Utilities?.validationError(validate);
  }

  public addRow() {
    this.computedTab?.push(this.createRow());
  }

  private createRow(): FormGroup {
    return this.fieldTabService?.getComputedGroup({});
  }

  onHeaderMenu(menuItemKey, index: number): void {
    switch (menuItemKey?.detail) {
      case 'CloneRow':
        this.cloneRow(index);
        break;
      case 'Delete':
        this.deleteRow(index);
        break;
    }
  }

  cloneRow(index: number) {
    const selectedRow = this.computedTab?.at(index) as FormGroup;
    const clonedRow = this.fb?.group(selectedRow?.value);
    this.computedTab?.insert(index + 1, clonedRow);
    this.cdRef?.detectChanges();
  }

  deleteRow(index: number) {
    this.computedTab?.removeAt(index);
    this.cdRef?.detectChanges();
  }

  /**
   * @param quickMenu the row's `sympl-quick-menu` host element.
   *
   * Right-aligns the dropdown under the kebab. `sympl-quick-menu` has no `directional-hint` prop of its
   * own and never forwards one, so its inner `sympl-contextual-menu` (the host's last child) keeps the
   * `bottom-start` default and opens rightwards off the panel edge. Setting the prop re-renders that menu,
   * and its `componentDidRender` re-runs Floating UI with the new placement. Same approach as
   * `CertificationsTabComponent.toggleContext` and `avoidable-denied/grid`.
   */
  setHeaderItems(quickMenu?: HTMLElement) {
    const contextualMenu = quickMenu?.lastElementChild as HTMLElement & { directionalHint?: string };
    if (contextualMenu) {
      contextualMenu.directionalHint = 'bottom-end';
    }
    this.computedContextList = this.fieldTabService?.setComputedMenuItems();
    this.cdRef?.detectChanges();
  }
}
