import { ChangeDetectionStrategy, Component, CUSTOM_ELEMENTS_SCHEMA, ElementRef, ViewChild } from '@angular/core';
import { ToastConfig } from '@symplr-ux/alloy-components';

@Component({
  selector: 'cm-app-toast',
  standalone: true,
  imports: [],
  templateUrl: './toast.component.html',
  styleUrl: './toast.component.scss',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ToastComponent {
  constructor() {}

  // eslint-disable-next-line no-undef
  @ViewChild('toastElement') toastyValue: ElementRef<HTMLSymplToastElement>;

  openToast(toasts: ToastConfig) {
    this.toastyValue.nativeElement.position = 'top-right';
    this.toastyValue.nativeElement.show(toasts);
  }
}
