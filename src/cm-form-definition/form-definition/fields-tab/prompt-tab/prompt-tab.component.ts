import { ChangeDetectorRef, Component, OnChanges, OnInit, SimpleChanges } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { FocusCriteriaDefnCriteria } from 'projects/cm-midas-api';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';

@Component({
  selector: 'cm-app-prompt-tab',
  templateUrl: './prompt-tab.component.html',
  styleUrls: ['./prompt-tab.component.scss'],
})
export class PromptTabComponent extends MidasTabPushComponent<FocusCriteriaDefnCriteria> implements OnInit, OnChanges {
  fieldsToShow = {
    alignment: true
  };

  constructor(protected modalService: BsModalService, public cdRef: ChangeDetectorRef) {
    super(modalService, cdRef);
  }

  ngOnInit(): void {}

  ngOnChanges(changes: SimpleChanges): void {
    if (changes.theModel && this.theModel) {
      this.addControllerToGroup('promptText', this.theModel.DataEntryPrompt);
      this.addControllerToGroup('promptAlign', this.theModel.PromptAlignment?.Name);
      this.addControllerToGroup('promptNumber', this.theModel.PromptID);
      this.addControllerToGroup('promptEnabled', this.theModel.PromptIsBlank);
      this.checkFieldsToShow();
    }
  }

  checkFieldsToShow() {
    if(['TAB', 'GRID'].includes(this.theModel?.ResponseValidation?.Name)){
      this.fieldsToShow = {
        alignment : false
      }
    } else {
      this.fieldsToShow = {
        alignment : true
      }
    }
  }
}
