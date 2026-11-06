import { Component, OnInit, SecurityContext, ChangeDetectionStrategy } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { BsModalRef } from 'ngx-bootstrap/modal';

/** component declarator for the special instructions component
 * This component modal can be used to pop up the simple menu content from the worklist
 */
@Component({
  standalone: false,
  // eslint-disable-next-line @angular-eslint/component-selector
  selector: 'specialinstructions',
  templateUrl: './specialinstructions.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./specialinstructions.component.scss'],
})

/** Export class for special instructions component */
export class SpecialinstructionsComponent implements OnInit {
  /** the title of the page from the worklist */
  title = '';
  /** modal title prefix */
  titlePrefix = '';
  /** formclosed is set whenever the form is hidden through normal means. */
  formclosed = null;
  /** content of the modal main text area */
  textContent = '';

  /** Constructor for special instructions component
   * @param modalRef - The reference object for modals to pull content from the Component within it
   */
  constructor(public modalRef: BsModalRef, private sanitizer: DomSanitizer) {}

  /** ngOnInit - Initialize current instance */
  ngOnInit() {}

  /** closes the form */
  close() {
    this.formclosed = true;
    this.modalRef.hide();
  }
  public sanitizeHTML(data) {
    return this.sanitizer.sanitize(SecurityContext?.HTML, data);
  }
}
