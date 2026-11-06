import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { FieldType } from '@ngx-formly/core';
import { DomSanitizer } from '@angular/platform-browser';

/** Formly custom HTML component delaration */
@Component({
  standalone: false,
  selector: 'formly-field-custom-html',
  template:
    ' <div id="{{ this.field.id }}-html" style="white-space: normal; padding-top: 5px;" [innerHTML]="this.htmlCode"></div> ',
  changeDetection: ChangeDetectionStrategy.Eager,
  styles: [],
})

/** Export Class for FormlyTextComponent */
export class FormlyHtmlComponent extends FieldType implements OnInit {
  /** html code for component */
  htmlCode;

  /**
   * Creates an instance of formly html component.
   * @param sanitizer angular dom sanitizer
   */
  constructor(private sanitizer: DomSanitizer) {
    super();
  }

  /**
   * on init
   */
  ngOnInit() {
    this.htmlCode = this.sanitizer.bypassSecurityTrustHtml(this.field.defaultValue);
  }
}
