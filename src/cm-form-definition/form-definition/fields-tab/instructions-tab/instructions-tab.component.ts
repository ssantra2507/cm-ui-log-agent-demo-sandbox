import { ChangeDetectorRef, Component, OnInit, Input, OnDestroy, ChangeDetectionStrategy } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';

import { Utilities } from 'src/cm-core/classes/utilities';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { SubSink } from 'subsink';
import { InstructionsTabTestIds } from './instructions-tab.testids';

@Component({
  standalone: false,
  selector: 'cm-app-instructions-tab',
  templateUrl: './instructions-tab.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./instructions-tab.component.scss'],
})
export class InstructionsTabComponent implements OnInit, OnDestroy {
  readonly testIds: Readonly<Record<string, string>> = InstructionsTabTestIds;


  private maxlen: number = 32500;
  private subSink = new SubSink();
  public charCounter: string = `0/${this.maxlen} characters`;
  @Input() definitionGridData: FormGroup;
  constructor(
    protected modalService: BsModalService,
    private cdRef: ChangeDetectorRef,
    public fieldTabService: FieldTabService,
    private commonProperties: CommonPropertiesService
  ) {}

  ngOnInit(): void {}

  checkSpelling() {
    Utilities.refreshKeyotiControls();
  }
  updateCharCount($event) {
    this.charCounter = $event;
  }
  public onChange() {
    const checkform = this.fieldTabService?.customizeFormValidate(this.definitionGridData);
    checkform.removeControl('CriteriaInstructions');

    this.subSink.sink = this.commonProperties?.inlineError?.subscribe((data) => {
      this.fieldTabService?.validateAddrow(checkform, data);
    });
  }
  ngOnDestroy(): void {
    this.subSink.unsubscribe();
  }
}
