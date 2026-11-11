import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { HelpService } from 'src/cm-help/service/help.service';

/** class declarator for FieldRulesMessageComponent */
@Component({
  standalone: false,
  selector: 'cm-core-fieldRulesMessage',
  templateUrl: './fieldrulesmessage.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./fieldrulesmessage.component.scss'],
})

/** class declarator for FieldRulesMessageComponent */
export class FieldRulesMessageComponent implements OnInit {
  /** the title of the form */
  title = '';
  /** detailText is the text that shows in the modal dialog */
  detailText = '';
  /** Safe Html data */
  data: SafeHtml;
  /** constructor method for the message dialog
   * @param modalRef is the NGX Bootstrap Modal dialog object
   * @param helpService is the instance of Help Service.
   */
  subTitle='';
  constructor(public modalRef: BsModalRef, private helpService: HelpService, private sanitizer: DomSanitizer) {}

  /** ngOnInit method for FieldRulesMessageComponent */
  ngOnInit() {
    this.data = this.sanitizer.bypassSecurityTrustHtml(this.detailText);
  }
  /** close - closes the form without saving  */
  close() {
    this.modalRef.hide();
  }

  /** Loads Help Documentation */
  loadHelpDocument() {
    this.helpService.loadHelpDocument('');
  }
}
