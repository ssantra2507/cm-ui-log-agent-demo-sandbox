import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { LoaderService } from 'src/cm-services/core/loader.service';

/** component declaration */
@Component({
  standalone: false,
  // tslint:disable-next-line: component-selector
  selector: 'cm-app-progress-spinner',
  templateUrl: './progress-spinner.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./progress-spinner.component.scss'],
})

/** Export class for the progress spinner component. Used to show user the page is loading. */
export class ProgressSpinnerComponent implements OnInit {
  /** loading - boolean value indicating whether or not the page is loading */
  loading: boolean;

  /** Constructor for progress spinner
   * @param loaderService - The loader service, used to listen on whether or not there is an active HTTP request.
   */
  constructor(private loaderService: LoaderService) {
    this.loaderService.isLoading.subscribe((v) => {
      this.loading = v;
    });
  }

  /** Initialize current instance */
  ngOnInit() {}
}
