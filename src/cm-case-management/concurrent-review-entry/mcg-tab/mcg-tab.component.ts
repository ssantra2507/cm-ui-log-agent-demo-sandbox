import { Component, CUSTOM_ELEMENTS_SCHEMA, Input, OnInit } from '@angular/core';
import { Utilities } from 'src/cm-core/classes/utilities';
import { FormGroup } from '@angular/forms';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
@Component({
  selector: 'cm-app-mcg-tab',
  standalone: true,
  templateUrl: './mcg-tab.component.html',
  styleUrl: './mcg-tab.component.scss',
  imports: [CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class MCGComponent implements OnInit {
  @Input() theForm: FormGroup;
  constructor(private utilities: Utilities, private uiControlService: UIControlComponentService) {}

  ngOnInit() {}
}
