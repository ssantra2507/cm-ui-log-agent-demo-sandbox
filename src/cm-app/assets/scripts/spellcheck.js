rapidSpell.setServiceType('core');
// window._distEnv.apiUrl is where we put API url in distribution.js
rapidSpellExtension.serviceProxy.commonFolderUrl = window._distEnv.apiUrl + '/api';
rapidSpell.ayt_forceNoScrollBars = false;
//after keyoti rapid spellcheck version upgrade to v6.2.1b, we have to add eventlistner and hook into component event
//for more details check Bug - 381094
rapidSpell.addEventListener('ayt_correction', function (textbox, data) {
    window.angularComponentReference.zone.run(() => { window.angularComponentReference.updateTBModel(textbox.shadowTB); });
  });