import { Component, Input, ViewEncapsulation, ChangeDetectionStrategy } from '@angular/core';
import { Router } from '@angular/router';
import { ISymplrBreadCrumb } from 'src/cm-model/breadCrumb.model';

@Component({
  standalone: false,
  selector: 'cm-app-bread-crumb',
  templateUrl: './bread-crumb.component.html',
  styleUrls: ['./bread-crumb.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  encapsulation: ViewEncapsulation.None,
})
export class BreadCrumbComponent {
  @Input() breadCrumbData: ISymplrBreadCrumb[];

  constructor(private router: Router) {}

  onSelect(event) {
    if (event?.detail !== '') this.router.navigate([event.detail]);
  }
}
