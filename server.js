// ============================================================
// TestForge Lite — Test Case Generator from Requirements
// Refactored: Only test generation + export features
// ============================================================

require("dotenv").config();
const express = require("express");
const cors = require("cors");
const OpenAI = require("openai");

const multer = require("multer");
const mammoth = require("mammoth");
const pdfParse = require("pdf-parse");

const app = express();
const upload = multer({ storage: multer.memoryStorage() });

app.use(cors());
app.use(express.json({ limit: "10mb" }));

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// ============================================================
// HELPER: Normalize AI response into standard test case format
// ============================================================
const normalizeTCs = (arr) =>
    arr.map((tc, i) => ({
        testCaseId: tc.testCaseId || tc.testCaseID || tc.id || tc.test_case_id || `TC_${String(i + 1).padStart(3, "0")}`,
        title: tc.title || tc.testCaseDescription || tc.scenario || tc.name || tc.description || "No scenario provided",
        preconditions: tc.preconditions || tc.precondition || tc.setup || "",
        testSteps: Array.isArray(tc.testSteps) ? tc.testSteps
            : Array.isArray(tc.steps) ? tc.steps
            : typeof tc.testSteps === "string" ? [tc.testSteps]
            : typeof tc.steps === "string" ? [tc.steps]
            : [],
        expectedResult: tc.expectedResult || tc.expected || tc.expected_result || tc.expectedBehavior || "No expected result provided",
        businessRulesValidated: Array.isArray(tc.businessRulesValidated) ? tc.businessRulesValidated 
            : Array.isArray(tc.businessRules) ? tc.businessRules : [],
        priority: tc.priority || "Medium",
        category: tc.category || "Functional",
        structuredSteps: Array.isArray(tc.structuredSteps) ? tc.structuredSteps : [],
        testData: tc.testData || {},
    }));

// ============================================================
// 1. QUICK TEST GENERATION (single call, 15-20 tests)
// ============================================================
app.post("/generate-testcases", async (req, res) => {
    try {
        const { requirement, appUrl, testData } = req.body;

        let testDataSection = '';
        if (testData?.username && testData?.password) {
            testDataSection = `\nTEST DATA PROVIDED:\nUsername: ${testData.username}\nPassword: ${testData.password}\nUse ONLY these credentials. Do NOT invent others.\n`;
        } else {
            testDataSection = `\nNO TEST DATA PROVIDED: Do NOT fabricate credentials. Use "valid credentials" without inventing specific values.\n`;
        }

        const prompt = `You are a SENIOR QA ENGINEER creating test cases in JSON format.

APPLICATION URL: ${appUrl || '[Application URL]'}
REQUIREMENTS:
${requirement}
${testDataSection}

RULES:
1. Base ALL test steps and expected results ONLY on what is written in the requirements
2. Do NOT fabricate usernames, passwords, email addresses, or any credentials
3. Expected results must match the business rules/validations described in the requirements
4. Use EXACT terminology from the document
5. Each test needs 5-8 clear, actionable steps

Generate 15-20 test cases covering:
- Positive scenarios (valid inputs, happy path)
- Negative scenarios (invalid/empty inputs)
- Boundary cases (max length, special characters)
- Validation scenarios (business rules)

TEST CASE SCHEMA:
{
  "testCaseId": "TC_001",
  "title": "Clear scenario description",
  "preconditions": "Setup requirements",
  "testSteps": ["1. Step one", "2. Step two", ...],
  "structuredSteps": [
    { "action": "navigate", "target": "${appUrl || '[URL]'}", "value": "" },
    { "action": "fill", "target": "field name", "value": "value" },
    { "action": "click", "target": "button name", "value": "" },
    { "action": "assert_visible", "target": "element", "value": "" }
  ],
  "expectedResult": "Expected outcome based on business rules",
  "priority": "High|Medium|Low",
  "category": "Positive|Negative|Boundary|Validation"
}

Return ONLY a valid JSON object: {"testcases": [...]}
No markdown. No code blocks.`;

        const response = await openai.chat.completions.create({
            model: "gpt-4o-mini",
            messages: [{ role: "user", content: prompt }],
            max_tokens: 10000,
            temperature: 0.3,
            response_format: { type: "json_object" }
        });

        const jsonResponse = JSON.parse(response.choices[0].message.content);
        let parsed = [];

        if (jsonResponse.testcases && Array.isArray(jsonResponse.testcases)) {
            parsed = normalizeTCs(jsonResponse.testcases);
        } else if (Array.isArray(jsonResponse)) {
            parsed = normalizeTCs(jsonResponse);
        } else {
            const key = Object.keys(jsonResponse).find(k => Array.isArray(jsonResponse[k]));
            parsed = key ? normalizeTCs(jsonResponse[key]) : [];
        }

        res.json({ result: parsed });
    } catch (error) {
        console.error("❌ Test generation error:", error);
        res.status(500).json({ error: error.message });
    }
});

