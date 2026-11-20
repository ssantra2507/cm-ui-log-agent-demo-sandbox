import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  Output,
  ViewChild,
  ViewEncapsulation,
} from '@angular/core';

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

  /**
   * AB#1808881: `sympl-dropdown` mutates its own `value` Prop directly the instant the user picks an
   * option (its own internal click handling), bypassing `(symplvalue)`/`[value]` entirely. If a caller
   * later needs to programmatically revert a choice the user already made (e.g. a confirm-before-commit
   * flow where `value` never actually changed on the Angular side, so the normal `[value]="value"`
   * binding is a no-op from change-detection's own perspective and never re-fires), `forceValue` writes
   * the native element's property directly — a plain JS property assignment still triggers the Stencil
   * component's own re-render regardless of how it was set, so this resyncs it in one step with no
   * intermediate value and no visible flicker.
   */
  @ViewChild('dropdown', { static: true }) private dropdownRef!: ElementRef<HTMLElement & { value: unknown }>;

  public onselectdropdownOption(event) {
    this.dropdownValueChanged.emit(event);
  }

  public forceValue(value: string | number): void {
    this.value = value;
    this.dropdownRef.nativeElement.value = value;
  }
}
