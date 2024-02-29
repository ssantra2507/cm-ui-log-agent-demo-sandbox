import { ChangeDetectorRef, Component, OnInit, Input, OnDestroy } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';

import { Utilities } from 'src/cm-core/classes/utilities';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { SubSink } from 'subsink';

@Component({
  selector: 'cm-app-instructions-tab',
  templateUrl: './instructions-tab.component.html',
  styleUrls: ['./instructions-tab.component.scss'],
})
export class InstructionsTabComponent implements OnInit, OnDestroy {
  private maxlen: number = 32500;
  private subSink = new SubSink();
  public charCounter: string = `0/${this.maxlen} characters`;
  @Input() definitionGridData: FormGroup;
  constructor(
    protected modalService: BsModalService,
    public cdRef: ChangeDetectorRef,
    private fieldTabService: FieldTabService,
    private commonProperties: CommonPropertiesService
  ) {}

  ngOnInit(): void {}

  checkSpelling() {
    Utilities.refreshKeyotiControls();
  }
  updateCharCount($event) {
    this.charCounter = $event;
  }
  public onChange(status, comment: boolean = false) {
    const checkform = this.fieldTabService?.customizeFormValidate(this.definitionGridData);
    checkform.removeControl('CriteriaInstructions');
    if (comment) {
      this.subSink.sink = this.commonProperties?.inlineError?.subscribe((data) => {
        this.fieldTabService?.validateAddrow(status, true, checkform, data);
      });
    }
  }
  ngOnDestroy(): void {
    this.subSink.unsubscribe();
  }
}
