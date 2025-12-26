// Content script that modifies images on web pages based on semantic data

(function() {
  'use strict';

  // Configuration - modify these as needed
  const CONFIG = {
    enabled: true,
    modifyOnLoad: true,
    observeMutations: true,
    // Names to look for in alt text, captions, etc.
    targetNames: ['Trump','J.D. Vance', 'Russell Vought', 'Stephen Miller'],
    // Keywords to look for (in addition to names)
    targetKeywords: []
  };

  // Get all text associated with an image
  function getImageContext(img) {
    const context = [];
    
    // Alt text
    if (img.alt) context.push(img.alt);
    
    // Title attribute
    if (img.title) context.push(img.title);
    
    // Aria label
    if (img.getAttribute('aria-label')) {
      context.push(img.getAttribute('aria-label'));
    }
    
    // Parent figure caption
    const figure = img.closest('figure');
    if (figure) {
      const figcaption = figure.querySelector('figcaption');
      if (figcaption) context.push(figcaption.textContent);
    }
    
    // Nearby text (captions, descriptions)
    const parent = img.parentElement;
    if (parent) {
      // Check for common caption patterns
      const caption = parent.querySelector('.caption, .image-caption, .photo-caption, [class*="caption"]');
      if (caption) context.push(caption.textContent);
      
      // Check siblings
      const siblings = Array.from(parent.children);
      siblings.forEach(sibling => {
        if (sibling !== img && sibling.textContent.length < 200) {
          context.push(sibling.textContent);
        }
      });
    }
    
    // Image filename
    try {
      const url = new URL(img.src);
      const filename = url.pathname.split('/').pop();
      context.push(decodeURIComponent(filename));
    } catch (e) {
      // Invalid URL, skip
    }
    
    return context.join(' ').toLowerCase();
  }

  // Check if image context contains target names or keywords
  function checkImageMatches(img) {
    const context = getImageContext(img);
    
    const foundNames = CONFIG.targetNames.filter(name => 
      context.includes(name.toLowerCase())
    );
    
    const foundKeywords = CONFIG.targetKeywords.filter(keyword =>
      context.includes(keyword.toLowerCase())
    );
    
    const allMatches = [...foundNames, ...foundKeywords];
    
    return {
      found: allMatches.length > 0,
      matches: allMatches
    };
  }

  // Modify image based on detected content
  function modifyImage(img) {
    // Skip if already processed
    if (img.dataset.modified) return;
    
    // Skip very small images (likely icons)
    if (img.width < 50 || img.height < 50) return;
    
    try {
      const result = checkImageMatches(img);
      
      if (result.found) {
        console.log(`Detected ${result.matches.join(', ')} in image:`, img.src);
        
        // Add black rectangle overlay
        addBlackRectangle(img, result.matches);
        
        // Store detection results
        img.dataset.detections = JSON.stringify(result.matches);
      }
      
      img.dataset.modified = 'true';
    } catch (error) {
      console.error('Error processing image:', error);
    }
  }

  // Add a black rectangle overlay to the image
  function addBlackRectangle(img, matches) {
    // Create wrapper if it doesn't exist
    if (img.parentElement.classList.contains('img-detection-wrapper')) return;
    
    const wrapper = document.createElement('div');
    wrapper.className = 'img-detection-wrapper';
    wrapper.style.position = 'relative';
    wrapper.style.display = 'inline-block';
    wrapper.style.lineHeight = '0'; // Prevent extra spacing
    
    // Random size between 50% and 75% of the image
    const widthPercent = 50 + Math.random() * 25;
    const heightPercent = 50 + Math.random() * 25;
    
    // Random position to place the rectangle
    const maxLeft = 100 - widthPercent;
    const maxTop = 100 - heightPercent;
    const leftPercent = Math.random() * maxLeft;
    const topPercent = Math.random() * maxTop;
    
    // Create black rectangle
    const blackBox = document.createElement('div');
    blackBox.className = 'img-detection-overlay';
    blackBox.style.position = 'absolute';
    blackBox.style.background = 'black';
    blackBox.style.width = `${widthPercent}%`;
    blackBox.style.height = `${heightPercent}%`;
    blackBox.style.top = `${topPercent}%`;
    blackBox.style.left = `${leftPercent}%`;
    blackBox.style.zIndex = '1000';
    blackBox.style.pointerEvents = 'none'; // Allow clicking through
    
    // Optional: Add a small label in the corner showing what was detected
    const label = document.createElement('div');
    label.className = 'img-detection-label';
    label.textContent = matches.join(', ');
    label.style.position = 'absolute';
    label.style.bottom = '5px';
    label.style.right = '5px';
    label.style.background = 'rgba(255, 0, 0, 0.8)';
    label.style.color = 'white';
    label.style.padding = '2px 6px';
    label.style.borderRadius = '3px';
    label.style.fontSize = '10px';
    label.style.fontWeight = 'bold';
    label.style.zIndex = '1001';
    
    // Wrap the image
    img.parentNode.insertBefore(wrapper, img);
    wrapper.appendChild(img);
    wrapper.appendChild(blackBox);
    wrapper.appendChild(label);
  }

  // Process all images on the page
  function processImages() {
    const images = document.querySelectorAll('img:not([data-modified])');
    
    images.forEach(img => {
      // Wait for image to load before modifying
      if (img.complete && img.naturalWidth > 0) {
        modifyImage(img);
      } else {
        img.addEventListener('load', () => modifyImage(img), { once: true });
        // Handle load errors
        img.addEventListener('error', () => {
          img.dataset.modified = 'true';
        }, { once: true });
      }
    });
  }

  // Observe DOM changes for dynamically added images
  function observeNewImages() {
    const observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        mutation.addedNodes.forEach((node) => {
          if (node.tagName === 'IMG') {
            if (node.complete && node.naturalWidth > 0) {
              modifyImage(node);
            } else {
              node.addEventListener('load', () => modifyImage(node), { once: true });
            }
          } else if (node.querySelectorAll) {
            const imgs = node.querySelectorAll('img:not([data-modified])');
            imgs.forEach(img => {
              if (img.complete && img.naturalWidth > 0) {
                modifyImage(img);
              } else {
                img.addEventListener('load', () => modifyImage(img), { once: true });
              }
            });
          }
        });
      });
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true
    });
  }

  // Initialize
  function init() {
    if (!CONFIG.enabled) return;

    // Process existing images
    if (CONFIG.modifyOnLoad) {
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', processImages);
      } else {
        processImages();
      }
    }

    // Watch for new images
    if (CONFIG.observeMutations) {
      if (document.body) {
        observeNewImages();
      } else {
        document.addEventListener('DOMContentLoaded', observeNewImages);
      }
    }
  }

  // Listen for messages from background script (if needed in future)
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === 'reprocess') {
      // Remove all modifications and reprocess
      document.querySelectorAll('img[data-modified]').forEach(img => {
        img.dataset.modified = '';
        
        // Remove wrapper and overlays
        if (img.parentElement.classList.contains('img-detection-wrapper')) {
          const wrapper = img.parentElement;
          wrapper.parentNode.insertBefore(img, wrapper);
          wrapper.remove();
        }
      });
      processImages();
      sendResponse({ success: true });
    }
  });

  init();
})();