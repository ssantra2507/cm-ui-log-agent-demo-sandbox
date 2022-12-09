import { ChangeDetectorRef, Component, Input, OnChanges, OnInit, SimpleChanges } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { UserFormDefnRule } from 'projects/cm-midas-api';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';

@Component({
  selector: 'cm-app-rules-tab',
  templateUrl: './rules-tab.component.html',
  styleUrls: ['./rules-tab.component.scss'],
})
export class RulesTabComponent extends MidasTabPushComponent<UserFormDefnRule[]> implements OnInit, OnChanges {
  @Input() rulesTabData;
  @Input() displayDeactivatedItems;

  columns = ['Apply Rule', 'Rule Name', 'Active ', 'Apply Always'];
  selectedRule;
  rulesData;

  constructor(protected modalService: BsModalService, public cdRef: ChangeDetectorRef) {
    super(modalService, cdRef);
  }

  ngOnInit(): void {}

  ngOnChanges(changes: SimpleChanges): void {
    if (
      (changes.rulesTabData || changes.displayDeactivatedItems) &&
      this.rulesTabData &&
      this.displayDeactivatedItems !== undefined
    ) {
      this.rulesData = this.rulesTabData.filter((x: UserFormDefnRule) =>
        Boolean(this.displayDeactivatedItems || x.Active)
      );
      this.selectedRule = this.rulesData[0];
    }
  }
}
