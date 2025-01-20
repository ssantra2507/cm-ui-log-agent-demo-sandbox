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
  styleUrl: './footer.component.scss',
})
export class FooterComponent {
  @Input() isInquiry: boolean;
  @Input() saveClicked: boolean = false;
  @Input() cptCopyright$!: Observable<string>;
  @Input() isNavigateToQR: boolean = false;
  @Input() functionCode: string;
  @Input() isLoading: boolean;
  @Output() saveCallback = new EventEmitter<Boolean>();

  @Output() cancelCallback = new EventEmitter();
  @Output() closeCallback = new EventEmitter();
  @Output() disableCopyQM = new EventEmitter();

  public saveForm(action: boolean) {
    this.saveCallback.emit(action);
  }

  public cancelForm() {
    this.cancelCallback.emit();
  }

  public closeForm() {
    this.closeCallback.emit();
  }

  public disableCopyQMBtn() {
    this.disableCopyQM.emit();
  }
}
