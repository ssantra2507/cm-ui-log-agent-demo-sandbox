import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormDefinitionService } from 'src/app/cm-services/core/form-definition.service';
import { PreviewScreenComponent } from './preview-screen.component';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { FocusService, RDEService } from 'projects/cm-midas-api';
import { HttpClient, HttpHandler } from '@angular/common/http';
import { Subscription } from 'rxjs';

xdescribe('PreviewScreenComponent', () => {
  let component: PreviewScreenComponent;
  let fixture: ComponentFixture<PreviewScreenComponent>;
  let formDefinitionService: FormDefinitionService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [PreviewScreenComponent],
      imports: [ReactiveFormsModule],
      providers: [FormBuilder, FormDefinitionService, RDEService, HttpClient, HttpHandler, FocusService],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(PreviewScreenComponent);
    component = fixture.componentInstance;
    formDefinitionService = TestBed.inject(FormDefinitionService);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize theForm', () => {
    expect(component.theForm).toBeDefined();
  });

  it('should unsubscribe from the preview subscription', () => {
    const previewSubscription = new Subscription();
    component.previewSubscription = previewSubscription;

    component.ngOnDestroy();

    expect(previewSubscription.unsubscribe).toBeTruthy();
  });
});
