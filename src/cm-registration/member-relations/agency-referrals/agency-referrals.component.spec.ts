import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MemberRelationsAgencyReferralsComponent } from './agency-referrals.component';
import { BsModalService, ModalModule } from 'ngx-bootstrap/modal';

describe(' MemberRelationsAgencyReferralsComponent ', () => {
  let component: MemberRelationsAgencyReferralsComponent;
  let fixture: ComponentFixture<MemberRelationsAgencyReferralsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [MemberRelationsAgencyReferralsComponent],
      imports:[ModalModule.forRoot()],
      providers:[BsModalService]
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(MemberRelationsAgencyReferralsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  
});
