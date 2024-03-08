import { ChangeDetectorRef, Component, Input, OnInit, ViewEncapsulation } from '@angular/core';
import { FormArray } from '@angular/forms';
import { isIOSDevice } from 'src/cm-core/classes/utilities';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';

@Component({
  selector: 'cm-app-response-radiogroup',
  templateUrl: './response-radiogroup.component.html',
  styleUrls: ['./response-radiogroup.component.scss'],
  encapsulation: ViewEncapsulation.None,
})
export class ResponseRadiogroupComponent implements OnInit {
  @Input() definitionGridData;

  protected isTabDevice: boolean = false;
  public radioGroupTab;
  public rowBasedContextList: Array<{}> = []; // This will hold conext menu items list based on row

  constructor(public cdRef: ChangeDetectorRef, private fieldTabService: FieldTabService) {
    this.isTabDevice = isIOSDevice();
  }

  ngOnInit(): void {
    this.radioGroupTab = this.definitionGridData.get('RadioGroups') as FormArray;
  }

  setDefaultMenuItems(definitionGridData) {
    this.rowBasedContextList = this.fieldTabService.setDefaultMenuItems(definitionGridData);
    this.cdRef?.detectChanges();
  }
}
