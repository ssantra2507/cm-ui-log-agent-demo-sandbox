import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  OnDestroy,
  OnInit,
} from '@angular/core';
import { ReactiveFormsModule, FormsModule, UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { SubSink } from 'subsink';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { CrossTabObj } from 'src/cm-model/sidebarComments';
import { SmarTrackCompileCrossTab } from 'projects/cm-midas-api';

@Component({
  selector: 'cm-app-crosstab-sidebar',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, FormsModule, CommonModule],
  templateUrl: './crosstab-sidebar.component.html',
  styleUrl: './crosstab-sidebar.component.scss',
})
export class CrosstabSidebarComponent implements OnInit, OnDestroy {
  private subSink = new SubSink();
  public showSidebar: boolean = false;
  public crossTabData: CrossTabObj | null = null;
  public crossTabs: Array<SmarTrackCompileCrossTab> = [];
  public crossTabForm!: UntypedFormGroup;

  constructor(
    private sidebarService: SidebarCommentsService,
    private fb: UntypedFormBuilder,
    private cdRef: ChangeDetectorRef
  ) {
    this.initializeForm();
  }

  ngOnInit(): void {
    // Subscribe to sidebar visibility changes
    this.subSink.sink = this.sidebarService.getCrossTabSidebarStatus().subscribe((status) => {
      this.showSidebar = status;
      this.cdRef.detectChanges();
    });

    // Subscribe to crosstab data changes
    this.subSink.sink = this.sidebarService.getCrossTabDetails().subscribe((data) => {
      if (data) {
        this.crossTabData = data;
        this.crossTabs = data.crossTabs || [];
        this.populateForm();
        this.cdRef.detectChanges();
      }
    });
  }

  ngOnDestroy(): void {
    this.subSink.unsubscribe();
  }

  private initializeForm(): void {
    this.crossTabForm = this.fb.group({});
  }

  private populateForm(): void {
    // Populate form with crosstab data
    // This can be expanded based on specific requirements
    this.crossTabs.forEach((crossTab, index) => {
      const controlName = `crossTab_${index}`;
      if (!this.crossTabForm.contains(controlName)) {
        this.crossTabForm.addControl(controlName, this.fb.control(''));
      }
    });
  }

  public closeSidebar(): void {
    this.sidebarService.setCrossTabSidebarStatus(false);
  }

  public onSave(): void {
    // Handle save logic
    console.log('Crosstab form data:', this.crossTabForm.value);
    // You can emit an event or call a service method to save the data
    this.closeSidebar();
  }

  public onCancel(): void {
    this.crossTabForm.reset();
    this.closeSidebar();
  }

  public getCrossTabLabel(crossTab: SmarTrackCompileCrossTab): string {
    return crossTab?.CrossTabVar?.Name || crossTab?.CrossTabDict?.Name || 'Crosstab Variable';
  }

  public getCrossTabType(crossTab: SmarTrackCompileCrossTab): string {
    return crossTab?.CrossTabType || 'Unknown';
  }
}
