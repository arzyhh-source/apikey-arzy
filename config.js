module.exports = {
  PORT: process.env.PORT || 3000,
  GEMINI_API_KEY: process.env.GEMINI_API_KEY || 'AQ.Ab8RN6LmU1F1up3ws5n8pBRTvXpO9zmJfnZrX7oRNyvxk2HP0g',
  MODEL: 'gemini-3.8-flash',
  API_KEYS: {
    // Key publik untuk halaman web: siapa pun bisa melihatnya
    'demo-5cb56887f7ea75de': { nama: 'demo', limit: 20 },
    // Key pribadi diambil dari environment variable OWNER_API_KEY
    ...(process.env.OWNER_API_KEY ? { [process.env.OWNER_API_KEY]: { nama: 'owner', limit: 100 } } : {})
  }
}
