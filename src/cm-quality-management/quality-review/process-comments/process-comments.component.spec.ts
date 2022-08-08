import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ComponentLoaderFactory } from 'ngx-bootstrap/component-loader';
import { BsModalService } from 'ngx-bootstrap/modal';
import { PositioningService } from 'ngx-bootstrap/positioning';
import { CMValidators } from 'src/cm-core/classes/validators';

import { ProcessComentsComponent } from './process-comments.component';

describe('ProcessComentsComponent', () => {
  let component: ProcessComentsComponent;
  let fixture: ComponentFixture<ProcessComentsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ProcessComentsComponent],
      imports: [
        //FormsModule,
        //ReactiveFormsModule,
        //HttpClientTestingModule,
        //RouterTestingModule,
        //NgIdleKeepaliveModule.forRoot(),
      ],
      providers: [
        BsModalService,
        ComponentLoaderFactory,
        PositioningService,
        CMValidators,
        //Utilities,
        //ApiCoreService,
        //ApiPatientService,
        //ApiAuthService,
        //ApiHelpService,
        //ApiFocusService,
        //ApiQMService,
        //QMService,
      ],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(ProcessComentsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  xit('should create', () => {
    expect(component).toBeTruthy();
  });
});
