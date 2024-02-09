import { ChangeDetectorRef, Component, Input, OnInit } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { Dictionary } from 'projects/cm-midas-api';

@Component({
  selector: 'cm-app-label-tab',
  templateUrl: './label-tab.component.html',
  styleUrls: ['./label-tab.component.scss'],
})
export class LabelTabComponent implements OnInit {
  FunctionCode = Dictionary;
  constructor(
    protected modalService: BsModalService,
    private cdRef: ChangeDetectorRef,
    public formDefinitionService: FormDefinitionService,
    private fieldTabService: FieldTabService
  ) {}
  @Input() definitionGridData: FormGroup;
  ngOnInit() {}
}
