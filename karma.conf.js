// Karma configuration file, see link for more information
// https://karma-runner.github.io/1.0/config/configuration-file.html

module.exports = function (config) {
  config.set({
    basePath: '',
    frameworks: ['jasmine', '@angular-devkit/build-angular'],
    plugins: [
      require('karma-jasmine'),
      require('karma-chrome-launcher'),
      require('karma-jasmine-html-reporter'),
      require('karma-spec-reporter'),
      require('karma-junit-reporter'),
      require('karma-coverage'),
      require('@angular-devkit/build-angular/plugins/karma'),
    ],
    client: {
      clearContext: false, // leave Jasmine Spec Runner output visible in browser
      captureConsole: false,
      jasmine: {
        timeoutInterval: 15000,
      },
    },
    coverageReporter: {
      dir: require('path').join(__dirname, 'coverage/caremnagement/'),
      subdir: '.',
      reporters: [
        { type: 'html' },
        { type: 'lcovonly' },
        { type: 'text-summary' },
        { type: 'cobertura', subdir: '.', file: 'cobertura.xml' }
      ],
      fixWebpackSourcePaths: true,
    },
   
    // reporters: ['progress', 'kjhtml'],
    reporters: ['progress', 'spec','junit'],
    junitReporter: {
      outputDir: 'coverage', // results will be saved as $outputDir/$browserName.xml
      outputFile: undefined, // if included, results will be saved as $outputDir/$browserName/$outputFile
      suite: '', // suite will become the package name attribute in xml testsuite element
      useBrowserName: false, // add browser name to report and classes names
      nameFormatter: undefined, // function (browser, result) to customize the name attribute in xml testcase element
      classNameFormatter: undefined, // function (browser, result) to customize the classname attribute in xml testcase element
      properties: {}, // key value pair of properties to add to the <properties> section of the report
      xmlVersion: null,
    },
    port: 9876,
    colors: true,
    logLevel: config.LOG_WARN,
    // TFS Build Pipeline - Start
    autoWatch: false,
    browsers: ['ChromeHeadlessNoSandbox'],
    customLaunchers: {
      ChromeHeadlessNoSandbox: {
        base: 'ChromeHeadless',
        flags: [
          '--no-sandbox',
          '--headless',
          '--disable-gpu',
          '--disable-translate',
          '--disable-extensions',
          '--disable-dev-shm-usage',
          '--js-flags=--max-old-space-size=4096',
        ],
      },
    },
    singleRun: true,
    // TFS Build Pipeline - End
    // Local Dev - Start
    // autoWatch: true,
    // browsers: ['Chrome'],
    // singleRun: false,
    // Local Dev - End
    restartOnFileChange: true,
    browserDisconnectTimeout: 120000,
    browserDisconnectTolerance: 5,
    browserNoActivityTimeout: 300000,
    captureTimeout: 120000,
  });
};
