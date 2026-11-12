import {
  AfterViewInit,
  CUSTOM_ELEMENTS_SCHEMA,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  Output,
  ViewChild,
  ChangeDetectionStrategy
} from '@angular/core';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

@Component({
  selector: 'hcm-payers-list',
  standalone: true,
  imports: [CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './payers-list.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './payers-list.component.scss',
})
export class HCMPayersListComponent implements AfterViewInit {
  @Input() isInquiryMode: boolean = false;
  @Input() payers = [];
  @Input() selectedIndex = 0;
  @ViewChild('symplList') private symplList: ElementRef<HTMLElement>;

  @Output() selectedPayer = new EventEmitter();

  ngAfterViewInit(): void {
    setTimeout(() => {
      let selected = this.symplList.nativeElement?.querySelectorAll('sympl-list-item')[this.selectedIndex]
        ?.firstChild as HTMLElement;
      if (selected) {
        selected.classList.add('sympl-list-item--selected');
        selected.ariaSelected = 'true';
      }
    }, 150);
  }

  public openPayerModal(index = -1) {
    if (this.selectedIndex !== index) this.selectedPayer.emit(index);
  }
}
