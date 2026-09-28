import { Injectable, SecurityContext, signal } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { HelpService as ApiHelpService, FieldHelp, MidasPlusProduct } from 'projects/cm-midas-api';
import { AuthenticationService } from 'src/cm-services/public-api';
import { BehaviorSubject, Observable } from 'rxjs';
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

  public routeNo = new BehaviorSubject<String>(null);

  public qualityInquiry = signal<Boolean>(false);


  /** getTopicMapID will return the  Map ID for a given Topic Name
   * by reading and parsing the CareMgmt.h file provided by the Help Documentation team. This file exists under Help Folder
   * @param topicName is the topic Name. For ex: PatientExplorer_PatExplorer
   * This wll be Concatenation of FunctionName_FormName. In the above ex, PatientExplorer is Function Name and PatExplorer is the Form Name
   * @return TopicID which is a number.
   */
  public getTopicMapID(topicName: string): Observable<number> {
    return this.apiHelpService.getTopicMapID(topicName);
  }

  public getTopicMapIDMultiple(functionName: string, formName: string, product: MidasPlusProduct): Observable<FieldHelp> {
    return this.apiHelpService.getFieldHelp(product, functionName, formName);
  }


  /**This method will navigate the Users to the Help Documentaion
   *based on the Topic and MapID provided by the Help documentation team
   * @param topic is the topic Name in the CareMgmt.h file For ex: PatientExplorer_PatExplorer
   * This wll be Concatenation of FunctionName_FormName
   * 'noreferrer' parameter is used in windown.open to avoid freezing up of Angular Application after navigating to Help URL
   * Angular app is freezing as it is opening the help Window in the same process.
   * Please refer the link for the explanation (https://developer.mozilla.org/en-US/docs/Web/API/Window/open#Window_features)
   * */
  public navigatetoHelpDoc(topic: string): void {
    if (topic) {
      this.getTopicMapID(topic).subscribe((response) => {
        let anchor = document.getElementById('h_link') as HTMLAnchorElement;
        if (anchor) {
          anchor.href = this.sanitizer.sanitize(
            SecurityContext.URL,
            response
              ? `${this.helpDocBaseURL}#cshid=${response}`
              : this.helpDocBaseURL
          );
          setTimeout(() => {
            anchor.click();
          });
        }
      });
    } else {
      window.open(this.sanitizer.sanitize(SecurityContext.URL, this.helpDocBaseURL), '_blank', 'noreferrer');
    }
  }

  public navigateHelpDocMultiple(functionName: string, formName: string, product: MidasPlusProduct): void {
    if (functionName) {
      this.getTopicMapIDMultiple(functionName, formName, product).subscribe((response) => {
        if (response) {
          let anchor = document.getElementById('h_link') as HTMLAnchorElement;
          if (anchor) {
            anchor.href = this.sanitizer.sanitize(SecurityContext.URL, `${this.helpDocBaseURL}#cshid=${response}`);
            setTimeout(() => {
              anchor.click();
            });
          }
        }
      });
    } else {
      window.open(this.sanitizer.sanitize(SecurityContext.URL, this.helpDocBaseURL), '_blank', 'noreferrer');
    }
  }

  /** Method to navigate to the Help Documentation for a given topic Name
   * @param topicName is the Topic Name from CareMgmt.h file. This file is under wwwroot\help folder in the Web API Project
   * For ex In a line in the CareMgmt.h file #define RiskEvent_RiskMgmt 19, RiskEvent_RiskMgmt indicates the topic name for a Risk Event entry
   *  and the numeric value 19 represents the TopicID which will be passed as rhmapno parameter to the help index.html file in the helpdocbaseurl
   */
  public loadHelpDocument(topicName: string): void {
    this.navigatetoHelpDoc(topicName);
  }

  public getFieldHelp(functionName: string, formName: string, product: MidasPlusProduct): void {
    this.navigateHelpDocMultiple(functionName, formName, product);
  }

  public getQualityMngtEntry(qualityInquiryValue: boolean) {
    this.qualityInquiry.set(qualityInquiryValue);
  }
}
