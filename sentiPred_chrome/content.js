
console.log('Polymarket Judge extension loaded');

function getPageData() {
  const title = document.querySelector('h1')?.textContent;
  
  return {
    title: title,
    url: window.location.href,
    pathname: window.location.pathname
  };
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'getPageData') {
    sendResponse(getPageData());
  }
});