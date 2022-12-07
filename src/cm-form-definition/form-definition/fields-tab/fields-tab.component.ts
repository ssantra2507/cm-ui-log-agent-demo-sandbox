import { Component, Input, OnInit, OnChanges, SimpleChanges } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { UserFormDefnRule } from 'projects/cm-midas-api';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';

@Component({
  selector: 'cm-app-fields-tab',
  templateUrl: './fields-tab.component.html',
  styleUrls: ['./fields-tab.component.scss'],
})
export class FieldsTabComponent extends MidasTabComponent<UserFormDefnRule[]> implements OnInit, OnChanges {
  @Input() fieldsTabData;

  columns = ['Field Name', 'Response Type', 'Active', 'Mandatory', 'Member Of'];
  selectedFields;
  fieldsData;

  constructor(protected modalService: BsModalService) {
    super(modalService);
  }

  ngOnInit(): void {}

  ngOnChanges(changes: SimpleChanges): void {
    if (changes.fieldsTabData && this.fieldsTabData) {
      this.fieldsData = this.fieldsTabData;
      this.selectedFields = this.fieldsData[0];
    }
  }
}
