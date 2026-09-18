import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, ViewEncapsulation } from '@angular/core';

@Component({
  standalone: false,
  selector: 'cm-staticdropdown',
  templateUrl: './staticdropdown.component.html',
  styleUrls: ['./staticdropdown.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
})
export class StaticdropdownComponent {
  @Input() Id: string;
  @Input() className: string;
  @Input() labelName: string;
  @Input() optionList: Array<[]>;
  @Input() value: string | number;
  @Input() Isdisabled: boolean = false;
  @Input() readonly: boolean = false;
  @Input() showClear: boolean = false;
  @Input() searchable: boolean = false;
  @Input() required: boolean = false;
  @Input() errorMessage: string;
  @Output() dropdownValueChanged = new EventEmitter();

  public onselectdropdownOption(event) {
    this.dropdownValueChanged.emit(event);
  }
}
