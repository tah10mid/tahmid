chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.get("registrationHelperConfig", (data) => {
    if (!data.registrationHelperConfig) {
      chrome.storage.local.set({
        registrationHelperConfig: {
          targets: "",
          rowSelector: "",
          addSelector: "",
          confirmSelector: "",
          delay: 150,
        },
      });
    }
  });
});
