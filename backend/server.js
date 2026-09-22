const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const https = require('https');
const readline = require('readline');
const WordPOS = require('wordpos');
const wordpos = new WordPOS();

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

const EMBEDDINGS_PATH = path.join(__dirname, 'data', 'embeddings.json');
const TARGET_WORDS_PATH = path.join(__dirname, 'data', 'target_words.json');
const GLOVE_URL = 'https://huggingface.co/arjahojnik/BiLSTM-sentiment-model/resolve/main/glove.6B.100d.txt';
const MAX_VOCAB_SIZE = 15000;
const EPOCH_DATE = new Date('2026-01-01');

let vocabulary = {};
let targetWords = [];
const dateCache = {};

// Helper to normalize vectors
function normalizeVec(vec) {
  const norm = Math.sqrt(vec.reduce((sum, val) => sum + val * val, 0));
  if (norm === 0) return vec;
  return vec.map(val => val / norm);
}

// Function to download and extract subset of embeddings
function downloadEmbeddings() {
  return new Promise((resolve, reject) => {
    console.log('Embeddings file not found. Starting download from Hugging Face...');
    console.log('Streaming and filtering top 15,000 words. This will download ~25MB.');

    https.get(GLOVE_URL, (res) => {
      if (res.statusCode === 302 || res.statusCode === 301) {
        https.get(res.headers.location, (redirRes) => handleResponse(redirRes));
      } else {
        handleResponse(res);
      }
    }).on('error', (err) => {
      reject(err);
    });

    function handleResponse(res) {
      if (res.statusCode !== 200) {
        reject(new Error(`Failed to download embeddings, status code: ${res.statusCode}`));
        return;
      }

      const rl = readline.createInterface({
        input: res,
        crlfDelay: Infinity
      });

      const tempVocab = {};
      let lineCount = 0;
      let wordCount = 0;
      let finished = false;

      rl.on('line', (line) => {
        if (finished) return;
        lineCount++;
        const parts = line.split(' ');
        const word = parts[0];

        // Filter to only lowercase alphabetic words, length between 2 and 20
        if (/^[a-z]{2,20}$/.test(word)) {
          const vector = parts.slice(1).map(Number);
          if (vector.length === 100 && !vector.some(isNaN)) {
            tempVocab[word] = normalizeVec(vector);
            wordCount++;
          }
        }

        if (wordCount >= MAX_VOCAB_SIZE) {
          finished = true;
          rl.close();
          res.destroy();
          saveEmbeddings(tempVocab);
        }
      });

      rl.on('close', () => {
        if (!finished) {
          finished = true;
          saveEmbeddings(tempVocab);
        }
      });
    }

    function saveEmbeddings(vocabData) {
      try {
        fs.mkdirSync(path.dirname(EMBEDDINGS_PATH), { recursive: true });
        fs.writeFileSync(EMBEDDINGS_PATH, JSON.stringify(vocabData, null, 2));
        console.log(`Successfully downloaded and saved ${Object.keys(vocabData).length} embeddings to ${EMBEDDINGS_PATH}`);
        resolve(vocabData);
      } catch (err) {
        reject(err);
      }
    }
  });
}

// Closed-class function words list to exclude from nouns
const FUNCTION_WORDS = new Set([
  // Pronouns
  'i', 'me', 'my', 'myself', 'you', 'your', 'yours', 'yourself', 'yourselves',
  'he', 'him', 'his', 'himself', 'she', 'her', 'hers', 'herself',
  'it', 'its', 'itself', 'we', 'us', 'our', 'ours', 'ourselves',
  'they', 'them', 'their', 'theirs', 'themselves',
  'who', 'whom', 'whose', 'which', 'what', 'whatever', 'whoever',
  'this', 'that', 'these', 'those',
  'someone', 'somebody', 'something', 'anyone', 'anybody', 'anything',
  'everyone', 'everybody', 'everything', 'noone', 'nobody', 'nothing',
  'some', 'any', 'none', 'each', 'every', 'either', 'neither', 'both', 'all',
  
  // Prepositions
  'in', 'on', 'at', 'to', 'for', 'with', 'by', 'from', 'of', 'about', 'as',
  'into', 'through', 'during', 'before', 'after', 'above', 'below', 'under', 'over',
  'between', 'among', 'throughout', 'towards', 'upon', 'concerning',
  'out', 'off', 'up', 'down', 'like', 'unlike', 'except', 'with', 'without', 'within',
  'behind', 'across', 'along', 'beside', 'near', 'far', 'next', 'against',
  
  // Conjunctions
  'and', 'but', 'or', 'nor', 'so', 'yet', 'for',
  'although', 'because', 'since', 'unless', 'until', 'while', 'where', 'when', 'if',
  'thought', 'whether', 'once', 'whereas', 'lest',
  
  // Determiners / Articles
  'the', 'a', 'an', 'another', 'other', 'others', 'each', 'every',
  'many', 'much', 'few', 'fewer', 'little', 'several', 'more', 'most', 'some', 'any', 'no',
  
  // Auxiliary & Common non-noun Verbs
  'be', 'am', 'is', 'are', 'was', 'were', 'been', 'being',
  'have', 'has', 'had', 'having', 'do', 'does', 'did', 'done', 'doing',
  'can', 'could', 'will', 'would', 'shall', 'should', 'may', 'might', 'must', 'ought',
  'go', 'goes', 'went', 'gone', 'going',
  'get', 'gets', 'got', 'gotten', 'getting',
  'make', 'makes', 'made', 'making',
  'take', 'takes', 'took', 'taken', 'taking',
  'come', 'comes', 'came', 'coming',
  'see', 'sees', 'saw', 'seen', 'seeing',
  'say', 'says', 'said', 'saying'
]);

