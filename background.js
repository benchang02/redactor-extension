// Background service worker

chrome.runtime.onInstalled.addListener(() => {
  console.log('Image Modifier extension installed');
  
  // Set default settings
  chrome.storage.local.set({
    enabled: true
  });
});

// Listen for messages from content scripts or popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'getSettings') {
    chrome.storage.local.get(['enabled'], (result) => {
      sendResponse({ enabled: result.enabled !== false });
    });
    return true; // Keep message channel open for async response
  }
});

// Optional: Add context menu items
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'modifyImage',
    title: 'Modify this image',
    contexts: ['image']
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'modifyImage') {
    // Send message to content script to modify specific image
    chrome.tabs.sendMessage(tab.id, {
      action: 'modifySpecificImage',
      imageUrl: info.srcUrl
    });
  }
});