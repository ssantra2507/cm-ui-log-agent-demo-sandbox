import { Component, Input, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { CommentsTabTestIds } from './comments-tab.testids';

@Component({
  standalone: false,
  selector: 'cm-app-comments-tab',
  templateUrl: './comments-tab.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./comments-tab.component.scss'],
})
export class CommentsTabComponent implements OnInit {
  readonly testIds: Readonly<Record<string, string>> = CommentsTabTestIds;


  @Input() definitionGridData: FormGroup;

  ngOnInit(): void {}
}
