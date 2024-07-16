import { Injectable, OnDestroy } from '@angular/core';
import { SubSink } from 'subsink';

@Injectable()
export class CleanUpComponent implements OnDestroy {
  /**intialize subsink */
  protected subSink = new SubSink();
  /**calling unsubscribing on subsink */
  ngOnDestroy(): void {
    this.subSink.unsubscribe();
  }
}
