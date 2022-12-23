import { ChangeDetectorRef, Component, OnInit, OnChanges, SimpleChanges } from '@angular/core';
import { FormControl } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { FocusCriteriaDefnCriteria } from 'projects/cm-midas-api';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';

@Component({
  selector: 'cm-app-instructions-tab',
  templateUrl: './instructions-tab.component.html',
  styleUrls: ['./instructions-tab.component.scss'],
})
export class InstructionsTabComponent
  extends MidasTabPushComponent<FocusCriteriaDefnCriteria>
  implements OnInit, OnChanges
{
  constructor(protected modalService: BsModalService, public cdRef: ChangeDetectorRef) {
    super(modalService, cdRef);
  }

  ngOnInit(): void {
    this.theForm.addControl('instruction', new FormControl(''));
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes.theModel && this.theModel) {
      this.addControllerToGroup('instruction', this.theModel.CriteriaInstructions);
    }
  }
}
