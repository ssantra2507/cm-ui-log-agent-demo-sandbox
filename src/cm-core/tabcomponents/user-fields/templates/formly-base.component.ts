import { Component, AfterViewInit, OnDestroy, ChangeDetectionStrategy } from '@angular/core';
import { AbstractControl, ValidatorFn } from '@angular/forms';
import { FieldType, FormlyFieldConfig } from '@ngx-formly/core';
import { BaseFieldTypes } from 'projects/cm-midas-api';
import { ExtendedFormlyFieldConfig, FieldData } from 'src/cm-services/core/rules.service';
import { SubSink } from 'subsink';
import { Utilities } from 'src/cm-core/classes/utilities';

/**
 * Tracks, per field config, the model instance the field's load-time value was applied for.
 * Formly destroys/recreates field components when a parent tab is hidden/shown - on re-creation the live
 * formControl value must be kept. Keying on the model means a form reinit (new model) applies the load-time
 * value again, even if a field config object were reused.
 */
const initialValueAppliedFor = new WeakMap<FormlyFieldConfig, unknown>();

/**
 * Fields whose deferred validator attach (`ngAfterViewInit`) is waiting for the next batch.
 *
 * Each field used to schedule its own `setTimeout`, and each timer called `updateValueAndValidity()` on its
 * control. Under Zone.js every timer is a full app change-detection pass, and the call bubbled up and
 * recomputed the value and status of the whole parent form. On a 1000-field form (Form Definition preview)
 * that was ~1000 change-detection passes, each recomputing a ~1000-control form: tens of seconds at
 * 100% CPU on every open. Now one timer drains every pending field, each control revalidates only itself, and
 * each affected ancestor group is refreshed once afterwards.
 */
const pendingValidatorAttach = new Set<FormlyBaseComponent>();
let validatorAttachScheduled = false;

/** Depth of a control in its form tree (root = 0). */
const controlDepth = (control: AbstractControl): number => {
  let depth = 0;
  for (let p = control.parent; p; p = p.parent) depth++;
  return depth;
};

/** Runs every queued field's validator attach, then refreshes each touched ancestor once, deepest first. */
const flushValidatorAttach = (): void => {
  validatorAttachScheduled = false;
  const batch = [...pendingValidatorAttach];
  pendingValidatorAttach.clear();
  const ancestors = new Set<AbstractControl>();
  // Each field (and each ancestor refresh) is isolated, as it was when every field had its own timer: one
  // throwing validator must not leave the rest of the batch without validators. Whatever is collected here
  // is re-thrown asynchronously below, so it still reaches Angular's ErrorHandler like the old timer did.
  const errors: unknown[] = [];
  for (const component of batch) {
    try {
      const control = component.applyFieldValidators();
      for (let p = control?.parent; p; p = p.parent) ancestors.add(p);
    } catch (error) {
      errors.push(error);
      // The control may already carry the new validators; still refresh its ancestors.
      for (let p = component.formControl?.parent; p; p = p.parent) ancestors.add(p);
    }
  }
  // Deepest first, `onlySelf`, so each group recomputes from already-current children exactly once and still
  // emits its own valueChanges/statusChanges once, as it did before (just not once per field).
  [...ancestors]
    .sort((a, b) => controlDepth(b) - controlDepth(a))
    .forEach((group) => {
      try {
        group.updateValueAndValidity({ onlySelf: true });
      } catch (error) {
        errors.push(error);
      }
    });
  // One timer however many fields failed. A timer each would undo the batching above: under Zone.js every
  // timer is a full change-detection pass, so one broken validator shared by every field of a 1000-field
  // form would cost the ~1000 passes this function exists to avoid.
  if (errors.length) {
    const error = errors.length === 1 ? errors[0] : new AggregateError(errors);
    setTimeout(() => {
      throw error;
    });
  }
};

//Enum for field control default width
enum defaultminWidth {
  Comments = 300,
  CombinedDateTime = 300,
  Categorical = 120,
  Computed = 120,
  DateField = 150,
  ElapsedCombinedDateTime = 150,
  ElapsedDays = 90,
  ElapsedTime = 120,
  Numeric = 150,
  SelectSingleFromList = 210,
  SelectSingleFromLookup = 250,
  SelectMultipleFromLookup = 268,
  TextSingle = 256,
  TimeField = 135,
  WordProcessing = 300,
  YesNo = 300,
  YesNoBlank = 300,
  YesNoNABlank = 300,
  YesNoUnknown = 300,
}

/** Component declaration */
@Component({
  standalone: false,
  selector: 'cm-formly-base-control',
  changeDetection: ChangeDetectionStrategy.Eager,
  template: '',
})
export class FormlyBaseComponent extends FieldType<ExtendedFormlyFieldConfig> implements OnDestroy, AfterViewInit {
  protected subSink = new SubSink();

  /** Set true by each template's own formsaveclickedStatus subscription once Save has been clicked. */
  clikedsaveForm: boolean = false;

  ngOnDestroy() {
    pendingValidatorAttach.delete(this);
    this.subSink.unsubscribe();
  }

  ngAfterViewInit() {
    const rdeoverflow = document.querySelector('.rde-overflow');
    const ctrlwidth = Number(this.field?.data?.fieldWidth?.replace('px', ''));
    if (
      rdeoverflow?.scrollWidth &&
      rdeoverflow?.scrollWidth !== undefined &&
      rdeoverflow.scrollWidth < ctrlwidth &&
      !this.field?.data?.inGrid
    ) {
      rdeoverflow.classList.add('rde-overflow-x-scroll');
      rdeoverflow.classList.remove('rde-overflow');
    }
    pendingValidatorAttach.add(this);
    if (!validatorAttachScheduled) {
      validatorAttachScheduled = true;
      setTimeout(flushValidatorAttach);
    }
  }

