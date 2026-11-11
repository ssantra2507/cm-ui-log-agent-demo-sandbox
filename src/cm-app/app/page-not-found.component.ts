import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { pageNotFound } from 'src/cm-core/classes/constant';

/** PageNotFound component to show when user requests a file or asset which is either Forbidden or not available
 * This is to fix the DAST Security Scan issue reported in the earlier scan
 * Hidden Directory Detected:
 * OWASP recommends "Issue a 404- Not found status code for a 403-Forbidden resource
 */
@Component({
  standalone: false,
  selector: 'page-not-found',
  templateUrl: './page-not-found.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./page-not-found.component.scss'],
})
/** PageNotFound component to show when user requests a file or asset which is either Forbidden or not available
 * This is to fix the DAST Security Scan issue
 * Hidden Directory Detected:
 * OWASP recommends "Issue a 404- Not found status code for a 403-Forbidden resource
 */
export class PageNotFoundComponent implements OnInit {
  readonly PAGENOTFOUND = pageNotFound;
  /** ngOnInit - initializes the form   */
  ngOnInit() {}
}
