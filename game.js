{\rtf1\ansi\ansicpg932\cocoartf2636
\cocoatextscaling0\cocoaplatform0{\fonttbl\f0\fswiss\fcharset0 Helvetica;\f1\fnil\fcharset128 HiraginoSans-W3;\f2\fnil\fcharset0 LucidaGrande;
\f3\fnil\fcharset0 AppleColorEmoji;}
{\colortbl;\red255\green255\blue255;}
{\*\expandedcolortbl;;}
\paperw11900\paperh16840\margl1440\margr1440\vieww11520\viewh8400\viewkind0
\pard\tx566\tx1133\tx1700\tx2267\tx2834\tx3401\tx3968\tx4535\tx5102\tx5669\tx6236\tx6803\pardirnatural\partightenfactor0

\f0\fs24 \cf0 // ===== Kotokista4 - Game Core Logic =====\
\
const STORAGE_KEY = 'kotokista4';\
\
// ===== State =====\
let appData = null;\
let stats = null;\
let gameItems = [];       // Items to type in this session\
let currentIndex = 0;     // Current item index\
let targetText = '';      // Current text to type\
let typedChars = [];      // Per-character results\
let charIndex = 0;        // Current character position\
let startTime = null;\
let totalKeystrokes = 0;\
let correctKeystrokes = 0;\
let mistakes = [];        // \{ expected, typed, word \}\
let isMuted = false;\
let gameMode = '';\
let groupIndex = 0;\
\
// ===== DOM Elements =====\
const els = \{\};\
\
function cacheDom() \{\
  els.progressBar = document.getElementById('progress-bar');\
  els.displayJapanese = document.getElementById('display-japanese');\
  els.displayEnglish = document.getElementById('display-english');\
  els.exampleLabel = document.getElementById('example-label');\
  els.displayExample = document.getElementById('display-example');\
  els.displayExampleTranslation = document.getElementById('display-example-translation');\
  els.typingDisplay = document.getElementById('typing-display');\
  els.hiddenInput = document.getElementById('hidden-input');\
  els.focusHint = document.getElementById('focus-hint');\
  els.liveWpm = document.getElementById('live-wpm');\
  els.liveAccuracy = document.getElementById('live-accuracy');\
  els.liveProgress = document.getElementById('live-progress');\
  els.gameArea = document.getElementById('game-area');\
  els.resultScreen = document.getElementById('result-screen');\
  els.resultWpm = document.getElementById('result-wpm');\
  els.resultAccuracy = document.getElementById('result-accuracy');\
  els.wpmCircleFill = document.getElementById('wpm-circle-fill');\
  els.accuracyCircleFill = document.getElementById('accuracy-circle-fill');\
  els.mistakesList = document.getElementById('mistakes-list');\
  els.mistakesItems = document.getElementById('mistakes-items');\
  els.btnSpeak = document.getElementById('btn-speak');\
  els.btnMute = document.getElementById('btn-mute');\
  els.btnRetry = document.getElementById('btn-retry');\
  els.wordDisplay = document.getElementById('word-display');\
\}\
\
// ===== Storage =====\
function loadStats() \{\
  const raw = localStorage.getItem(STORAGE_KEY);\
  if (raw) \{\
    stats = JSON.parse(raw);\
  \} else \{\
    stats = \{\
      bestWpm: 0,\
      avgAccuracy: 0,\
      totalSessions: 0,\
      totalAccuracy: 0,\
      completedGroups: \{ word: [], sentence: [] \}\
    \};\
  \}\
  // Ensure arrays exist\
  if (!stats.completedGroups) stats.completedGroups = \{ word: [], sentence: [] \};\
\}\
\
function saveStats() \{\
  localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));\
