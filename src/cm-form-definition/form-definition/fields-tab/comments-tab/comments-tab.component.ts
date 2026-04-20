import { Component, Input, OnInit } from '@angular/core';
import { FormGroup } from '@angular/forms';

@Component({
  standalone: false,
  selector: 'cm-app-comments-tab',
  templateUrl: './comments-tab.component.html',
  styleUrls: ['./comments-tab.component.scss'],
})
export class CommentsTabComponent implements OnInit {
  @Input() definitionGridData: FormGroup;

  ngOnInit(): void {}
}
