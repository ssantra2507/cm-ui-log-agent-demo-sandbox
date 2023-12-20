import { ChangeDetectorRef, Component, Input } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';

@Component({
  selector: 'cm-app-line-tab',
  templateUrl: './line-tab.component.html',
  styleUrls: ['./line-tab.component.scss'],
})
export class LineTabComponent {
  colorOptions = [
    '',
    'AQUA',
    'BLACK',
    'BLUE',
    'FUCHSIA',
    'GRAY',
    'GREEN',
    'LIME',
    'MAROON',
    'NAVY',
    'OLIVE',
    'PURPLE',
    'RED',
    'SILVER',
    'TEAL',
    'WHITE',
    'YELLOW',
  ];
  widthOptions = ['', '100%', '25%', '50%', '75%'];
  alignOptions = ['', 'CENTER', 'LEFT', 'RIGHT'];

  constructor(protected modalService: BsModalService, private cdRef: ChangeDetectorRef) {}

  @Input() definitionGridData: FormGroup;
}
