import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';

import { HCMPayersListComponent } from './payers-list.component';

describe('PayersListComponent', () => {
  let component: HCMPayersListComponent;
  let fixture: ComponentFixture<HCMPayersListComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HCMPayersListComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(HCMPayersListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should trigger payer event is existing selected', () => {
    const eventSpy = spyOn(component.selectedPayer, 'emit');

    component.selectedIndex = 0
    component.openPayerModal(1);

    expect(eventSpy).toHaveBeenCalledWith(1);
  })

  it('should trigger payer event is add selected', () => {
    const eventSpy = spyOn(component.selectedPayer, 'emit');

    component.selectedIndex = 0
    component.openPayerModal();

    expect(eventSpy).toHaveBeenCalledWith(-1);
  })

  it('should not trigger payer event if selected item is clicked', () => {
    const eventSpy = spyOn(component.selectedPayer, 'emit');

    component.selectedIndex = 1
    component.openPayerModal(1);

    expect(eventSpy).not.toHaveBeenCalledWith(1);
  })

  it('should not trigger payer event if selected item is clicked', fakeAsync(() => {
    component.selectedIndex = 1;
    component.payers = [{
      key: 0,
      text: 'abc',
      secondaryText: 'abc'
    }, {
      key: 1,
      text: 'def',
      secondaryText: 'def'
    }]
    const eventSpy = spyOn(component.selectedPayer, 'emit');
    fixture.detectChanges();
    component.ngAfterViewInit();
    tick(200);
  
    expect(eventSpy).not.toHaveBeenCalledWith(1);
  }))
});
