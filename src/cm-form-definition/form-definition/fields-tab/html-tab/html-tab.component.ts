import { Component, Input, OnDestroy, OnInit } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { SubSink } from 'subsink';

@Component({
  selector: 'cm-app-html-tab',
  templateUrl: './html-tab.component.html',
  styleUrls: ['./html-tab.component.scss'],
})
export class HtmlTabComponent implements OnInit, OnDestroy {
  private maxlen: number = 32500;

  public charCounter: string = `0/${this.maxlen} characters`;
  @Input() definitionGridData: FormGroup;
  private subSink = new SubSink();
  // eslint-disable-next-line no-undef
  constructor(private fieldTabService: FieldTabService, private commonProperties: CommonPropertiesService) {}
  ngOnInit(): void {}

  checkSpelling() {
    Utilities.refreshKeyotiControls();
  }
  updateCharCount($event) {
    this.charCounter = $event;
  }
  public onChange(status, comment: boolean = false) {
    const checkform = this.fieldTabService?.customizeFormValidate(this.definitionGridData);
    checkform.removeControl('HTMLCode');
    if (comment) {
      this.subSink.sink = this.commonProperties?.inlineError?.subscribe((data) => {
        if (data && checkform.status === 'INVALID') {
          this.fieldTabService?.tabvalid.next(true);
        } else if (!data && checkform.status === 'INVALID') {
          this.fieldTabService?.tabvalid.next(true);
        } else if (data && checkform.status === 'VALID') {
          this.fieldTabService?.tabvalid.next(true);
        } else {
          this.fieldTabService?.tabvalid.next(false);
        }
      });
    }
  }
  ngOnDestroy(): void {
    this.subSink.unsubscribe();
  }
}