// ============================================================
// 2. PER-TAB TEST GENERATION (for multi-tab Excel files)
// ============================================================
app.post("/generate-testcases-pertab", async (req, res) => {
    try {
        const { requirement, appUrl, testData } = req.body;

        const tabs = extractTabsFromRequirement(requirement);

        if (tabs.length === 0) {
            return res.status(400).json({ error: "No tabs found. Use regular generation for non-tabbed documents." });
        }

        console.log(`\n${'='.repeat(70)}`);
        console.log(`🏭 STARTING PER-TAB GENERATION`);
        console.log(`📊 Total tabs: ${tabs.length}`);
        console.log(`📝 Total fields: ${tabs.reduce((sum, t) => sum + t.fieldCount, 0)}`);

        let allTestCases = [];
        let currentTestId = 1;
        const tabResults = [];

        for (let i = 0; i < tabs.length; i++) {
            const tab = tabs[i];
            const testsForTab = calculateTestCountForTab(tab);

            console.log(`\n📋 Tab ${i + 1}/${tabs.length}: "${tab.name}" | Fields: ${tab.fieldCount} | Tests: ${testsForTab}`);

            try {
                const startTime = Date.now();
                const tabTests = await generateTestCasesForTab(tab, testsForTab, currentTestId, appUrl, testData);
                const duration = ((Date.now() - startTime) / 1000).toFixed(1);

                allTestCases.push(...tabTests);
                currentTestId += tabTests.length;

                tabResults.push({ tabName: tab.name, fieldCount: tab.fieldCount, testCount: tabTests.length, duration: `${duration}s`, status: 'success' });
                console.log(`   ✅ Generated ${tabTests.length} tests in ${duration}s`);
            } catch (error) {
                console.error(`   ❌ Error: ${error.message}`);
                tabResults.push({ tabName: tab.name, fieldCount: tab.fieldCount, testCount: 0, status: 'error', error: error.message });
            }
        }

        const successfulTabs = tabResults.filter(t => t.status === 'success').length;
        const totalDuration = tabResults.filter(t => t.duration).reduce((sum, t) => sum + parseFloat(t.duration), 0);

        console.log(`\n${'='.repeat(70)}`);
        console.log(`✅ COMPLETE: ${allTestCases.length} tests | ${successfulTabs}/${tabs.length} tabs | ${totalDuration.toFixed(1)}s`);

        res.json({
            result: allTestCases,
            summary: { totalTests: allTestCases.length, tabCount: tabs.length, successfulTabs, failedTabs: tabs.length - successfulTabs, totalDuration: `${totalDuration.toFixed(1)}s`, tabResults }
        });
    } catch (error) {
        console.error("❌ Per-tab generation error:", error);
        res.status(500).json({ error: error.message });
    }
});

