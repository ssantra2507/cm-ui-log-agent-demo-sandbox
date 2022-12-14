import { Component, Input, OnChanges, OnInit, SimpleChanges } from '@angular/core';
import { FormBuilder, FormControl, FormGroup } from '@angular/forms';

@Component({
  selector: 'cm-app-save-option-tab',
  templateUrl: './save-option-tab.component.html',
  styleUrls: ['./save-option-tab.component.scss'],
})
export class SaveOptionTabComponent implements OnInit, OnChanges {
  @Input() rDESaveText: string;
  @Input() rDESaveLinkUrl: string;
  @Input() rDESaveLinkLabel: string;
  @Input() rDESaveLinkPtName: boolean;
  @Input() rDESaveButtonDisplay: string;
  theForm = this.getDefaultFormDefinition();
  public searchSelectors: Array<{ label: string; value: string }> = [];
  constructor(protected fb: FormBuilder) {}
  ngOnInit(): void {
    this.searchSelectors = [
      {
        label: 'CloseRDE',
        value: 'Close RDE',
      },
      {
        label: 'Make Another Entry',
        value: 'MakeAnotherEntry',
      },
      {
        label: 'Make Another Entry & Close RDE',
        value: 'MakeAnotherEntryCloseRDE',
      },
    ];
  }
  ngOnChanges(changes: SimpleChanges): void {
    if (changes.rDESaveText && this.rDESaveText) {
      this.theForm.get('RDESaveText').setValue(this.rDESaveText);
    }
    if (changes.rDESaveLinkUrl && this.rDESaveLinkUrl) {
      this.theForm.get('RDESaveLinkUrl').setValue(this.rDESaveLinkUrl);
    }
    if (changes.rDESaveLinkLabel && this.rDESaveLinkLabel) {
      this.theForm.get('RDESaveLinkLabel').setValue(this.rDESaveLinkLabel);
    }
    if (changes.rDESaveLinkPtName && this.rDESaveLinkPtName) {
      this.theForm.get('RDESaveLinkPtName').setValue(this.rDESaveLinkPtName);
    }
    if (changes.rDESaveButtonDisplay && this.rDESaveButtonDisplay) {
      this.theForm.get('RDESaveButtonDisplay').setValue(this.rDESaveButtonDisplay);
    }
  }
  protected getDefaultFormDefinition(): FormGroup {
    return this.fb.group({
      RDESaveText: new FormControl(''),
      RDESaveLinkUrl: new FormControl(''),
      RDESaveLinkLabel: new FormControl(''),
      RDESaveLinkPtName: new FormControl(),
      RDESaveButtonDisplay: new FormControl(''),
    });
  }

  public buttonChange() {}
}
