import { ChangeDetectorRef, Component, Input, OnChanges, OnInit, SimpleChanges } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';

@Component({
  selector: 'cm-app-forms-tab',
  templateUrl: './forms-tab.component.html',
  styleUrls: ['./forms-tab.component.scss'],
})
export class FormsTabComponent extends MidasTabPushComponent<number> implements OnInit, OnChanges {
  @Input() defaultPromptWidth;
  promtWidth: number = 0;

  constructor(protected modalService: BsModalService, public cdRef: ChangeDetectorRef) {
    super(modalService, cdRef);
  }

  ngOnInit(): void {}

  ngOnChanges(changes: SimpleChanges): void {
    if (changes.defaultPromptWidth && this.defaultPromptWidth !== undefined) {
      this.promtWidth = this.defaultPromptWidth;
    }
  }
}