function isNounFilter(word) {
  if (FUNCTION_WORDS.has(word)) {
    return Promise.resolve(false);
  }
  return wordpos.isNoun(word);
}

// Helper to filter full vocab to nouns
async function filterVocabularyToNouns(vocab) {
  console.log('Filtering vocabulary to only keep nouns...');
  const words = Object.keys(vocab);
  const filteredVocab = {};
  const chunkSize = 1000;
  let count = 0;
  
  for (let i = 0; i < words.length; i += chunkSize) {
    const chunk = words.slice(i, i + chunkSize);
    const results = await Promise.all(chunk.map(async (word) => {
      const isNoun = await isNounFilter(word);
      return { word, isNoun };
    }));
    
    results.forEach(res => {
      if (res.isNoun) {
        filteredVocab[res.word] = vocab[res.word];
        count++;
      }
    });
  }
  
  console.log(`Filtered vocabulary down to ${count} nouns (originally ${words.length} words).`);
  return filteredVocab;
}

// Load vocabulary from cache or trigger download
function loadEmbeddings() {
  let promise;
  if (fs.existsSync(EMBEDDINGS_PATH)) {
    console.log('Loading embeddings from local cache...');
    try {
      const data = fs.readFileSync(EMBEDDINGS_PATH, 'utf8');
      const vocab = JSON.parse(data);
      console.log(`Loaded ${Object.keys(vocab).length} words from local embeddings cache.`);
      promise = Promise.resolve(vocab);
    } catch (e) {
      console.error('Failed to parse embeddings cache, re-downloading...', e);
      promise = downloadEmbeddings();
    }
  } else {
    promise = downloadEmbeddings();
  }

  return promise.then(async (vocab) => {
    vocabulary = await filterVocabularyToNouns(vocab);
    return vocabulary;
  });
}

// Load target words list
function loadTargetWords() {
  if (fs.existsSync(TARGET_WORDS_PATH)) {
    try {
      targetWords = JSON.parse(fs.readFileSync(TARGET_WORDS_PATH, 'utf8'));
      console.log(`Loaded ${targetWords.length} target words.`);
    } catch (e) {
      console.error('Error reading target words file:', e);
      targetWords = ["coffee", "house", "computer", "ocean", "river"];
    }
  } else {
    targetWords = ["coffee", "house", "computer", "ocean", "river"];
  }
}

// Deterministic target word selection based on date string
function getGameInfoForDate(dateStr) {
  const parts = dateStr.split('-');
  if (parts.length !== 3) {
    throw new Error('Invalid date format, expected YYYY-MM-DD');
  }

  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10) - 1; // JS months are 0-indexed
  const day = parseInt(parts[2], 10);

  const date = new Date(Date.UTC(year, month, day));
  if (isNaN(date.getTime())) {
    throw new Error('Invalid date');
  }

  const utcEpoch = Date.UTC(EPOCH_DATE.getFullYear(), EPOCH_DATE.getMonth(), EPOCH_DATE.getDate());
  const msPerDay = 24 * 60 * 60 * 1000;
  const gameId = Math.floor((date.getTime() - utcEpoch) / msPerDay) + 1;

  const index = Math.abs(gameId - 1) % targetWords.length;
  const targetWord = targetWords[index];

  return { dateStr, gameId, targetWord };
}