\}\
\
// ===== Data Loading =====\
async function loadData() \{\
  try \{\
    const res = await fetch('data.json');\
    appData = await res.json();\
    return appData;\
  \} catch (e) \{\
    console.error('
\f1 \'83\'66\'81\'5b\'83\'5e\'82\'cc\'93\'c7\'82\'dd\'8d\'9e\'82\'dd\'82\'c9\'8e\'b8\'94\'73
\f0 :', e);\
    return null;\
  \}\
\}\
\
// ===== Speech =====\
function speak(text) \{\
  if (isMuted || !window.speechSynthesis) return;\
  window.speechSynthesis.cancel();\
  const utterance = new SpeechSynthesisUtterance(text);\
  utterance.lang = 'en-GB';\
  utterance.rate = 0.9;\
  utterance.pitch = 1;\
  window.speechSynthesis.speak(utterance);\
\}\
\
// ===== Game Setup =====\
function parseParams() \{\
  const params = new URLSearchParams(window.location.search);\
  gameMode = params.get('mode') || 'word';\
  groupIndex = parseInt(params.get('group') || '0');\
\}\
\
// ===== Helper: Highlight Word in Sentence =====\
function highlightWord(sentence, word, className) \{\
  // 
\f1 \'92\'50\'8c\'ea\'82\'cc\'8d\'c5\'8f\'89\'82\'cc\'8f\'6f\'8c\'bb\'88\'ca\'92\'75\'82\'f0\'8c\'a9\'82\'c2\'82\'af\'82\'c4\'8b\'ad\'92\'b2\'81\'69\'91\'e5\'95\'b6\'8e\'9a\'8f\'ac\'95\'b6\'8e\'9a\'8b\'e6\'95\'ca\'82\'c8\'82\'b5\'81\'6a
\f0 \
  const regex = new RegExp(`\\\\b$\{word\}\\\\b`, 'gi');\
  return sentence.replace(\
    regex,\
    `<span class="$\{className\}">$&</span>`\
  );\
\}\
\
function prepareGameItems() \{\
  if (gameMode === 'word') \{\
    const start = groupIndex * 5;\
    const items = appData.words.slice(start, start + 5);\
    gameItems = items.map(w => (\{\
      text: w.word,\
      japanese: w.japanese,\
      example: w.example,\
      exampleJapanese: w.exampleJapanese,\
      id: w.id\
    \}));\
  \} else if (gameMode === 'sentence') \{\
    const start = groupIndex * 5;\
    const items = appData.words.slice(start, start + 5);\
    gameItems = items.map(w => (\{\
      text: w.example,\
      japanese: w.exampleJapanese,\
      word: w.word,\
      wordJapanese: w.japanese,\
      id: w.id\
    \}));\
  \}\
\}\
\
// ===== Render Current Item =====\
function renderItem() \{\
  const item = gameItems[currentIndex];\
  if (!item) return;\
\
  targetText = item.text;\
  typedChars = [];\
  charIndex = 0;\
\
  // Display word/sentence info\
  els.displayJapanese.textContent = item.japanese || '';\
\
  if (gameMode === 'word') \{\
    els.displayEnglish.textContent = item.text;\
    \
    // 
\f1 \'97\'e1\'95\'b6\'95\'5c\'8e\'a6\'81\'69\'90\'56\'8e\'64\'97\'6c\'91\'ce\'89\'9e\'81\'6a
\f0 \
    if (item.example) \{\
      els.exampleLabel.classList.remove('hidden');\
      \
      // 
\f1 \'8a\'59\'93\'96\'92\'50\'8c\'ea\'82\'f0\'90\'d4\'90\'46\'82\'c5\'8b\'ad\'92\'b2
\f0 \
      const exampleHTML = highlightWord(\
        item.example,\
        item.text,\
        'highlight-word'\
      );\
      els.displayExample.innerHTML = exampleHTML;\
      els.displayExample.classList.remove('hidden');\
      \
      // 
\f1 \'97\'e1\'95\'b6\'82\'cc\'93\'fa\'96\'7b\'8c\'ea\'96\'f3\'82\'f0\'95\'5c\'8e\'a6
\f0 \
      if (item.exampleJapanese) \{\
        els.displayExampleTranslation.textContent = item.exampleJapanese;\
        els.displayExampleTranslation.classList.remove('hidden');\
      \}\
    \} else \{\
      els.exampleLabel.classList.add('hidden');\
      els.displayExample.classList.add('hidden');\
      els.displayExampleTranslation.classList.add('hidden');\
    \}\
  \} else if (gameMode === 'sentence') \{\
    els.displayEnglish.textContent = '';\
    if (item.word) \{\
      els.displayJapanese.textContent = `$\{item.wordJapanese || ''\} \'97 $\{item.japanese\}`;\
    \}\
    els.exampleLabel.classList.add('hidden');\
    els.displayExample.classList.add('hidden');\
    els.displayExampleTranslation.classList.add('hidden');\
  \}\
\
  // Render typing characters\
  renderTypingChars();\
\
  // Update progress\
  els.liveProgress.textContent = `$\{currentIndex + 1\}/$\{gameItems.length\}`;\
  const pct = ((currentIndex) / gameItems.length) * 100;\
  els.progressBar.style.width = `$\{pct\}%`;\
\
  // Speak\
  speak(item.text);\
\
  // Focus input\
  els.hiddenInput.value = '';\
  els.hiddenInput.focus();\
\}\
\
function renderTypingChars() \{\
  els.typingDisplay.innerHTML = '';\
  for (let i = 0; i < targetText.length; i++) \{\
    const span = document.createElement('span');\
    span.className = 'char';\
    const ch = targetText[i];\
    span.textContent = ch === ' ' ? '\\u00A0' : ch;\
    if (ch === ' ') span.classList.add('space-char');\
\
    if (i < charIndex) \{\
      // Already typed\
      if (typedChars[i] === true) \{\
        span.classList.add('correct');\
      \} else \{\
        span.classList.add('incorrect');\
      \}\
    \} else if (i === charIndex) \{\
      span.classList.add('active');\
    \} else \{\
      span.classList.add('waiting');\
    \}\
\
    els.typingDisplay.appendChild(span);\
  \}\
\}\
\
// ===== Input Handling =====\
function handleKeydown(e) \{\
  if (e.key === 'Tab' || e.key === 'Escape') return;\
\
  // Ignore modifier keys alone\
  if (['Shift', 'Control', 'Alt', 'Meta', 'CapsLock'].includes(e.key)) return;\
\
  // Start timer on first keypress\
  if (!startTime) \{\
    startTime = Date.now();\
  \}\
\
  if (e.key === 'Backspace') \{\
    // Allow backspace to correct\
    if (charIndex > 0) \{\
      charIndex--;\
      typedChars.pop();\
      totalKeystrokes++; // Count backspace as keystroke\
      renderTypingChars();\
      updateLiveStats();\
    \}\
    e.preventDefault();\
    return;\
  \}\
\
  // Only process printable characters\
  if (e.key.length !== 1) return;\
\
  e.preventDefault();\
\
  const expected = targetText[charIndex];\
  const typed = e.key;\
  totalKeystrokes++;\
\
  if (typed === expected) \{\
    typedChars.push(true);\
    correctKeystrokes++;\
  \} else \{\
    typedChars.push(false);\
    mistakes.push(\{\
      expected: expected,\
      typed: typed,\
      word: gameItems[currentIndex].text,\
      position: charIndex\
    \});\
  \}\
\
  charIndex++;\
  renderTypingChars();\
  updateLiveStats();\
\
  // Check if current item completed\
  if (charIndex >= targetText.length) \{\
    currentIndex++;\
    if (currentIndex >= gameItems.length) \{\
      finishGame();\
    \} else \{\
      setTimeout(() => renderItem(), 300);\
    \}\
  \}\
\}\
\
// ===== Live Stats =====\
function updateLiveStats() \{\
  // WPM: (characters / 5) / minutes\
  if (startTime) \{\
    const elapsed = (Date.now() - startTime) / 1000 / 60; // minutes\
    if (elapsed > 0) \{\
      const wpm = Math.round((correctKeystrokes / 5) / elapsed);\
      els.liveWpm.textContent = wpm;\
    \}\
  \}\
\
  // Accuracy\
  if (totalKeystrokes > 0) \{\
    const acc = Math.round((correctKeystrokes / totalKeystrokes) * 100);\
    els.liveAccuracy.textContent = acc + '%';\
  \}\
\}\
\
// ===== Finish Game (
\f1 \'8f\'43\'90\'b3
\f0 : 
\f1 \'83\'7c\'83\'43\'83\'93\'83\'67\'8c\'76\'8e\'5a\'8d\'ed\'8f\'9c
\f0 ) =====\
function finishGame() \{\
  const elapsed = (Date.now() - startTime) / 1000 / 60;\
  const finalWpm = elapsed > 0 ? Math.round((correctKeystrokes / 5) / elapsed) : 0;\
  const finalAccuracy = totalKeystrokes > 0 ? Math.round((correctKeystrokes / totalKeystrokes) * 100) : 0;\
\
  // Update stats\
  if (finalWpm > stats.bestWpm) stats.bestWpm = finalWpm;\
  stats.totalSessions++;\
  stats.totalAccuracy += finalAccuracy;\
\
  // Mark group completed (80%
\f1 \'88\'c8\'8f\'e3
\f0 )\
  if ((gameMode === 'word' || gameMode === 'sentence') && finalAccuracy >= 80) \{\
    if (!stats.completedGroups[gameMode]) stats.completedGroups[gameMode] = [];\
    if (!stats.completedGroups[gameMode].includes(groupIndex)) \{\
      stats.completedGroups[gameMode].push(groupIndex);\
    \}\
  \}\
\
  saveStats();\
\
  // Show result\
  els.gameArea.classList.add('hidden');\
  els.resultScreen.classList.remove('hidden');\
  els.progressBar.style.width = '100%';\
\
  // Animate circles\
  els.resultWpm.textContent = finalWpm;\
  els.resultAccuracy.textContent = finalAccuracy + '%';\
\
  // Circle animations\
  const circumference = 2 * Math.PI * 54; // ~339.292\
  setTimeout(() => \{\
    // WPM circle (max 150 WPM for visualization)\
    const wpmPct = Math.min(finalWpm / 150, 1);\
    els.wpmCircleFill.style.strokeDashoffset = circumference * (1 - wpmPct);\
\
    // Accuracy circle\
    const accPct = finalAccuracy / 100;\
    els.accuracyCircleFill.style.strokeDashoffset = circumference * (1 - accPct);\
  \}, 100);\
\
  // Show mistakes\
  if (mistakes.length > 0) \{\
    els.mistakesList.classList.remove('hidden');\
    els.mistakesItems.innerHTML = '';\
\
    // Group mistakes by word\
    const grouped = \{\};\
    mistakes.forEach(m => \{\
      if (!grouped[m.word]) grouped[m.word] = [];\
      grouped[m.word].push(m);\
    \});\
\
    Object.keys(grouped).forEach(word => \{\
      const div = document.createElement('div');\
      div.className = 'mistake-item';\
      const errors = grouped[word].map(m =>\
        `"$\{m.typed\}" 
\f2 \uc0\u8594 
\f0  "$\{m.expected\}"`\
      ).join(', ');\
      div.innerHTML = `\
        <span>$\{word\}</span>\
        <span class="wrong">$\{errors\}</span>\
      `;\
      els.mistakesItems.appendChild(div);\
    \});\
  \}\
\}\
\
// ===== Focus Management =====\
function setupFocus() \{\
  // Show hint when input loses focus\
  els.hiddenInput.addEventListener('blur', () => \{\
    els.focusHint.classList.remove('hidden');\
  \});\
\
  els.hiddenInput.addEventListener('focus', () => \{\
    els.focusHint.classList.add('hidden');\
  \});\
\
  // Click anywhere in typing area to focus\
  els.typingDisplay.addEventListener('click', () => \{\
    els.hiddenInput.focus();\
  \});\
\
  document.addEventListener('click', (e) => \{\
    if (els.resultScreen.classList.contains('hidden')) \{\
      els.hiddenInput.focus();\
    \}\
  \});\
\}\
\
// ===== Event Listeners =====\
function setupEvents() \{\
  // Keyboard input\
  els.hiddenInput.addEventListener('keydown', handleKeydown);\
\
  // Speak button\
  els.btnSpeak.addEventListener('click', (e) => \{\
    e.stopPropagation();\
    if (gameItems[currentIndex]) \{\
      speak(gameItems[currentIndex].text);\
    \}\
  \});\
\
  // Mute button\
  els.btnMute.addEventListener('click', (e) => \{\
    e.stopPropagation();\
    isMuted = !isMuted;\
    els.btnMute.textContent = isMuted ? '
\f3 \uc0\u55357 \u56583 
\f0 ' : '
\f3 \uc0\u55357 \u56584 
\f0 ';\
    els.btnMute.classList.toggle('muted', isMuted);\
    if (isMuted) window.speechSynthesis.cancel();\
  \});\
\
  // Retry button\
  els.btnRetry.addEventListener('click', (e) => \{\
    e.stopPropagation();\
    resetGame();\
  \});\
\}\
\
// ===== Reset =====\
function resetGame() \{\
  currentIndex = 0;\
  charIndex = 0;\
  targetText = '';\
  typedChars = [];\
  totalKeystrokes = 0;\
  correctKeystrokes = 0;\
  mistakes = [];\
  startTime = null;\
\
  els.resultScreen.classList.add('hidden');\
  els.gameArea.classList.remove('hidden');\
  els.mistakesList.classList.add('hidden');\
\
  renderItem();\
\}\
\
// ===== Init =====\
async function init() \{\
  cacheDom();\
  loadStats();\
  parseParams();\
  await loadData();\
\
  if (!appData) \{\
    alert('
\f1 \'83\'66\'81\'5b\'83\'5e\'82\'cc\'93\'c7\'82\'dd\'8d\'9e\'82\'dd\'82\'c9\'8e\'b8\'94\'73\'82\'b5\'82\'dc\'82\'b5\'82\'bd\'81\'42
\f0 ');\
    window.location.href = 'index.html';\
    return;\
  \}\
\
  prepareGameItems();\
\
  if (gameItems.length === 0) \{\
    alert('
\f1 \'83\'51\'81\'5b\'83\'80\'83\'41\'83\'43\'83\'65\'83\'80\'82\'aa\'82\'a0\'82\'e8\'82\'dc\'82\'b9\'82\'f1\'81\'42
\f0 ');\
    window.location.href = 'index.html';\
    return;\
  \}\
\
  setupFocus();\
  setupEvents();\
  renderItem();\
\}\
\
document.addEventListener('DOMContentLoaded', init);\
}