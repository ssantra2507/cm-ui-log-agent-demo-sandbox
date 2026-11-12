import { AfterViewInit, ChangeDetectorRef, Component, ChangeDetectionStrategy } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { MidasTabComponent } from './tab-component';

@Component({
  standalone: false,
  changeDetection: ChangeDetectionStrategy.Eager,
  template: '',
})
export abstract class MidasTabPushComponent<T> extends MidasTabComponent<T> implements AfterViewInit {
  constructor(modalService: BsModalService, public cdRef: ChangeDetectorRef) {
    super(modalService);
  }
  ngAfterViewInit(): void {
    this.cdRef.detectChanges();
  }

  public detectChanges(): void {
    this.cdRef.detectChanges();
  }
}