// ============================================================
// 3. FILE UPLOAD — Extract text from PDF / DOCX / XLSX
// ============================================================
app.post("/extract-file", upload.single("file"), async (req, res) => {
    try {
        if (!req.file) return res.status(400).json({ error: "No file uploaded" });

        const { mimetype, originalname, buffer } = req.file;
        let extractedText = "";
        let tabs = [];
        let totalFields = 0;

        // XLSX — extract ALL tabs
        if (mimetype === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" || originalname.endsWith(".xlsx")) {
            const XLSX = require("xlsx");
            const workbook = XLSX.read(buffer, { type: "buffer" });
            const totalTabs = workbook.SheetNames.length;

            console.log(`📊 Excel "${originalname}" — ${totalTabs} tab(s)`);

            workbook.SheetNames.forEach((sheetName, index) => {
                const sheet = workbook.Sheets[sheetName];
                const data = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', blankrows: false });

                if (data.length <= 2) return;

                const fieldCount = data.filter(row => row[0] && String(row[0]).match(/[A-Z]{2,5}_[A-Z]?_?\d+/)).length;
                totalFields += fieldCount;

                let tabText = `\n${'='.repeat(80)}\nTAB ${index + 1} of ${totalTabs}: ${sheetName}\nFields: ${fieldCount}\n${'='.repeat(80)}\n\n`;
                data.forEach(row => {
                    const rowText = row.map(cell => String(cell || '')).join(' | ');
                    if (rowText.trim()) tabText += rowText + '\n';
                });
                tabText += `\n${'='.repeat(80)}\nEND OF TAB: ${sheetName}\n${'='.repeat(80)}\n\n`;

                tabs.push({ name: sheetName, index, fieldCount });
                extractedText += tabText;
            });

            console.log(`✅ Extracted ${tabs.length} tabs, ${totalFields} fields`);
        }
        // DOCX
        else if (mimetype === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" || originalname.endsWith(".docx")) {
            const result = await mammoth.convertToHtml({ buffer });
            extractedText = result.value
                .replace(/<table[^>]*>/gi, '\n--- Table ---\n')
                .replace(/<\/table>/gi, '\n--- End Table ---\n')
                .replace(/<tr[^>]*>/gi, '').replace(/<\/tr>/gi, '\n')
                .replace(/<td[^>]*>/gi, '').replace(/<\/td>/gi, ' | ')
                .replace(/<th[^>]*>/gi, '').replace(/<\/th>/gi, ' | ')
                .replace(/<p[^>]*>/gi, '').replace(/<\/p>/gi, '\n')
                .replace(/<[^>]+>/g, '').replace(/\n\s*\n/g, '\n').trim();
        }
        // PDF
        else if (mimetype === "application/pdf" || originalname.endsWith(".pdf")) {
            const result = await pdfParse(buffer);
            extractedText = result.text;
        }
        else {
            return res.status(400).json({ error: "Unsupported file type. Use PDF, DOCX, or XLSX." });
        }

        if (!extractedText || extractedText.trim() === "") {
            return res.status(400).json({ error: "Could not extract text from file." });
        }

        res.json({
            text: extractedText.trim(),
            tabCount: tabs.length || 0,
            tabs: tabs.length > 0 ? tabs.map(t => ({ name: t.name, fieldCount: t.fieldCount })) : undefined,
            totalFields: totalFields || undefined
        });
    } catch (err) {
        console.error("File extraction error:", err);
        res.status(500).json({ error: "Failed to extract file content." });
    }
});

// ============================================================
// 4. EXPORT — CSV download of test cases
// ============================================================
app.post("/export-csv", (req, res) => {
    try {
        const { testcases } = req.body;
        if (!testcases || !Array.isArray(testcases) || testcases.length === 0) {
            return res.status(400).json({ error: "No test cases to export" });
        }

        const headers = ['Test Case ID', 'Title', 'Preconditions', 'Test Steps', 'Expected Result', 'Priority', 'Category', 'Business Rules Validated'];
        const rows = testcases.map(tc => [
            tc.testCaseId || '',
            tc.title || '',
            tc.preconditions || '',
            (Array.isArray(tc.testSteps) ? tc.testSteps.join('\n') : tc.testSteps || ''),
            tc.expectedResult || '',
            tc.priority || '',
            tc.category || '',
            (Array.isArray(tc.businessRulesValidated) ? tc.businessRulesValidated.join(', ') : '')
        ]);

        const csv = [
            headers.join(','),
            ...rows.map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
        ].join('\n');

        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', 'attachment; filename="testcases.csv"');
        res.send(csv);
    } catch (err) {
        console.error("Export error:", err);
        res.status(500).json({ error: err.message });
    }
});

// ============================================================
// 5. REFINE — Improve a single test case based on feedback
// ============================================================
app.post("/refine-testcase", async (req, res) => {
    try {
        const { testcase, feedback } = req.body;

        const prompt = `You are a SENIOR QA ENGINEER. Improve this test case based on the feedback in JSON format.

CURRENT TEST CASE:
${JSON.stringify(testcase, null, 2)}

USER FEEDBACK:
${feedback}

RULES:
- Keep the same testCaseId
- Apply the feedback to improve steps, expected result, or other fields
- Do NOT fabricate credentials or data not mentioned
- Expected results should be based on actual business rules

Return the improved test case as a JSON object with same schema.
{"testcase": {improved test case object}}`;

        const response = await openai.chat.completions.create({
            model: "gpt-4o-mini",
            messages: [{ role: "user", content: prompt }],
            max_tokens: 4000,
            temperature: 0.3,
            response_format: { type: "json_object" }
        });

        const result = JSON.parse(response.choices[0].message.content);
        const refined = result.testcase || result;
        res.json({ result: normalizeTCs([refined])[0] });
    } catch (error) {
        console.error("Refine error:", error);
        res.status(500).json({ error: error.message });
    }
});