  /**
   * Adds this field's `validators.validation` to its control and revalidates the control itself. Called from the
   * batched flush above; the flush refreshes the ancestors once for the whole batch.
   * @returns the control that was revalidated, or `undefined` when nothing changed
   */
  applyFieldValidators(): AbstractControl | undefined {
    if (!this.field?.validators?.validation || !this.formControl) {
      return undefined;
    }
    const existing: ValidatorFn[] = Array.isArray(this.field.validators.validation)
      ? this.field.validators.validation
      : [this.field.validators.validation];
    // Filter out validators already present on the control so that a tab
    // re-activation (which destroys/recreates this component but reuses the
    // underlying persistent formControl) does not stack duplicates and
    // make updateValueAndValidity an N-times re-run.
    const fresh = existing.filter((v) => !this.formControl.hasValidator(v));
    if (fresh.length === 0) {
      return undefined;
    }
    this.formControl.addValidators(fresh);
    this.formControl.updateValueAndValidity({ onlySelf: true });
    return this.formControl;
  }

  /** Whether this field's load-time value was already applied for the current model */
  protected get isInitialValueApplied(): boolean {
    return !!this.field && initialValueAppliedFor.get(this.field) === this.model;
  }

  /** Records that this field's load-time value has been applied for the current model */
  protected markInitialValueApplied(): void {
    if (this.field) {
      initialValueAppliedFor.set(this.field, this.model);
    }
  }

  /** fieldID - to Identify field */
  public get fieldID(): string {
    return this.field?.key ? this.field?.key.toString() : '';
  }

  /** Field data of formly text component */
  public get fieldData(): FieldData {
    return this.field?.data;
  }

  /**
   * AB#1727122: on a freshly-mounted User Fields tab, `Validators.required` can still be unattached (and
   * formControl.status 'VALID') on the first Save because model.isMandatory hasn't been read yet by
   * markRequired(). This bypasses that race by checking model.isMandatory directly and force-syncing
   * formControl.errors, so a template's own validation-display check can OR this in alongside its normal
   * status === 'INVALID' check.
   * @param validationDisplayStatus rulesService.validationDisplayStatus$ value at the time of the check
   */
  protected isMandatoryAndEmpty(validationDisplayStatus: boolean): boolean {
    return Utilities.checkMandatoryAndEmpty(
      this.formControl,
      this.model,
      this.fieldID,
      this.fieldData?.inGrid,
      this.clikedsaveForm,
      validationDisplayStatus
    );
  }

  /**
   * Determines whether to update field on
   */
  public onChange(): void {
    if (this.fieldData?.onChange) {
      this.fieldData.onChange(this.field.key);
    }
  }

  //get fields width and applied for each concerned control in their HTML
  public getFieldWidthValue(dynamicWidthValue: FieldData): string {
    //accessing the type of the field from the response
    const fieldType: string = dynamicWidthValue?.fieldType;
    //accessing the defined width from response
    if(dynamicWidthValue?.fieldWidth === '100%') return dynamicWidthValue?.fieldWidth;
    const fieldWidthDefined: number = parseInt(dynamicWidthValue?.fieldWidth.slice(0, -2));
    //accessing the default width from enum by the fieldType for each type
    let Defaultwidth: defaultminWidth = defaultminWidth[fieldType];
    //comparing / checking for grid if not grid compring the width of the concerned field and returning value
    if (dynamicWidthValue?.inGrid) {
      //if grid is true then returning auto which will apply defined widths in grid-type.component file for the controls inside grid
      return 'auto';
    } else if (dynamicWidthValue?.field?.Row && dynamicWidthValue?.field?.Column > 1) {
      //If in a row with multiple columns, set text/comment width to size of parent column to avoid potential bleeding into neighboring column
      // Otherwise, use default (generally safe widths)
      // NOTES:
      //   When a row is null, but a column is set: row = 1
      //   When a column is null, but a row is set: column = 1
      // RISK:
      //   The first column of a multi-column row may bleed into neighboring column if custom width > column minimum
      //   This is due to the fact a one-column row can not be differentiated from a multi-column row and we do not want to inherit width for one column
      // TO DO:
      //   Determine how to identify HOW MANY columns exist in row when determining proper field width
      if (this.isDefaultWidthException()) {
        return 'inherit';
      } else {
        return `${Defaultwidth}px`;
      }
    } else if (fieldType && (fieldWidthDefined < Defaultwidth || !fieldWidthDefined)) {
      //accessing the default width for ecah type
      Defaultwidth = (defaultminWidth as unknown)[fieldType];
      return `${Defaultwidth}px`;
    } else {
      return dynamicWidthValue?.fieldWidth;
    }
  }

  /**
   * Exception list for default width sizes for use in columns
   * @returns true if control should be an exception
   */
  public isDefaultWidthException(): boolean {
    switch (this.fieldData.fieldType) {
      case BaseFieldTypes.Comments:
      case BaseFieldTypes.TextSingle:
      case BaseFieldTypes.WordProcessing:
      case BaseFieldTypes.YesNoUnknownBlank:
        return true;
      default:
        return false;
    }
  }
}
