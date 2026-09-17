import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';

@Component({
  standalone: false,
  selector: 'cm-staticdropdown',
  templateUrl: './staticdropdown.component.html',
  styleUrls: ['./staticdropdown.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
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
  @Output() dropdownValueChanged = new EventEmitter();

  public onselectdropdownOption(event) {
    this.dropdownValueChanged.emit(event);
  }
}
