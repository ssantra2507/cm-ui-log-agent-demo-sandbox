const write = require('write');
const webConfig = '<?xml version="1.0" encoding="UTF-8"?>' +
'<configuration><system.webServer>' +
// '<directoryBrowse enabled="true" />'
'<staticContent>' +
'<remove fileExtension=".woff" />' +
'<remove fileExtension=".woff2" />' +
'<mimeMap fileExtension=".woff" mimeType="application/x-font-woff" />' +
'<mimeMap fileExtension=".woff2" mimeType="application/font-woff2" />' +
'</staticContent>' +
'</system.webServer></configuration>'

write.sync(
  './dist/caremanagement/web.config',
  webConfig,
  {
    newline: true,
    overwrite: true
  }
);
