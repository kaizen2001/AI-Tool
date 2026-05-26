# TestForge Lite — AI Test Case Generator

Generates comprehensive test cases from requirement documents (PDF, DOCX, XLSX) using OpenAI.

## Features
- Upload requirements (PDF / DOCX / XLSX with multiple tabs)
- Quick mode: 15-20 tests in ~30 seconds
- Per-Tab mode: Comprehensive coverage for multi-tab Excel files
- Inline editing of generated test cases
- CSV export
- Single test case refinement via AI

## Tech Stack
- **Backend**: Node.js + Express + OpenAI API
- **Frontend**: React + Material UI + Recharts
- **File Processing**: mammoth (DOCX), pdf-parse (PDF), xlsx (Excel)

## Setup

### 1. Backend
```bash
cd testforge-lite
npm install
# Add your OpenAI API key to .env
echo "OPENAI_API_KEY=sk-your-key-here" > .env
node server.js
```

### 2. Frontend
```bash
cd frontend
npm install
npm start
```

App runs at http://localhost:3000, API at http://localhost:5000

## Project Structure
```
testforge-lite/
├── server.js          # All API endpoints (generation, extraction, export)
├── .env               # OpenAI API key
├── package.json       # Backend dependencies
└── frontend/
    ├── src/
    │   ├── App.js     # Main UI (upload, generate, table, export)
    │   ├── App.css    # Styles
    │   └── index.js   # React entry point
    ├── public/
    │   └── index.html # HTML shell
    └── package.json   # Frontend dependencies
```

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /extract-file | Upload PDF/DOCX/XLSX, extract text |
| POST | /generate-testcases | Quick generation (15-20 tests) |
| POST | /generate-testcases-pertab | Per-tab generation for Excel |
| POST | /export-csv | Export test cases to CSV |
| POST | /refine-testcase | Improve a test case with AI |

## Python Conversion Guide

| Node.js | Python Equivalent |
|---------|-------------------|
| express | Flask / FastAPI |
| openai (npm) | openai (pip) |
| multer | werkzeug / FastAPI UploadFile |
| mammoth | python-docx |
| pdf-parse | PyPDF2 / pdfplumber |
| xlsx (SheetJS) | openpyxl |
| React frontend | Keep as-is (works with any backend) |
