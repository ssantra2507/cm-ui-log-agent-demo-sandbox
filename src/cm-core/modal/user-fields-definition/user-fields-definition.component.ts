import { Component, OnInit } from '@angular/core';
import { MidasFunctions } from 'projects/cm-midas-api';
import { FocusService } from '../../../cm-services/core/focus.service';

@Component({
  selector: 'cm-app-user-fields-definition',
  templateUrl: './user-fields-definition.component.html',
  styleUrls: ['./user-fields-definition.component.scss'],
})
export class UserFieldsDefinitionComponent implements OnInit {
  title = 'User Fields Definition';
  functioncode: MidasFunctions;
  public userFieldItems = [];

  /** class constructor
   * @param helpService
   * @param focusService
   * @param modelRef
   */

  constructor(
    private focusService: FocusService,
  ) {}

  ngOnInit(): void {
    this.focusService.getUserFieldDefinitionList()
      .subscribe(response => this.userFieldItems = response.UserFieldItems);
    }
}
