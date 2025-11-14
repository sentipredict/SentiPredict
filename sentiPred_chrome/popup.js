document.addEventListener('DOMContentLoaded', function() {
  const eventTitleEl = document.getElementById('eventTitle');
  const eventImageEl = document.getElementById('eventImage');
  const askAiBtn = document.getElementById('askAiBtn');
  const contentArea = document.getElementById('contentArea');
  const responseContainer = document.getElementById('responseContainer');
  const optionsList = document.getElementById('optionsList');
  const explanationText = document.getElementById('explanationText');
  const sourcesSection = document.getElementById('sourcesSection');
  const sourcesList = document.getElementById('sourcesList');
  
  let currentSlug = null;
  
  chrome.tabs.query({active: true, currentWindow: true}, function(tabs) {
    if (!tabs || tabs.length === 0) {
      eventTitleEl.textContent = 'No active tab';
      askAiBtn.disabled = true;
      return;
    }
    
    const currentUrl = tabs[0].url;
    
    if (!currentUrl.includes('polymarket.com')) {
      eventTitleEl.textContent = 'This extension works only on Polymarket.com';
      askAiBtn.disabled = true;
      return;
    }
    
    const urlObj = new URL(currentUrl);
    const pathParts = urlObj.pathname.split('/').filter(p => p);
    
    if (pathParts[0] === 'event' && pathParts[1]) {
      const newSlug = pathParts[1];
      
      chrome.storage.local.get(['currentSlug'], function(result) {
        if (result.currentSlug !== newSlug) {
          chrome.storage.local.clear();
          responseContainer.classList.remove('show');
          eventImageEl.classList.remove('show');
          eventImageEl.src = '';
          chrome.storage.local.set({ currentSlug: newSlug });
        } else {
          loadSavedState();
        }
      });
      
      currentSlug = newSlug;
      eventTitleEl.textContent = currentSlug.replace(/-/g, ' ');
    } else {
      eventTitleEl.textContent = 'Navigate to a Polymarket event';
      askAiBtn.disabled = true;
    }
  });
  
  function autoScroll() {
    contentArea.scrollTo({
      top: contentArea.scrollHeight,
      behavior: 'smooth'
    });
  }
  
  function loadSavedState() {
    chrome.storage.local.get(['savedResponse', 'eventImage', 'currentSlug'], function(result) {
      if (result.savedResponse && result.currentSlug === currentSlug) {
        displayResponseFromCache(result.savedResponse);
      }
      if (result.eventImage && result.currentSlug === currentSlug) {
        eventImageEl.src = result.eventImage;
        eventImageEl.classList.add('show');
      }
    });
  }
  
  function displayResponseFromCache(prediction) {
    responseContainer.classList.add('show');
    
    if (prediction.comparisons && prediction.comparisons.length > 0) {
      optionsList.innerHTML = '';
      prediction.comparisons.forEach(comp => {
        const optionItem = document.createElement('div');
        optionItem.className = 'option-item';
        
        const questionEl = document.createElement('div');
        questionEl.className = 'option-question';
        questionEl.textContent = comp.question;
        
        const comparisonEl = document.createElement('div');
        comparisonEl.className = 'option-comparison';
        
        const marketPercent = (comp.marketProbability * 100).toFixed(1);
        const aiPercent = (comp.aiProbability * 100).toFixed(1);
        
        comparisonEl.innerHTML = `
          <span class="market-prob">${marketPercent}%</span>
          <span class="arrow">→</span>
          <span class="ai-prob">${aiPercent}%</span>
        `;
        
        optionItem.appendChild(questionEl);
        optionItem.appendChild(comparisonEl);
        optionsList.appendChild(optionItem);
      });
    }
    
    if (prediction.explanation) {
      explanationText.innerHTML = prediction.explanation.replace(
        /\[([^\]]+)\]\(([^\)]+)\)/g,
        '<a href="$2" target="_blank">$1</a>'
      );
    }
    
    if (prediction.search_urls && prediction.search_urls.length > 0) {
      sourcesSection.style.display = 'block';
      sourcesList.innerHTML = '';
      prediction.search_urls.forEach(url => {
        const link = document.createElement('a');
        link.className = 'source-link';
        link.href = url;
        link.target = '_blank';
        link.textContent = url;
        sourcesList.appendChild(link);
      });
    }
  }
  
  askAiBtn.addEventListener('click', async function() {
    if (!currentSlug) return;
    
    askAiBtn.classList.add('loading');
    askAiBtn.disabled = true;
    responseContainer.classList.remove('show');
    
    try {
      const response = await fetch('https://sentipredict.xyz/api/get-predict', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ slug: currentSlug })
      });
      
      const data = await response.json();
      
      if (!data.success) {
        showError(data.error || 'Unknown error');
        return;
      }
      
      if (data.polymarketData.image) {
        eventImageEl.src = data.polymarketData.image;
        eventImageEl.classList.add('show');
        chrome.storage.local.set({ 
          eventImage: data.polymarketData.image,
          currentSlug: currentSlug
        });
      }
      
      chrome.storage.local.set({ 
        savedResponse: data.prediction,
        currentSlug: currentSlug
      });
      
      await displayResponse(data.prediction);
      
    } catch (error) {
      console.error('Error:', error);
      showError('Failed to get AI prediction: ' + error.message);
    } finally {
      askAiBtn.classList.remove('loading');
      askAiBtn.disabled = false;
    }
  });
  
  async function displayResponse(prediction) {
    responseContainer.classList.add('show');
    
    optionsList.innerHTML = '';
    explanationText.innerHTML = '';
    sourcesList.innerHTML = '';
    
    setTimeout(autoScroll, 100);
    
    if (prediction.comparisons && prediction.comparisons.length > 0) {
      for (const comp of prediction.comparisons) {
        const optionItem = document.createElement('div');
        optionItem.className = 'option-item';
        
        const questionEl = document.createElement('div');
        questionEl.className = 'option-question';
        questionEl.textContent = comp.question;
        
        const comparisonEl = document.createElement('div');
        comparisonEl.className = 'option-comparison';
        
        const marketSpan = document.createElement('span');
        marketSpan.className = 'market-prob';
        
        const arrowSpan = document.createElement('span');
        arrowSpan.className = 'arrow';
        arrowSpan.textContent = '→';
        
        const aiSpan = document.createElement('span');
        aiSpan.className = 'ai-prob';
        
        comparisonEl.appendChild(marketSpan);
        comparisonEl.appendChild(arrowSpan);
        comparisonEl.appendChild(aiSpan);
        
        optionItem.appendChild(questionEl);
        optionItem.appendChild(comparisonEl);
        optionsList.appendChild(optionItem);
        
        await Promise.all([
          animateNumber(marketSpan, comp.marketProbability),
          animateNumber(aiSpan, comp.aiProbability)
        ]);
        autoScroll();
      }
    } else {
      optionsList.innerHTML = '<div class="option-item">AI could not make confident predictions</div>';
    }
    
    if (prediction.explanation) {
      await typeText(explanationText, prediction.explanation, autoScroll);
    }
    
    if (prediction.search_urls && prediction.search_urls.length > 0) {
      sourcesSection.style.display = 'block';
      prediction.search_urls.forEach(url => {
        const link = document.createElement('a');
        link.className = 'source-link';
        link.href = url;
        link.target = '_blank';
        link.textContent = url;
        sourcesList.appendChild(link);
      });
      autoScroll();
    } else {
      sourcesSection.style.display = 'none';
    }
  }
  
  function animateNumber(element, targetValue) {
    return new Promise(resolve => {
      const duration = 1200;
      const steps = 40;
      const increment = targetValue / steps;
      let current = 0;
      let step = 0;
      
      const interval = setInterval(() => {
        current += increment;
        step++;
        
        if (step >= steps) {
          current = targetValue;
          clearInterval(interval);
          element.textContent = (targetValue * 100).toFixed(1) + '%';
          resolve();
        } else {
          element.textContent = (current * 100).toFixed(1) + '%';
        }
      }, duration / steps);
    });
  }
  
  function typeText(element, text, scrollCallback) {
    return new Promise(resolve => {
      const cursor = document.createElement('span');
      cursor.className = 'typing-cursor';
      
      element.innerHTML = '';
      element.appendChild(cursor);
      
      let index = 0;
      
      const interval = setInterval(() => {
        if (index < text.length) {
          const char = text[index];
          
          if (char === '[') {
            const closingBracket = text.indexOf(']', index);
            const openParen = text.indexOf('(', closingBracket);
            const closeParen = text.indexOf(')', openParen);
            
            if (closingBracket !== -1 && openParen !== -1 && closeParen !== -1) {
              const linkText = text.substring(index + 1, closingBracket);
              const linkUrl = text.substring(openParen + 1, closeParen);
              
              const link = document.createElement('a');
              link.href = linkUrl;
              link.target = '_blank';
              link.textContent = linkText;
              
              element.insertBefore(link, cursor);
              index = closeParen + 1;
              
              if (scrollCallback) scrollCallback();
              return;
            }
          }
          
          const textNode = document.createTextNode(char);
          element.insertBefore(textNode, cursor);
          index++;
          
          if (index % 5 === 0 && scrollCallback) {
            scrollCallback();
          }
        } else {
          cursor.remove();
          clearInterval(interval);
          if (scrollCallback) scrollCallback();
          resolve();
        }
      }, 15);
    });
  }
  
  function showError(message) {
    responseContainer.classList.add('show');
    responseContainer.innerHTML = `
      <div class="error-message">
        ❌ ${message}
      </div>
    `;
    autoScroll();
  }
});