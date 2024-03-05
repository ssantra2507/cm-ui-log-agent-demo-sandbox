import { ChangeDetectionStrategy, Component, Input, ViewEncapsulation } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { UiFaControlComponent } from 'src/cm-core/classes/ui-fa-control-component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { PatReg } from 'src/cm-model/public-api';
@Component({
  selector: 'cm-app-response-select-multiple',
  templateUrl: './response-select-multiple.component.html',
  styleUrls: ['./response-select-multiple.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResponseSelectMultipleComponent {
  @Input() responseTypeTitle;
  @Input() definitionGridData;
  displayOrderCollection = [];
  termsModel;
  columnHeader;
  selectedField;
  selectSubCriteria;
  emptyDictEntry = { SubCriteriaBeginWith: { OID: 0, Code: '', Name: '' } };
  actionTemplate = { SubCriteriaBeginWith: [''], SubCriteriaBeginWithName: [''] };
  constructor(protected modalService: BsModalService, protected uiControlComponentService: UIControlComponentService) {}
}
