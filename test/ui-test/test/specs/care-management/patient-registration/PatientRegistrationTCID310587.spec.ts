import { loginPage } from '../../../../page-objects/care-management/login/Login.page';
import { csvDataProvider } from '../../../../data-provider/csvDataProvider';
import { DashboardMenu } from '../../../../page-objects/care-management/dashboard/Dashboard.page';
import { patientRegistrationPage } from '../../../../page-objects/care-management/patient-registration/PatientRegistration.page';
import { notificationPage } from '../../../../page-objects/care-management/notifications/Notifications.page';
import { reporter } from '../../../../utils/ReportHelper';
import { messagesCM } from '../../../constants/messages-cm';
import { testBaseCM } from '../../../../page-objects/care-management/testBase/TestBaseCM';

describe('Care Management - Patient Creation', async() => {
    
    var testCaseId = 'TCID310587';
    var testDataFileName = 'PatientData.csv';
    let patientData = csvDataProvider.getJsonObjectArrayFromCSV(testDataFileName, testCaseId);
    it('should login to the application',async() => {
        reporter.addStep('Logging into the application');
        await loginPage.login('admin');

        for(let i = 0; i < patientData.length; i++) {
            let patientNames = await testBaseCM.selectMenuAndLookUpForPatient(DashboardMenu.Entry, 'Registration', 'Registration', patientData[i])
            reporter.addStep('Register a new patient');
            await patientRegistrationPage.registerPatient(patientData[i]);
            expect(await notificationPage.getNotificationMessage()).toEqual(messagesCM.successfulFormSaveMessage.toString());
            reporter.addStep('Patient '+ '\"' +patientNames[1] + ', ' + patientNames[0] + '\"' + ' has been registered successfully');
            await notificationPage.dismissToastNotification();
        }
    });
  });