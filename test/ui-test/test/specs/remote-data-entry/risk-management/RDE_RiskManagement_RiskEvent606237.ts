import { reporter } from '../../../../utils/ReportHelper';
import { csvDataProvider } from '../../../../data-provider/csvDataProvider';
import { loginPage } from '../../../../page-objects/remote-data-entry/login/Login.page';
import { dashboardPage } from '../../../../page-objects/remote-data-entry/dashboard/Dashboard.page';
import { fallEventPage, IndividualType } from '../../../../page-objects/remote-data-entry/fall-event-form/FallEventForm.page';
import { formSaveNotificationPage } from '../../../../page-objects/remote-data-entry/form-save-notification/FormSaveNotification.page';
import { messagesRDE } from '../../../constants/messages-rde';

describe('Remote Data Entry - Fall Event - passing scenario by assertion', async() => {

    var testCaseId = 'TC606237';
    var testDataFileName = 'PatientAndEncounterRDE.csv';
    it('should validate existing fall event for patient and create one for non patient',async() => {
        let providerAndEncouterData = csvDataProvider.getJsonObjectFromCSV(testDataFileName, testCaseId);
        reporter.addStep('Logging into the application');
        await loginPage.login('admin');
        reporter.addStep('Open fall event form for patient');
        await dashboardPage.openFallEventForPatient(providerAndEncouterData);

        testDataFileName = 'FallEventRDE.csv';
        let fallEventData = csvDataProvider.getJsonObjectFromCSV(testDataFileName, testCaseId);
        reporter.addStep('Fill in required info in fall event form and save');
        await fallEventPage.fillInRequiredInfo(fallEventData);

        // Open new fall event form.
        testDataFileName = 'NonPatientAndEncounterRDE.csv';
        let nonPatientAndEncounterData = csvDataProvider.getJsonObjectFromCSV(testDataFileName, testCaseId);
        reporter.addStep('Select new entry');
        await formSaveNotificationPage.openNewFallEventForm();
        reporter.addStep('Open fall event form for non patient');
        await dashboardPage.openFallEventFormForNonPatient(nonPatientAndEncounterData);

        // Fill in fall event for non patient.
        reporter.addStep('Fill in required info in fall event form and save');
        await fallEventPage.fillInRequiredInfo(fallEventData, IndividualType.NonPatient);

        let notificationMessage = await formSaveNotificationPage.getFormSaveNotificationMessage();
        expect(notificationMessage).toEqual(messagesRDE.successfulFormSaveMessage.toString());

    });
  });