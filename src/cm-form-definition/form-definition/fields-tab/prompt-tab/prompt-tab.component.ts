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
  constructor(protected modalService: BsModalService, public cdRef: ChangeDetectorRef) {
    super(modalService, cdRef);
  }

  ngOnInit(): void {}

  ngOnChanges(changes: SimpleChanges): void {
    if (changes.theModel && this.theModel) {
      this.addControlerToGroup('promptText', this.theModel.DataEntryPrompt);
      this.addControlerToGroup('promptAlign', this.theModel.PromptAlignment?.Name);
      this.addControlerToGroup('promptNumber', this.theModel.PromptID);
      this.addControlerToGroup('promptEnabled', this.theModel.PromptIsBlank);
    }
  }
}
