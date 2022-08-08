import { Injectable } from '@angular/core';
import { HomeService } from 'projects/cm-midas-api';

/** injectable definition, provided in root */
@Injectable({
  providedIn: 'root',
})
/** Report Service Class Definition.  This is used to access REST services for Report related
 * needs like getting report lists or report configuration detail
 */
export class ReportService {
  /** constructor method for the Report Service
   * @param apiHomeService Home Service
   */
  constructor(private apiHomeService: HomeService) {}
}
