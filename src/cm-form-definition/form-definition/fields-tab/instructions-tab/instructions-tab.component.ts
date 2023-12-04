import { ChangeDetectorRef, Component, OnInit, Input } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';

import { Utilities } from 'src/cm-core/classes/utilities';

@Component({
  selector: 'cm-app-instructions-tab',
  templateUrl: './instructions-tab.component.html',
  styleUrls: ['./instructions-tab.component.scss'],
})
export class InstructionsTabComponent implements OnInit {
  private maxlen: number = 32500;

  public charCounter: string = `0/${this.maxlen} characters`;
  @Input() definitionGridData: FormGroup;
  constructor(protected modalService: BsModalService, public cdRef: ChangeDetectorRef) {}

  ngOnInit(): void {}

  checkSpelling() {
    Utilities.refreshKeyotiControls();
  }
  updateCharCount($event) {
    this.charCounter = $event;
  }
}
