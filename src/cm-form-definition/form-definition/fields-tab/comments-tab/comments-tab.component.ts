import { Component, Input, OnInit } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { CommentsTabTestIds } from './comments-tab.testids';

@Component({
  standalone: false,
  selector: 'cm-app-comments-tab',
  templateUrl: './comments-tab.component.html',
  styleUrls: ['./comments-tab.component.scss'],
})
export class CommentsTabComponent implements OnInit {
  readonly testIds: Readonly<Record<string, string>> = CommentsTabTestIds;


  @Input() definitionGridData: FormGroup;

  ngOnInit(): void {}
}
