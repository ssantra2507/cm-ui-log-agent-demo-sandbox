var replace = require('replace-in-file');
var timeStamp = new Date().toLocaleString();
const options = {
  files: ['src/cm-app/environments/environment.ts', 'src/cm-app/environments/environment.prod.ts'],
  from: /timestamp: '(.*)'/g,
  to: "timestamp: '" + timeStamp + "'",
  allowEmptyPaths: false,
};
try {
  let changedFiles = replace.sync(options);
  if (changedFiles == 0) {
    throw "Please make sure that the file '" + options.files + "' has \"timestamp: ''\"";
  }
  console.log('Build timestamp is set to: ' + timeStamp);
} catch (error) {
  console.error('Error occurred:', error);
  throw error;
}
