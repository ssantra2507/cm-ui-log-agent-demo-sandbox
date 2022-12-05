import { Component, Input, OnInit } from '@angular/core';

@Component({
  selector: 'cm-app-forms-tab',
  templateUrl: './forms-tab.component.html',
  styleUrls: ['./forms-tab.component.scss']
})
export class FormsTabComponent implements OnInit {
  @Input() defaultPromptWidth;
  promtWidth:number;
  constructor() { }

  ngOnInit(): void {
    this.promtWidth=this.defaultPromptWidth;
  }

}
