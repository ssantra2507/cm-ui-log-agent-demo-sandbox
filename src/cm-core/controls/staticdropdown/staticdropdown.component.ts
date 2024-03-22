import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, forwardRef } from '@angular/core';

@Component({
  selector: 'cm-staticdropdown',
  templateUrl: './staticdropdown.component.html',
  styleUrls: ['./staticdropdown.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StaticdropdownComponent {
  @Input() className: string;
  @Input() labelName: string;
  @Input() optionList: any[];
  @Input() value: any;
  @Input() Isdisabled: boolean = false;
  @Input() showClear: boolean = false;
  @Input() searchable: boolean = false;
  @Output() onValueChanged = new EventEmitter();

  public onselectdropdownOption(event) {
    this.onValueChanged.emit(event);
  }
}
