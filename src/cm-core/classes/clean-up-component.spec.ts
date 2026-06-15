import { CleanUpComponent } from './clean-up-component';
import { SubSink } from 'subsink';

describe('CleanUpComponent', () => {
  let component: CleanUpComponent;

  beforeEach(() => {
    component = new CleanUpComponent();
  });

  it('should create an instance', () => {
    expect(component).toBeTruthy();
  });

  it('should have a subSink instance', () => {
    expect((component as any).subSink).toBeTruthy();
    expect((component as any).subSink instanceof SubSink).toBe(true);
  });

  describe('ngOnDestroy', () => {
    it('should call unsubscribe on subSink', () => {
      spyOn((component as any).subSink, 'unsubscribe');
      component.ngOnDestroy();
      expect((component as any).subSink.unsubscribe).toHaveBeenCalled();
    });
  });
});