function getTargetWordForDate(dateStr) {
  const info = getGameInfoForDate(dateStr);
  let targetWord = info.targetWord;

  if (!vocabulary[targetWord]) {
    console.warn(`Warning: Target word "${targetWord}" for date ${dateStr} is not in vocabulary. Falling back.`);
    targetWord = Object.keys(vocabulary).includes('coffee') ? 'coffee' : Object.keys(vocabulary)[0];
  }

  return targetWord;
}

// Dot product for normalized vectors
function dotProduct(vecA, vecB) {
  let dot = 0;
  for (let i = 0; i < vecA.length; i++) {
    dot += vecA[i] * vecB[i];
  }
  return dot;
}

// Precompute rankings for a date and cache them
function getRankMapForDate(dateStr) {
  if (dateCache[dateStr]) {
    return dateCache[dateStr];
  }

  const targetWord = getTargetWordForDate(dateStr);
  const targetVec = vocabulary[targetWord];

  if (!targetVec) {
    throw new Error(`Target word "${targetWord}" does not have embeddings`);
  }

  console.log(`Calculating similarity rankings for "${targetWord}" (${dateStr})...`);
  const list = [];
  for (const [word, vec] of Object.entries(vocabulary)) {
    const sim = dotProduct(targetVec, vec);
    list.push({ word, sim });
  }

  // Sort by similarity descending (closest first)
  list.sort((a, b) => b.sim - a.sim);

  const rankMap = {};
  const rankList = [];
  list.forEach((item, index) => {
    rankMap[item.word] = index + 1; // 1-indexed
    rankList.push(item.word);
  });

  dateCache[dateStr] = { targetWord, rankMap, rankList };
  console.log(`Calculated and cached ranks for ${dateStr}. Target: "${targetWord}".`);
  return dateCache[dateStr];
}

// API Routes

// GET /api/new-game
app.get('/api/new-game', (req, res) => {
  try {
    const todayStr = new Date().toISOString().split('T')[0];
    const info = getGameInfoForDate(todayStr);

    // Ensure ranks are precomputed for today
    getRankMapForDate(todayStr);

    res.json({
      date: info.dateStr,
      gameId: info.gameId
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/guess
app.post('/api/guess', async (req, res) => {
  const { word, date } = req.body;

  if (!word) {
    return res.status(400).json({ error: 'Missing "word" parameter in request body' });
  }

  const normalizedWord = word.trim().toLowerCase();
  const dateStr = date || new Date().toISOString().split('T')[0];

  try {
    // 1. Check if the word is a noun
    const isNoun = await isNounFilter(normalizedWord);
    if (!isNoun) {
      return res.status(400).json({ error: 'The word must be a noun. Only nouns are allowed.' });
    }

    // 2. Check if word is in vocabulary
    if (!vocabulary[normalizedWord]) {
      return res.status(400).json({ error: `The word "${word}" is not in the vocabulary.` });
    }

    const data = getRankMapForDate(dateStr);
    const rank = data.rankMap[normalizedWord];

    res.json({
      word: normalizedWord,
      rank: rank
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/hint
app.post('/api/hint', (req, res) => {
  const { date, closestRank } = req.body;

  if (!date || closestRank === undefined) {
    return res.status(400).json({ error: 'Missing "date" or "closestRank" in request body' });
  }

  const closest = parseInt(closestRank, 10);
  if (isNaN(closest) || closest <= 1) {
    return res.status(400).json({ error: 'Invalid closest guess rank. Must be greater than 1.' });
  }

  // Calculate target rank as half of closest guess, clamped to minimum of 2
  const targetRank = Math.max(2, Math.floor(closest / 2));

  try {
    const data = getRankMapForDate(date);
    const hintWord = data.rankList[targetRank - 1]; // 0-indexed list

    res.json({
      rank: targetRank,
      word: hintWord
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/reveal (for reveal word / give up option)
app.post('/api/reveal', (req, res) => {
  const { date } = req.body;
  const dateStr = date || new Date().toISOString().split('T')[0];

  try {
    const data = getRankMapForDate(dateStr);
    res.json({
      word: data.targetWord
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Initialize server after loading data
console.log('Initializing WordRank backend server...');
loadTargetWords();
loadEmbeddings()
  .then(() => {
    // Precompute today's game rank map
    try {
      const todayStr = new Date().toISOString().split('T')[0];
      getRankMapForDate(todayStr);
    } catch (e) {
      console.error('Failed to precompute today\'s rankings on start:', e);
    }

    app.listen(PORT, () => {
      console.log(`WordRank Backend Server running on port ${PORT}`);
    });
  })
  .catch((err) => {
    console.error('CRITICAL: Failed to load embeddings. Server cannot start.', err);
    process.exit(1);
  });
