import { ChangeDetectorRef, Component, Input, OnChanges, OnInit, SimpleChanges } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { FocusCriteriaDefnCriteria } from 'projects/cm-midas-api';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';

@Component({
  selector: 'cm-app-fields-tab',
  templateUrl: './fields-tab.component.html',
  styleUrls: ['./fields-tab.component.scss'],
})
export class FieldsTabComponent
  extends MidasTabPushComponent<FocusCriteriaDefnCriteria[]>
  implements OnInit, OnChanges
{
  @Input() fieldsTabData;
  @Input() displayDeactivatedItems;

  columns = ['Field Name', 'Response Type', 'Active', 'Mandatory', 'Member Of'];
  selectedFields;
  fieldsData;

  constructor(protected modalService: BsModalService, public cdRef: ChangeDetectorRef) {
    super(modalService, cdRef);
  }

  ngOnInit(): void {}

  ngOnChanges(changes: SimpleChanges): void {
    if (
      (changes.fieldsTabData || changes.displayDeactivatedItems) &&
      this.fieldsTabData &&
      this.displayDeactivatedItems !== undefined
    ) {
      this.fieldsData = this.fieldsTabData.filter((x: FocusCriteriaDefnCriteria) =>
        Boolean(this.displayDeactivatedItems || x.Active)
      );
      this.selectedFields = this.fieldsData[0];
    }
  }
}
