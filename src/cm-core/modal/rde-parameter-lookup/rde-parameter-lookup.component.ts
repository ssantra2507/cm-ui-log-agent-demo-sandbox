import { Component, OnInit } from '@angular/core';
import { DictTerm } from 'projects/cm-midas-api';
import { CMFunction } from 'src/cm-model/classes/care-management-functions';

@Component({
  selector: 'cm-app-openremotedataentryparameter',
  templateUrl: './rde-parameter-lookup.component.html',
  styleUrls: ['./rde-parameter-lookup.component.scss']
})
export class RdeParameterLookupComponent  implements OnInit {
  
  cmFunction: CMFunction;

  /**  Facility: Used as a search parameter  */
  remote: DictTerm = null;
  constructor() { }

  ngOnInit(): void {
  }

}
