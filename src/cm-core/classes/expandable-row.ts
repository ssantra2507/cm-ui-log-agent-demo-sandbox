import { AbstractControl, FormBuilder, UntypedFormArray, UntypedFormGroup } from '@angular/forms';

/** Monotonic id sequence for expandable-row identity. PrimeNG row expansion is keyed by dataKey;
 *  each expandable row is stamped with a unique _rowId (instead of dataKey="value", which collides
 *  for empty/identical rows and expands them all). Not a form control — never round-trips to the API. */
let rowIdSeq = 0;

/** Stamp a unique, stable id on an expandable-row group so PrimeNG's dataKey="_rowId" keys each
 *  row independently (single-row expand). Set on the group instance, not as a control, so it is
 *  never serialized into getRawValue()/the API payload nor counted by isEmpty() during cleanup. */
export const withRowId = (group: UntypedFormGroup): UntypedFormGroup => {
  (group as unknown as { _rowId: number })._rowId = rowIdSeq++;
  return group;
};

/** Default row-action menu shown by `sympl-quick-menu` (see `common-components.md`) on every
 *  `cm-eh-expandable-grid` row — Duplicate + Delete, the modern analog of legacy MGrid's Cut+Paste
 *  (AB#1711218). A caller can override this via the grid's `rowMenuItems` input. */
export const defaultExpandableRowMenuItems = [
  { text: 'Duplicate row', icon: 'pi si-copy', key: 'Duplicate' },
  { text: 'Delete', icon: 'pi si-trash-2', key: 'Delete' },
];

/** Deep-clones a row's controls (incl. nested FormArrays), preserving validators. Shared by every
 *  `cm-eh-expandable-grid` consumer's duplicateRow, mirroring
 *  `avoidable-denied/grid/grid.component.ts:474-524`.
 *
 *  `_rowId` is a plain instance property (see `withRowId`), not a form control, so the generic
 *  control-by-control clone below never copies it — every nested expandable row (e.g. a parent
 *  Expenses row's child Amount[] detail rows) would clone with `_rowId === undefined` and PrimeNG's
 *  `dataKey="_rowId"` would then treat all of them as the SAME row, expanding/collapsing them
 *  together (AB#1715142). Any cloned FormGroup that originally carried a `_rowId` is re-stamped with
 *  a fresh one so nested rows stay independently expandable after duplication. */
export const duplicateFormGroupRow = (fb: FormBuilder, originalFormGroup: UntypedFormGroup): UntypedFormGroup => {
  const duplicatedControl = (control: AbstractControl): AbstractControl => {
    if (control instanceof UntypedFormGroup) {
      const group = {};
      Object.keys(control.controls).forEach((key) => {
        group[key] = duplicatedControl(control.get(key));
      });
      const clonedGroup = fb.group(group, { validators: control.validator, asyncValidators: control.asyncValidator });
      if ((control as unknown as { _rowId?: number })._rowId !== undefined) {
        withRowId(clonedGroup);
      }
      return clonedGroup;
    } else if (control instanceof UntypedFormArray) {
      const controls = control.controls.map((c) => duplicatedControl(c));
      return fb.array(controls, { validators: control.validator, asyncValidators: control.asyncValidator });
    }
    return fb.control(control?.value, control?.validator, control?.asyncValidator);
  };

  const clonedFormGroup = fb.group(
    {},
    { validators: originalFormGroup?.validator, asyncValidators: originalFormGroup?.asyncValidator }
  );
  for (const controlName in originalFormGroup.controls) {
    if (originalFormGroup.controls.hasOwnProperty(controlName)) {
      clonedFormGroup.addControl(controlName, duplicatedControl(originalFormGroup.get(controlName)));
    }
  }
  return clonedFormGroup;
};
