import { Component, CUSTOM_ELEMENTS_SCHEMA, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

@Component({
  selector: 'cm-comments-template-definition',
  templateUrl: './comments-template-definition.component.html',
  styleUrls: ['./comments-template-definition.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
})
export class CommentsTemplateDefinitionComponent implements OnInit {
  theForm: FormGroup;
  functionsArray: { Function: object; FunctionName: string }[] = [];
  reviewCommentArray: { ReviewComment: object; ReviewCommentName: string }[] = [];

  constructor(private fb: FormBuilder) {}

  ngOnInit(): void {
    this.theForm = this.fb.group({
      Code: [null, Validators.required],
      Description: [null, Validators.required],
      Functions: this.fb.array([], Validators.required),
      ReviewComment: this.fb.array([], Validators.required),
    });
  }
}
