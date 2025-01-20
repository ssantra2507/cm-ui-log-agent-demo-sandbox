import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, Input, Output } from '@angular/core';
import { Observable } from 'rxjs';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

@Component({
  selector: 'cm-app-footer',
  standalone: true,
  imports: [CommonModule, CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './footer.component.html',
  styleUrl: './footer.component.scss'
})
export class FooterComponent {
  @Input() isInquiry: boolean;
  @Input() disabledStatus: boolean = false;
  @Input() cptCopyright$!: Observable<string>;
  @Output() saveCallback = new EventEmitter<Boolean>();

  @Output() cancelCallback = new EventEmitter();

  public saveForm(action: boolean) {
    this.saveCallback.emit(action);
  }

  public cancelForm() {
    this.cancelCallback.emit();
  }
}