// ============================================================
// HELPER FUNCTIONS — Per-tab generation logic
// ============================================================

function extractTabsFromRequirement(text) {
    const tabs = [];
    const regex = /={70,}\nTAB (\d+) of \d+: (.*?)\nFields: (\d+)\n={70,}\n([\s\S]*?)={70,}\nEND OF TAB:/g;
    let match;
    while ((match = regex.exec(text)) !== null) {
        tabs.push({ index: parseInt(match[1]) - 1, name: match[2].trim(), fieldCount: parseInt(match[3]), text: match[4].trim() });
    }
    return tabs;
}

function calculateTestCountForTab(tab) {
    const fc = tab.fieldCount;
    if (fc === 0) return 3;
    if (fc <= 3) return 5;
    if (fc <= 7) return 8;
    if (fc <= 12) return 10;
    if (fc <= 18) return 12;
    if (fc <= 24) return 15;
    return Math.min(20, Math.ceil(fc * 0.8));
}

async function generateTestCasesForTab(tab, testCount, startingTestId, appUrl, testData) {
    let testDataSection = '';
    if (testData?.username && testData?.password) {
        testDataSection = `\nTEST DATA PROVIDED BY USER:\nUsername: ${testData.username}\nPassword: ${testData.password}\nIMPORTANT: Use ONLY these credentials. Do NOT invent others.\n`;
    } else {
        testDataSection = `\nNO TEST DATA PROVIDED: Do NOT fabricate usernames, passwords, or email addresses. Use "valid credentials" without inventing specific values.\n`;
    }

    const prompt = `You are a SENIOR QA ENGINEER creating test cases in JSON format.

SCREEN: ${tab.name}

REQUIREMENTS DOCUMENT:
${tab.text}
${testDataSection}
RULES:
1. Base ALL test steps and expected results ONLY on what is written in the requirements above
2. Use the EXACT field names, descriptions, and business rules from the document
3. Do NOT fabricate usernames, passwords, email addresses, draft IDs, or system internals
4. Expected results must match the business rules/validations in the document — do NOT cite DD IDs like SSD_D_030 in expected results, just describe the expected behavior naturally
5. Use exact terminology from the document (spelling, casing, button names)
6. Each test needs 5-8 clear steps based on the described functionality

TEST CASE SCHEMA:
{
  "testCaseId": "TC_XXX",
  "title": "Test scenario based on requirement",
  "preconditions": "Setup based on what document describes",
  "testSteps": ["1. Step grounded in document", "2. Step with exact field names", "... minimum 5 steps"],
  "structuredSteps": [
    {"action": "navigate", "target": "${appUrl || '[Application URL]'}", "value": ""},
    {"action": "click", "target": "exact button name from document", "value": ""}
  ],
  "expectedResult": "Expected outcome based on business rules — no DD ID references, just natural description",
  "businessRulesValidated": ["plain text description of the business rule tested"],
  "priority": "High|Medium|Low",
  "category": "Positive|Negative|Boundary|Validation|BusinessRule"
}

Generate EXACTLY ${testCount} test cases.
Start IDs from TC_${String(startingTestId).padStart(3, '0')}.

OUTPUT: {"testcases": [exactly ${testCount} objects]}
Return ONLY valid JSON. No markdown.`;

    const response = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [{ role: "user", content: prompt }],
        max_tokens: 16000,
        temperature: 0.2,
        response_format: { type: "json_object" }
    });

    const jsonResponse = JSON.parse(response.choices[0].message.content);
    if (!jsonResponse.testcases || !Array.isArray(jsonResponse.testcases)) {
        throw new Error('Invalid response format');
    }
    return normalizeTCs(jsonResponse.testcases);
}

// ============================================================
// START SERVER
// ============================================================
app.listen(5000, () => {
    console.log("🚀 TestForge Lite running on http://localhost:5000");
    console.log("✅ Features: Generate from Requirements | Per-Tab Excel | CSV Export | Refine");
});
