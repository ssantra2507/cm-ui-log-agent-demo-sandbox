import { ChangeDetectorRef, Component, Input, OnChanges, OnInit, SimpleChanges, ViewChild } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { UserFormDefnRule } from 'projects/cm-midas-api';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { Table } from 'primeng/table';

@Component({
  selector: 'cm-app-rules-tab',
  templateUrl: './rules-tab.component.html',
  styleUrls: ['./rules-tab.component.scss'],
})
export class RulesTabComponent extends MidasTabPushComponent<UserFormDefnRule[]> implements OnInit, OnChanges {
  @Input() theModel;
  @Input() displayDeactivatedItems;
  @ViewChild('rules') rulesTableWrapper: Table;
  columns = ['Apply Rule', 'Rule Name', 'Active ', 'Apply Always'];
  selectedRule;
  rulesData;

  constructor(protected modalService: BsModalService, public cdRef: ChangeDetectorRef) {
    super(modalService, cdRef);
  }

  ngOnInit(): void {}

  ngOnChanges(changes: SimpleChanges): void {
    if (
      (changes.theModel || changes.displayDeactivatedItems) &&
      this.theModel &&
      this.displayDeactivatedItems !== undefined
    ) {
      this.rulesData = Utilities.filterArrayWithFlag(this.theModel, this.displayDeactivatedItems, 'Active');
      this.selectedRule = this.rulesData[0];
    }
  }
  public getTableHeight(): string {
    return (this.rulesTableWrapper?.el?.nativeElement?.parentElement?.clientHeight ?? 270) - 20 + 'px';
  }
}
