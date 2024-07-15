import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ComponentLoaderFactory } from 'ngx-bootstrap/component-loader';
import { BsModalRef, BsModalService, ModalModule } from 'ngx-bootstrap/modal';
import { PositioningService } from 'ngx-bootstrap/positioning';
import { CMValidators } from 'src/app/cm-core/classes/validators';

import { ProcessComentsComponent } from './process-comments.component';

xdescribe('ProcessComentsComponent', () => {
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
        ModalModule.forRoot(),
      ],
      providers: [
        BsModalService,
        ComponentLoaderFactory,
        PositioningService,
        CMValidators,
        BsModalRef,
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

  afterEach(() => {
    fixture.destroy();
    TestBed.resetTestingModule();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
