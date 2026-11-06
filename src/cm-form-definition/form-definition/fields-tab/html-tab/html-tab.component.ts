import { Component, Input, OnDestroy, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { SubSink } from 'subsink';
import { HtmlTabTestIds } from './html-tab.testids';

@Component({
  standalone: false,
  selector: 'cm-app-html-tab',
  templateUrl: './html-tab.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./html-tab.component.scss'],
})
export class HtmlTabComponent implements OnInit, OnDestroy {
  readonly testIds: Readonly<Record<string, string>> = HtmlTabTestIds;


  private maxlen: number = 32500;

  public charCounter: string = `0/${this.maxlen} characters`;
  @Input() definitionGridData: FormGroup;
  private subSink = new SubSink();
  // eslint-disable-next-line no-undef
  constructor(public fieldTabService: FieldTabService, private commonProperties: CommonPropertiesService) {}
  ngOnInit(): void {}

  checkSpelling() {
    Utilities.refreshKeyotiControls();
  }
  updateCharCount($event) {
    this.charCounter = $event;
  }
  public onChange() {
    const checkform = this.fieldTabService?.customizeFormValidate(this.definitionGridData);
    checkform.removeControl('HTMLCode');

    this.subSink.sink = this.commonProperties?.inlineError?.subscribe((data) => {
      this.fieldTabService?.validateAddrow(checkform, data);
    });
  }
  ngOnDestroy(): void {
    this.subSink.unsubscribe();
  }
}
