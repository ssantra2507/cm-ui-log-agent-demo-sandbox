import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ICMicrobiologyComponent } from './microbiology.component';
import { BsModalService,BsModalRef, ModalModule } from 'ngx-bootstrap/modal';

describe('MicrobiologyComponent', () => {
  let component: ICMicrobiologyComponent;
  let fixture: ComponentFixture<ICMicrobiologyComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ ICMicrobiologyComponent ],
      imports:[ModalModule.forRoot()],
      providers:[BsModalRef,BsModalService]
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(ICMicrobiologyComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
