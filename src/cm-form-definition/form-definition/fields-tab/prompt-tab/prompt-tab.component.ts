import { ChangeDetectorRef, Component, Input, OnInit, OnChanges, SimpleChanges } from '@angular/core';
import { AbstractControl, FormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { constantSubTabs } from 'src/cm-core/classes/constant';
import { Utilities } from 'src/cm-core/classes/utilities';

@Component({
  selector: 'cm-app-prompt-tab',
  templateUrl: './prompt-tab.component.html',
  styleUrls: ['./prompt-tab.component.scss'],
})
export class PromptTabComponent implements OnInit, OnChanges {
  fieldsToShow = {
    alignment: true,
  };
  position = ['', 'Center', 'Left', 'Right'];
  private maxlen: number = 32500;

  public charCounter: string = `0/${this.maxlen} characters`;
  @Input() definitionGridData: FormGroup;
  constructor(protected modalService: BsModalService, public cdRef: ChangeDetectorRef) {}

  ngOnInit(): void {
    this.promptDisabled(this.definitionGridData?.value?.PromptIsBlank);
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes?.definitionGridData) {
      this.checkFieldsToShow();
    }
  }

  validationError(validate: AbstractControl) {
    return Utilities.validationError(validate);
  }

  checkSpelling() {
    Utilities.refreshKeyotiControls();
  }
  updateCharCount($event) {
    this.charCounter = $event;
  }
  promptDisabled($event) {
    if ($event) {
      this.definitionGridData?.get('PromptAlignment')?.get('Name')?.disable();
      this.definitionGridData?.get('DataEntryPrompt')?.disable();
      this.definitionGridData?.get('PromptID')?.disable();
    } else {
      this.definitionGridData?.get('PromptAlignment')?.get('Name')?.enable();
      this.definitionGridData?.get('DataEntryPrompt')?.enable();
      this.definitionGridData?.get('PromptID')?.enable();
    }
  }

  checkFieldsToShow() {
    this.fieldsToShow = {
      alignment: true,
    };
    if (
      [constantSubTabs.grid, constantSubTabs.tab].includes(this.definitionGridData?.value?.ResponseValidation?.Name)
    ) {
      this.fieldsToShow = { alignment: false };
    }
    this.cdRef.detectChanges();
  }
}
