# WordRank - Daily Semantic Word Guessing Game

WordRank is a full-stack daily word-guessing game inspired by Contexto. Each day, there is a hidden "target word" that players must guess. Every guess returns a semantic rank indicating how close in meaning that word is to the target word, powered by pre-trained 100-dimensional GloVe word embeddings.

---

## Architecture & Concept

- **Frontend**: A sleek React SPA scaffolded with TypeScript and Tailwind CSS, built with Vite. It features a responsive layout, a dark-themed interface, logging statistics, state persistence in `localStorage`, and canvas-based confetti explosions on winning.
- **Backend**: An Express.js server in Node.js. 
- **Word Embeddings**: On first launch, the server automatically streams, filters, and L2-normalizes the top 15,000 alphabetic words and vectors from a Stanford GloVe dataset hosted on Hugging Face (total download size is only ~25MB). The filtered data is cached in `backend/data/embeddings.json` for subsequent fast startups.
- **Precomputation**: At startup (and dynamically for any requested date), the server precomputes the semantic cosine similarity ranks (1 = target word, higher numbers = less similar) for the entire vocabulary, enabling instant O(1) dictionary rank lookups for player guesses.

---

## Core Features

1. **Daily Target Word**: Chosen deterministically by date (everyone gets the same word).
2. **Dynamic Similarity Rank**: Returns numerical rankings based on the dot product of normalized embedding vectors.
3. **Smart Closeness Color-Coding**:
   - **Green** (Rank 2–100): Very close in meaning.
   - **Yellow** (Rank 101–1000): Medium close.
   - **Slate/Gray** (Rank > 1000): Far or unrelated.
4. **Interactive Hint Drawer**: Unlocks hint words at certain guess thresholds (5, 10, 15, and 20 guesses) corresponding to semantic ranks 1000, 500, 250, and 100.
5. **Give Up / Reveal**: Displays the word of the day and blocks inputs for the remainder of the day.
6. **Share Result**: Copies a grid text breakdown of guess proximity (e.g. number of Green/Yellow/Gray guesses taken) without revealing the word itself.
7. **Local State Persistence**: Game progress, guesses, status, and revealed hints are saved to the browser's `localStorage` namespace.

---

## Installation & Local Setup

### Prerequisites
- Node.js (v18.0.0 or higher recommended)
- npm (v9.0.0 or higher recommended)

### Quick Start
1. From the project workspace root directory, run the install script:
   ```bash
   npm install
   ```
   *Note: This automatically triggers postinstall hooks to run `npm install` inside both the `backend` and `frontend` subdirectories.*

2. Start the development servers concurrently:
   ```bash
   npm run dev
   ```
   *This starts the backend on `http://localhost:3001` and the Vite frontend dev server on `http://localhost:5173`.*

3. Open your browser and navigate to:
   ```
   http://localhost:5173
   ```

---

## Backend API Specification

- **`GET /api/new-game`**
  - Returns: Today's date and deterministic game ID number.
  - Response: `{ "date": "2026-07-24", "gameId": 205 }`

- **`POST /api/guess`**
  - Payload: `{ "word": "coffee", "date": "2026-07-24" }` (date is optional)
  - Returns: The lowercase word and its computed rank.
  - Response: `{ "word": "coffee", "rank": 997 }`
  - Error (if word is not in the vocabulary): `400 Bad Request` `{ "error": "The word \"xyz\" is not in the vocabulary." }`

- **`POST /api/hint`**
  - Payload: `{ "date": "2026-07-24", "rank": 500 }`
  - Returns: The word at that exact rank (validates that rank is one of 1000, 500, 250, 100).
  - Response: `{ "rank": 500, "word": "..." }`

- **`POST /api/reveal`**
  - Payload: `{ "date": "2026-07-24" }`
  - Returns: The target word of the day.
  - Response: `{ "word": "bedroom" }`
