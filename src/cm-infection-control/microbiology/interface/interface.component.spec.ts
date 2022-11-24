import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MicrobiologyInterfaceComponent } from './interface.component';
import { ModalModule, BsModalService } from 'ngx-bootstrap/modal';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';

xdescribe('MicrobiologyInterfaceComponent', () => {
  let component: MicrobiologyInterfaceComponent;
  let fixture: ComponentFixture<MicrobiologyInterfaceComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [MicrobiologyInterfaceComponent],
      imports: [ModalModule.forRoot()],
      providers: [
        BsModalService,
        {
          provider: MidasTabPushComponent,
          useClass: MicrobiologyInterfaceComponent,
        },
      ],
      teardown: { destroyAfterEach: false },
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(MicrobiologyInterfaceComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
