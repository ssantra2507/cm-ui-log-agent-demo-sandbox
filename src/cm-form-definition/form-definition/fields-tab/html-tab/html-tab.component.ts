import { ChangeDetectorRef, Component, Input, OnInit } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { Utilities } from 'src/cm-core/classes/utilities';

@Component({
  selector: 'cm-app-html-tab',
  templateUrl: './html-tab.component.html',
  styleUrls: ['./html-tab.component.scss'],
})
export class HtmlTabComponent implements OnInit {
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
