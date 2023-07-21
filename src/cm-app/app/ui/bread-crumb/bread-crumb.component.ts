import { Component, Input, ViewEncapsulation } from '@angular/core';
import { Router } from '@angular/router';
import { ISymplrBreadCrumb } from 'src/cm-model/breadCrumb.model';

@Component({
  selector: 'cm-app-bread-crumb',
  templateUrl: './bread-crumb.component.html',
  styleUrls: ['./bread-crumb.component.scss'],
  encapsulation: ViewEncapsulation.None,
})
export class BreadCrumbComponent {
  @Input() breadCrumbData: ISymplrBreadCrumb[];

  constructor(private router: Router) {}

  onSelect(event) {
    if (event?.detail?.includes('?')) {
      let splittedRouteUrl: Array<String> = event?.detail?.split('?');
      this.router.navigate([decodeURIComponent(splittedRouteUrl[0] as string)], {
        queryParams: { definitionValue: splittedRouteUrl[1].split('=')[1] },
      });
    } else {
      this.router.navigate([event.detail]);
    }
  }
}
