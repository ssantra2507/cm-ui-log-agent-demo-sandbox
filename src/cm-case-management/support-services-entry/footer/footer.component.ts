// NOTE: a shared replacement now exists at src/cm-core/layout/form-footer (cm-form-footer). This copy is
// intentionally left in place; it will be migrated separately. Do not copy this file into a new module.

import { CUSTOM_ELEMENTS_SCHEMA, Component, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
export interface ISymplContextualMenuItem {
  Key: string;
  text: string;
}
export type menuOptions = Omit<ISymplContextualMenuItem, 'secondaryText'>[];

@Component({
  selector: 'cm-app-footer',
  standalone: true,
  imports: [CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './footer.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './footer.component.scss',
})
export class FooterComponent {
  @Input() isInquiry: boolean;
  @Input() disabledStatus: boolean = false;

  @Output() saveCallback = new EventEmitter<Boolean>();

  @Output() cancelCallback = new EventEmitter();

  menuOptions = [
    {
      key: 'Save & close',
      text: 'Save & close',
    },
    {
      key: 'Save & add new entry',
      text: 'Save & add new entry',
    },
  ];
  public getSelectedItem(event) {
    if (event.detail === 'Save & close') {
      this.saveForm(true);
    } else {
      this.saveForm(null);
    }
  }

  public saveForm(action: boolean) {
    this.saveCallback.emit(action);
  }

  public cancelForm() {
    this.cancelCallback.emit();
  }
}
