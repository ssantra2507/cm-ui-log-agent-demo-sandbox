import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { Utilities } from 'src/cm-core/classes/utilities';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { BsModalService } from 'ngx-bootstrap/modal';
import { PatReg } from 'src/cm-model/public-api';

/** Component declarator for the Registration Work component */
@Component({
  standalone: false,
  selector: 'cm-rg-work',
  templateUrl: './work.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./work.component.scss'],
})
/** Export class for the Registration Work component */
export class RGWorkComponent extends MidasTabComponent<PatReg> implements OnInit {
  /** utils set of shared, commonly used functions */
  utils = new Utilities();
  /** Invalid Email check */
  invalidEmail = false;
  /** Invalid Zipcode check */
  invalidZip = false;

  /**
   * Creates an instance of rgwork component.
   */
  constructor(protected modalService: BsModalService) {
    super(modalService);
  }

  /**
   * Initialization Function
   */
  ngOnInit() {
    this.checkForValidEmail();
    this.checkForValidZip();
  }

  /** checks if email address is valid */
  checkForValidEmail() {
    this.invalidEmail = this.theForm.get('WorkEmail').invalid;
  }

  /** checks if zip code is valid */
  checkForValidZip() {
    this.invalidZip = this.theForm.get('WorkZIP').invalid;
  }

  /** changes the state name value to the abbreviated state name to match .net */
  stateChanged() {
    const oldState = this.theForm.get('WorkState').value;
    if (oldState.Code === oldState.Name) {
      return;
    }
    this.theForm.get('WorkState').setValue({ OID: oldState.OID, Code: oldState.Code, Name: oldState.Code });
  }
}
