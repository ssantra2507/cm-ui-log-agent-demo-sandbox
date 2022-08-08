import { Injectable, SecurityContext } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { HelpService as ApiHelpService, MidasPlusProduct } from 'projects/cm-midas-api';
import { AuthenticationService } from 'src/cm-services/public-api';
import { Observable } from 'rxjs';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';

/** injectable declaration for the Help service */
@Injectable({
  providedIn: 'root',
})

/** Desktop Icon Service to display icon to launch .net application on windows platform. */
export class HelpService extends CleanUpComponent {
  /** Help Documentation is on the Server on which Care Management Legacy Application will be installed. This is the base URL of the Server: For ex 'http://WEBDEV2/MidasWeb/DEVSRV2017/DEV10J2/help' */

  /** Help Service Constructor */
  constructor(
    private apiHelpService: ApiHelpService,
    private sanitizer: DomSanitizer,
    private authenticationService: AuthenticationService
  ) {
    super();
  }

  /** getFieldHelp will return the Help Documentation Context and Topic for a given Function and Form Name
   * @param functionName is the function Name on the Form, ex. Patient Explorer or Patient Lookup or Risk Event Entry
   * @param formName is the form Name, ex. PatExplorer or PatientLookup or RiskMgnt
   * @param productName is the MidasPlus Product Name. ex.CareMgmt or Seeker
   * @return JSON Data from the /FieldHelpGet (SEE SWAGGER DOCUMENTATION).
   * We need Context and Topic from the JSON response.
   */
  private helpDocBaseURL = this.apiHelpService?.configuration?.basePath + '/help/index.htm';

  public getFieldHelp(functionName: string, formName: string, product: MidasPlusProduct) {
    return this.apiHelpService.getFieldHelp(product, functionName, formName);
  }
  /** getTopicMapID will return the  Map ID for a given Topic Name
   * by reading and parsing the CareMgmt.h file provided by the Help Documentation team. This file exists under Help Folder
   * @param topicName is the topic received from getFieldAPI response. For ex: PatientExplorer_PatExplorer
   * This wll be Concatenation of FunctionName_FormName. In the above ex, PatientExplorer is Function Name and PatExplorer is the Form Name
   * @return MapID which is a number.
   */
  public getTopicMapID(topicName: string): Observable<number> {
    return this.apiHelpService.getTopicMapID(topicName);
  }
  /**This method will navigate the Users to the Help Documentaion
   *based on the Topic and MapID provided by the Help documentation team
   * @param topic is the topic received from getFieldAPI response. For ex: PatientExplorer_PatExplorer
   * This wll be Concatenation of FunctionName_FormName
   * 'noreferrer' parameter is used in windown.open to avoid freezing up of Angular Application after navigating to Help URL
   * Angular app is freezing as it is opening the help Window in the same process.
   * Please refer the link for the explanation (https://developer.mozilla.org/en-US/docs/Web/API/Window/open#Window_features)
   * */
  public navigatetoHelpDoc(topic: string): void {
    if (topic) {
      this.subSink.sink = this.getTopicMapID(topic).subscribe((response) => {
        if (response) {
          window.open(
            this.sanitizer.sanitize(SecurityContext.URL, `${this.helpDocBaseURL}?rhmapno=${response}`),
            '_blank',
            'noreferrer'
          );
        }
      });
    } else {
      window.open(this.sanitizer.sanitize(SecurityContext.URL, this.helpDocBaseURL), '_blank', 'noreferrer');
    }
  }
  /** This Method will do two things
   * 1) Get the fieldHelp for a given Function and Form and the return response will include Context and Topic
   * 2) Based on the Context and Topic received, will navigate to the help documentation
   * @param functionaName is the Function Name. ex Patient Explorer or Risk Event Entry etc
   * @param formName is the Form Name. ex, PatExplorer or RiskMgmt or PatientLookup etc
   * @param product is the MidasPlusProduct
   */
  public loadHelpDocument(functionName: string, formName: string, product: MidasPlusProduct): void {
    if (functionName && formName) {
      this.subSink.sink = this.getFieldHelp(functionName, formName, product).subscribe((response) => {
        if (response?.OID > 0 && response?.Topic) {
          this.navigatetoHelpDoc(response.Topic);
        } else {
          window.open(this.sanitizer.sanitize(SecurityContext.URL, this.helpDocBaseURL), '_blank', 'noreferrer');
        }
      });
    } else {
      window.open(this.sanitizer.sanitize(SecurityContext.URL, this.helpDocBaseURL), '_blank', 'noreferrer');
    }
  }
}
