import { Component, OnDestroy } from '@angular/core';
import { FieldType } from '@ngx-formly/core';
import { ExtendedFormlyFieldConfig, FieldData } from 'src/cm-services/core/rules.service';
import { SubSink } from 'subsink';

/** Component declaration */
@Component({
  selector: 'cm-formly-base-control',
  template: '',
})
export class FormlyBaseComponent extends FieldType<ExtendedFormlyFieldConfig> implements OnDestroy {
  protected subSink = new SubSink();

  ngOnDestroy() {
    this.subSink.unsubscribe();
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
   * Determines whether to update field on
   */
  public onChange(): void {
    if (this.fieldData?.onChange) {
      this.fieldData.onChange(this.field.key);
    }
  }
}
