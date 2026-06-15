import { AfterViewInit, ChangeDetectorRef, Component } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { MidasTabComponent } from './tab-component';

@Component({
  standalone: false,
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
