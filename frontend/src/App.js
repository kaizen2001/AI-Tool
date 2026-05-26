import React, { useState } from "react";
import BoltIcon from "@mui/icons-material/Bolt";
import CleaningServicesIcon from "@mui/icons-material/CleaningServices";
import EditIcon from "@mui/icons-material/Edit";
import SaveIcon from "@mui/icons-material/Save";
import FileDownloadIcon from "@mui/icons-material/FileDownload";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import DashboardIcon from "@mui/icons-material/Dashboard";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import axios from "axios";
import LinearProgress from "@mui/material/LinearProgress";
import Collapse from "@mui/material/Collapse";
import MuiTooltip from "@mui/material/Tooltip";
import IconButton from "@mui/material/IconButton";
import {
  TextField, Button, Card, CardContent, Typography, Box, Select, MenuItem,
  Chip, CircularProgress, Radio, RadioGroup, FormControlLabel, Alert,
} from "@mui/material";
import {
  PieChart, Pie, Cell, Tooltip, BarChart, Bar, XAxis, YAxis, ResponsiveContainer,
} from "recharts";

const API = "http://localhost:5000";

function App() {
  const [requirement, setRequirement] = useState("");
  const [testcases, setTestcases] = useState([]);
  const [originalTestcases, setOriginalTestcases] = useState([]);
  const [editedIds, setEditedIds] = useState(new Set());
  const [priorityFilter, setPriorityFilter] = useState("All");
  const [loading, setLoading] = useState(false);
  const [appUrl, setAppUrl] = useState("");
  const [testDataJson, setTestDataJson] = useState('{\n  "username": "",\n  "password": ""\n}');
  const [uploadedFileName, setUploadedFileName] = useState("");
  const [fileUploading, setFileUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [showTestcases, setShowTestcases] = useState(true);
  const [editingCell, setEditingCell] = useState(null);
  const [editValue, setEditValue] = useState("");
  const [generationMode, setGenerationMode] = useState("pertab");
  const [tabInfo, setTabInfo] = useState(null);
  const [showTestData, setShowTestData] = useState(false);

  // ======== Loading Skeleton ========
  const TestCaseSkeleton = () => (
    <Box mt={3}>
      <Typography variant="h6" color="white" mb={2} sx={{ opacity: 0.9, textAlign: "center" }}>
        ⚙️ Generating test cases... This may take {tabInfo && tabInfo.tabCount > 1 ? "3-8 minutes" : "10-30 seconds"}.
      </Typography>
      <Box sx={{ display: "grid", gridTemplateColumns: "80px 1fr 2fr 1fr 80px 80px", gap: 1, mb: 1, p: 1.5, background: "rgba(255,255,255,0.25)", borderRadius: "8px 8px 0 0" }}>
        {["ID", "Scenario", "Steps", "Expected", "Priority", "Category"].map((h, i) => (
          <Box key={i} sx={{ height: 20, background: "rgba(255,255,255,0.4)", borderRadius: "4px", animation: "pulse 1.5s ease-in-out infinite", animationDelay: `${i * 0.1}s` }} />
        ))}
      </Box>
      {[1, 2, 3, 4, 5, 6, 7].map((row) => (
        <Box key={row} sx={{ display: "grid", gridTemplateColumns: "80px 1fr 2fr 1fr 80px 80px", gap: 1, mb: 1, p: 1.5, background: "rgba(255,255,255,0.1)", borderRadius: "4px", border: "1px solid rgba(255,255,255,0.15)" }}>
          <Box sx={{ height: 20, background: "rgba(255,255,255,0.2)", borderRadius: "4px", animation: "pulse 1.5s ease-in-out infinite", animationDelay: `${row * 0.08}s` }} />
          <Box sx={{ height: 20, background: "rgba(255,255,255,0.15)", borderRadius: "4px", animation: "pulse 1.5s ease-in-out infinite", animationDelay: `${row * 0.08 + 0.1}s` }} />
          <Box sx={{ height: 60, background: "rgba(255,255,255,0.15)", borderRadius: "4px", animation: "pulse 1.5s ease-in-out infinite", animationDelay: `${row * 0.08 + 0.2}s` }} />
          <Box sx={{ height: 20, background: "rgba(255,255,255,0.15)", borderRadius: "4px", animation: "pulse 1.5s ease-in-out infinite", animationDelay: `${row * 0.08 + 0.3}s` }} />
          <Box sx={{ height: 20, background: "rgba(255,255,255,0.2)", borderRadius: "4px", animation: "pulse 1.5s ease-in-out infinite", animationDelay: `${row * 0.08 + 0.4}s` }} />
          <Box sx={{ height: 20, background: "rgba(255,255,255,0.2)", borderRadius: "4px", animation: "pulse 1.5s ease-in-out infinite", animationDelay: `${row * 0.08 + 0.5}s` }} />
        </Box>
      ))}
      <style>{`@keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.5; } }`}</style>
    </Box>
  );

  // ======== Section Header ========
  const SectionHeader = ({ title, count, isOpen, onToggle, extra }) => (
    <Box onClick={onToggle} sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: "rgba(255,255,255,0.12)", borderRadius: "12px", padding: "8px 14px", mb: isOpen ? 1.5 : 0, cursor: "pointer", transition: "background 0.2s ease", "&:hover": { background: "rgba(255,255,255,0.2)" } }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap" }}>
        <Typography variant="h6" color="white" sx={{ fontSize: "1rem", fontWeight: 600 }}>{title}</Typography>
        {count !== undefined && <Chip label={count} size="small" sx={{ background: "rgba(255,255,255,0.25)", color: "white", fontWeight: 600 }} />}
        {extra}
      </Box>
      <MuiTooltip title={isOpen ? "Collapse" : "Expand"}>
        <IconButton size="small" sx={{ color: "white" }}><ExpandMoreIcon sx={{ transform: isOpen ? "rotate(180deg)" : "rotate(0deg)", transition: "0.3s" }} /></IconButton>
      </MuiTooltip>
    </Box>
  );

  // ======== File Upload ========
  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const allowed = ["application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"];
    if (!allowed.includes(file.type) && !file.name.match(/\.(pdf|docx|xlsx)$/)) { alert("Only PDF, DOCX, and XLSX files are supported."); return; }
    setFileUploading(true); setUploadedFileName(file.name); setUploadProgress(0);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await axios.post(`${API}/extract-file`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
        onUploadProgress: (e) => setUploadProgress(Math.round((e.loaded * 100) / e.total)),
      });
      if (res.data.error) { alert("Error: " + res.data.error); setUploadedFileName(""); }
      else {
        setRequirement(res.data.text);
        if (res.data.tabCount && res.data.tabCount > 0) {
          setTabInfo({ tabCount: res.data.tabCount, tabs: res.data.tabs, totalFields: res.data.totalFields });
          alert(`📊 Detected ${res.data.tabCount} tabs with ${res.data.totalFields} total fields!\n\nRecommended: Use "Comprehensive Per-Tab" mode.`);
        } else { setTabInfo(null); }
      }
    } catch (err) { alert("Upload failed"); setUploadedFileName(""); }
    setFileUploading(false);
  };

  // ======== Generate ========
  const generateTestCases = async () => {
    setLoading(true);
    try {
      let parsedTestData = {};
      try { parsedTestData = JSON.parse(testDataJson); } catch {}
      const endpoint = generationMode === "pertab" && tabInfo && tabInfo.tabCount > 1 ? `${API}/generate-testcases-pertab` : `${API}/generate-testcases`;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30 * 60 * 1000);
      const res = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ requirement, appUrl, testData: parsedTestData }), signal: controller.signal });
      clearTimeout(timeoutId);
      const data = await res.json();
      if (data.summary) { alert(`✅ Generated ${data.summary.totalTests} test cases!\n📊 Covered ${data.summary.successfulTabs}/${data.summary.tabCount} tabs\n⏱️ Time: ${data.summary.totalDuration}`); }
      let tcs = [];
      if (Array.isArray(data.result)) tcs = data.result;
      else if (data.result?.testCases) tcs = data.result.testCases;
      else { alert("Invalid response"); setLoading(false); return; }
      setTestcases(tcs); setOriginalTestcases(JSON.parse(JSON.stringify(tcs))); setEditedIds(new Set()); setShowTestcases(true);
    } catch (err) {
      if (err.name === "AbortError") alert("Request timed out after 30 minutes.");
      else alert("Error: " + (err.message || "Unknown error"));
    }
    setLoading(false);
  };

  // ======== Export CSV ========
  const exportCSV = () => {
    if (testcases.length === 0) return;
    const headers = ["Test Case ID", "Title", "Preconditions", "Test Steps", "Expected Result", "Priority", "Category", "Business Rules Validated"];
    const rows = testcases.map(tc => [tc.testCaseId, tc.title, tc.preconditions || "", (tc.testSteps || []).join("\n"), tc.expectedResult, tc.priority, tc.category, (tc.businessRulesValidated || []).join(", ")]);
    const csv = [headers.join(","), ...rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
    a.download = `testcases_${new Date().toISOString().split("T")[0]}.csv`; a.click();
  };

  // ======== Copy to Clipboard ========
  const copyToClipboard = () => {
    const text = testcases.map(tc => `${tc.testCaseId}: ${tc.title}\nSteps:\n${(tc.testSteps || []).join("\n")}\nExpected: ${tc.expectedResult}\nPriority: ${tc.priority} | Category: ${tc.category}`).join("\n\n---\n\n");
    navigator.clipboard.writeText(text); alert("Copied to clipboard!");
  };

  // ======== Inline Edit ========
  const startEdit = (tcId, field) => {
    const tc = testcases.find(t => t.testCaseId === tcId);
    if (!tc) return;
    setEditingCell({ tcId, field }); setEditValue(field === "testSteps" ? (tc.testSteps || []).join("\n") : tc[field] || "");
  };
  const saveEdit = () => {
    if (!editingCell) return;
    const { tcId, field } = editingCell;
    setTestcases(prev => prev.map(tc => {
      if (tc.testCaseId !== tcId) return tc;
      const updated = { ...tc };
      if (field === "testSteps") updated.testSteps = editValue.split("\n").filter(s => s.trim());
      else updated[field] = editValue;
      return updated;
    }));
    setEditedIds(prev => new Set(prev).add(tcId)); setEditingCell(null); setEditValue("");
  };
  const cancelEdit = () => { setEditingCell(null); setEditValue(""); };
  const clearAll = () => { setRequirement(""); setTestcases([]); setOriginalTestcases([]); setUploadedFileName(""); setTabInfo(null); setEditedIds(new Set()); };

  // ======== Filter & Charts ========
  const filtered = priorityFilter === "All" ? testcases : testcases.filter(tc => tc.priority === priorityFilter);
  const categoryData = Object.entries(testcases.reduce((acc, tc) => { acc[tc.category] = (acc[tc.category] || 0) + 1; return acc; }, {})).map(([name, value]) => ({ name, value }));
  const priorityData = Object.entries(testcases.reduce((acc, tc) => { acc[tc.priority] = (acc[tc.priority] || 0) + 1; return acc; }, {})).map(([name, value]) => ({ name, value }));
  const COLORS_PIE = ["#42a5f5", "#66bb6a", "#ffa726", "#ef5350", "#ab47bc", "#26c6da"];

  // ======== Styles (matching original) ========
  const glassCard = { borderRadius: 4, backdropFilter: "blur(20px)", background: "rgba(255,255,255,0.15)", boxShadow: "0 8px 30px rgba(0,0,0,0.3)", border: "1px solid rgba(255,255,255,0.2)", color: "white" };
  const inputSx = { "& .MuiOutlinedInput-root": { background: "rgba(255,255,255,0.15)", borderRadius: "12px", color: "white" }, "& .MuiInputLabel-root": { color: "rgba(255,255,255,0.9)", fontWeight: 500 }, "& .MuiInputLabel-root.Mui-focused": { color: "#42a5f5" }, "& .MuiInputBase-input::placeholder": { color: "rgba(255,255,255,0.7)" } };
  const primaryBtn = { borderRadius: "25px", background: "linear-gradient(45deg, #42a5f5, #478ed1)", textTransform: "none", fontWeight: "bold", boxShadow: "0 4px 15px rgba(0,0,0,0.3)", "&:hover": { transform: "translateY(-2px)", boxShadow: "0 8px 20px rgba(0,0,0,0.4)" } };
  const secondaryBtn = { borderRadius: "25px", background: "linear-gradient(45deg, #5c6bc0, #7986cb)", textTransform: "none", color: "white", "&:hover": { transform: "translateY(-2px)" } };
  const successBtn = { borderRadius: "25px", background: "linear-gradient(45deg, #43a047, #66bb6a)", textTransform: "none", color: "white", fontWeight: "bold", "&:hover": { transform: "translateY(-2px)" } };
  const thStyle = { padding: "12px", border: "1px solid rgba(255,255,255,0.3)", textAlign: "left", color: "white" };
  const tdStyle = { padding: "10px", border: "1px solid rgba(255,255,255,0.2)", color: "white", verticalAlign: "top" };

  // ============================================================
  // RENDER
  // ============================================================
  return (
    <Box sx={{ display: "flex", height: "100vh", background: "linear-gradient(135deg, #1e3c72, #2a5298)" }}>
      {/* SIDEBAR */}
      <Box sx={{
        width: 240, p: 2, color: "white",
        background: "rgba(255,255,255,0.1)", backdropFilter: "blur(15px)",
        borderRight: "1px solid rgba(255,255,255,0.2)",
        "& .MuiButton-root": { color: "white", justifyContent: "flex-start", borderRadius: "10px", marginBottom: "8px", transition: "all 0.3s ease", "&:hover": { background: "rgba(255,255,255,0.2)", transform: "translateX(5px)" } },
        "& .active": { background: "rgba(255,255,255,0.25)", borderRadius: "10px", boxShadow: "0 0 10px rgba(255,255,255,0.3)" },
      }}>
        <Typography variant="h6" mb={2}>🚀 TestForge AI</Typography>
        <Button startIcon={<DashboardIcon />} fullWidth className="active">Test Generator</Button>
      </Box>

      {/* MAIN CONTENT */}
      <Box sx={{ flex: 1, p: 3, overflow: "auto" }}>
        <Card sx={glassCard}>
          <CardContent>
            <Typography variant="h6" color="white">Test Case Generator</Typography>

            {/* App URL */}
            <Box mt={2}>
              <TextField fullWidth label="Application URL" placeholder="https://example.com" value={appUrl} onChange={(e) => setAppUrl(e.target.value)} sx={inputSx} />
            </Box>

            {/* Requirement Text */}
            <TextField fullWidth multiline rows={3} value={requirement} onChange={(e) => setRequirement(e.target.value)} placeholder="Paste requirement / user story / acceptance criteria here..." sx={{ mt: 2, ...inputSx }} />

            {/* File Upload */}
            <Box mt={2} sx={{ display: "flex", alignItems: "center", gap: 2, p: "12px 16px", borderRadius: "12px", background: "rgba(255,255,255,0.1)", border: "1px dashed rgba(255,255,255,0.4)" }}>
              <Typography color="rgba(255,255,255,0.8)" fontSize={14}>📎 Upload requirement file:</Typography>
              <Button variant="contained" component="label" size="small" sx={{ borderRadius: "20px", textTransform: "none", background: "rgba(66,165,245,0.5)" }}>
                Choose File
                <input type="file" hidden accept=".pdf,.docx,.xlsx" onChange={handleFileUpload} />
              </Button>
              {uploadedFileName && (
                <Chip label={uploadedFileName} onDelete={() => { setUploadedFileName(""); setRequirement(""); setTabInfo(null); }} sx={{ background: "rgba(76,175,80,0.4)", color: "white" }} />
              )}
            </Box>
            {fileUploading && <LinearProgress variant="determinate" value={uploadProgress} sx={{ mt: 1 }} />}

            {/* Test Data Accordion */}
            <Box mt={2} sx={{ background: "rgba(255,255,255,0.08)", borderRadius: "12px", overflow: "hidden" }}>
              <Box onClick={() => setShowTestData(!showTestData)} sx={{ p: 1.5, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "space-between", "&:hover": { background: "rgba(255,255,255,0.05)" } }}>
                <Typography color="white">🔑 Test Data (credentials, sample inputs) — JSON format</Typography>
                <ExpandMoreIcon sx={{ color: "white", transform: showTestData ? "rotate(180deg)" : "rotate(0deg)", transition: "0.3s" }} />
              </Box>
              <Collapse in={showTestData}>
                <Box sx={{ p: 2, pt: 0 }}>
                  <Typography fontSize={12} color="rgba(255,255,255,0.7)" mb={1}>Provide credentials and sample data for AI to generate executable tests.</Typography>
                  <TextField fullWidth multiline rows={4} value={testDataJson} onChange={(e) => setTestDataJson(e.target.value)} sx={inputSx} />
                </Box>
              </Collapse>
            </Box>

            {/* Generation Mode Selection */}
            <Box mt={2} mb={2}>
              <Typography fontSize={14} color="rgba(255,255,255,0.9)" fontWeight={600} mb={1}>Generation Mode:</Typography>
              <RadioGroup value={generationMode} onChange={(e) => setGenerationMode(e.target.value)}>
                <FormControlLabel value="quick" control={<Radio sx={{ color: "rgba(255,255,255,0.6)", "&.Mui-checked": { color: "#66bb6a" } }} />} label={
                  <Box><Typography fontSize={13} color="white">Quick Generation (15-20 tests, ~30s)</Typography><Typography fontSize={11} color="rgba(255,255,255,0.6)">Best for: Small documents, single screens</Typography></Box>
                } />
                <FormControlLabel value="pertab" control={<Radio sx={{ color: "rgba(255,255,255,0.6)", "&.Mui-checked": { color: "#66bb6a" } }} />} label={
                  <Box><Typography fontSize={13} color="white">Comprehensive Per-Tab ({tabInfo ? `~${Math.ceil(tabInfo.totalFields * 0.8)} tests` : "200+ tests"}, ~3-8 mins) ⭐ Recommended</Typography><Typography fontSize={11} color="rgba(255,255,255,0.6)">{tabInfo ? `Multi-tab Excel (${tabInfo.tabCount} tabs, ${tabInfo.totalFields} fields detected)` : "Best for: Large Excel files with multiple tabs"}</Typography></Box>
                } />
              </RadioGroup>
              {tabInfo && tabInfo.tabCount > 1 && (
                <Alert severity="info" sx={{ mt: 1, fontSize: 12 }}>📊 Your Excel file has <strong>{tabInfo.tabCount} tabs</strong> with <strong>{tabInfo.totalFields} fields</strong>. Per-tab mode will generate comprehensive coverage for each screen.</Alert>
              )}
            </Box>

            {/* Action Buttons */}
            <Box mt={2} display="flex" gap={2} flexWrap="wrap" alignItems="center">
              <Button variant="contained" startIcon={loading ? <CircularProgress size={18} color="inherit" /> : <BoltIcon />} onClick={generateTestCases} disabled={loading || !requirement.trim()} sx={primaryBtn}>
                {loading ? "Generating..." : "Generate"}
              </Button>
              <Button variant="contained" startIcon={<CleaningServicesIcon />} onClick={clearAll} sx={secondaryBtn}>Clear</Button>
              {testcases.length > 0 && (
                <>
                  <Button variant="contained" startIcon={<ContentCopyIcon />} onClick={copyToClipboard} sx={secondaryBtn}>Copy</Button>
                  <Button variant="contained" startIcon={<FileDownloadIcon />} onClick={exportCSV} sx={successBtn}>Export CSV</Button>
                </>
              )}
            </Box>

            {/* SKELETON WHILE LOADING */}
            {loading && <TestCaseSkeleton />}

            {/* GENERATED TEST CASES TABLE */}
            {!loading && testcases.length > 0 && (
              <Box mt={3}>
                <SectionHeader
                  title="📋 Generated Test Cases"
                  count={filtered.length}
                  isOpen={showTestcases}
                  onToggle={() => setShowTestcases(p => !p)}
                  extra={
                    <Select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} size="small" onClick={(e) => e.stopPropagation()}
                      sx={{ color: "white", background: "rgba(255,255,255,0.15)", borderRadius: "8px", fontSize: 13, minWidth: 90, "& .MuiSelect-icon": { color: "white" } }}>
                      {["All", "High", "Medium", "Low"].map(p => <MenuItem key={p} value={p}>{p}</MenuItem>)}
                    </Select>
                  }
                />

                <Collapse in={showTestcases} timeout={300} unmountOnExit>
                  <Box sx={{ overflowX: "auto", mt: 1 }}>
                    <table style={{ width: "100%", borderCollapse: "collapse" }}>
                      <thead>
                        <tr style={{ background: "rgba(66,165,245,0.3)" }}>
                          <th style={{ ...thStyle, width: "80px" }}>ID</th>
                          <th style={{ ...thStyle, width: "20%" }}>Title</th>
                          <th style={{ ...thStyle, width: "35%" }}>Test Steps</th>
                          <th style={{ ...thStyle, width: "25%" }}>Expected Result</th>
                          <th style={{ ...thStyle, width: "80px" }}>Priority</th>
                          <th style={{ ...thStyle, width: "80px" }}>Category</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filtered.map((tc, idx) => (
                          <tr key={tc.testCaseId} style={{ background: idx % 2 === 0 ? "rgba(255,255,255,0.06)" : "transparent" }}>
                            <td style={tdStyle}><Typography fontSize={12} fontWeight={600}>{tc.testCaseId}</Typography></td>
                            <td style={{ ...tdStyle, cursor: "pointer" }} onClick={() => startEdit(tc.testCaseId, "title")}>
                              {editingCell?.tcId === tc.testCaseId && editingCell?.field === "title" ? (
                                <Box><TextField multiline fullWidth size="small" value={editValue} onChange={(e) => setEditValue(e.target.value)} sx={inputSx} autoFocus />
                                  <Box mt={0.5} display="flex" gap={0.5}><Button size="small" onClick={saveEdit} sx={{ color: "#66bb6a", minWidth: 0 }}><SaveIcon fontSize="small" /></Button><Button size="small" onClick={cancelEdit} sx={{ color: "#ef5350", minWidth: 0 }}>✕</Button></Box></Box>
                              ) : (<Typography fontSize={12}>{tc.title}{editedIds.has(tc.testCaseId) && <EditIcon sx={{ ml: 0.5, fontSize: 12, color: "#ffa726" }} />}</Typography>)}
                            </td>
                            <td style={{ ...tdStyle, cursor: "pointer" }} onClick={() => startEdit(tc.testCaseId, "testSteps")}>
                              {editingCell?.tcId === tc.testCaseId && editingCell?.field === "testSteps" ? (
                                <Box><TextField multiline fullWidth size="small" value={editValue} onChange={(e) => setEditValue(e.target.value)} sx={inputSx} autoFocus rows={5} />
                                  <Box mt={0.5} display="flex" gap={0.5}><Button size="small" onClick={saveEdit} sx={{ color: "#66bb6a", minWidth: 0 }}><SaveIcon fontSize="small" /></Button><Button size="small" onClick={cancelEdit} sx={{ color: "#ef5350", minWidth: 0 }}>✕</Button></Box></Box>
                              ) : (<Box>{(tc.testSteps || []).map((step, i) => <Typography key={i} fontSize={11} sx={{ mb: 0.3 }}>{step}</Typography>)}</Box>)}
                            </td>
                            <td style={{ ...tdStyle, cursor: "pointer" }} onClick={() => startEdit(tc.testCaseId, "expectedResult")}>
                              {editingCell?.tcId === tc.testCaseId && editingCell?.field === "expectedResult" ? (
                                <Box><TextField multiline fullWidth size="small" value={editValue} onChange={(e) => setEditValue(e.target.value)} sx={inputSx} autoFocus rows={3} />
                                  <Box mt={0.5} display="flex" gap={0.5}><Button size="small" onClick={saveEdit} sx={{ color: "#66bb6a", minWidth: 0 }}><SaveIcon fontSize="small" /></Button><Button size="small" onClick={cancelEdit} sx={{ color: "#ef5350", minWidth: 0 }}>✕</Button></Box></Box>
                              ) : (<Typography fontSize={12}>{tc.expectedResult}</Typography>)}
                            </td>
                            <td style={tdStyle}><Chip label={tc.priority} size="small" sx={{ background: tc.priority === "High" ? "rgba(244,67,54,0.4)" : tc.priority === "Medium" ? "rgba(255,152,0,0.4)" : "rgba(76,175,80,0.4)", color: "white", fontSize: 11 }} /></td>
                            <td style={tdStyle}><Chip label={tc.category} size="small" sx={{ background: "rgba(255,255,255,0.15)", color: "white", fontSize: 11 }} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </Box>

                  {/* Charts */}
                  <Box mt={3} display="flex" gap={3} flexWrap="wrap" justifyContent="center">
                    <Box sx={{ background: "rgba(255,255,255,0.08)", borderRadius: "16px", p: 2, minWidth: 280 }}>
                      <Typography color="white" fontSize={14} fontWeight={600} textAlign="center" mb={1}>By Category</Typography>
                      <ResponsiveContainer width="100%" height={200}>
                        <PieChart><Pie data={categoryData} cx="50%" cy="50%" outerRadius={70} dataKey="value" label={({ name, value }) => `${name}: ${value}`}>
                          {categoryData.map((_, i) => <Cell key={i} fill={COLORS_PIE[i % COLORS_PIE.length]} />)}
                        </Pie><Tooltip /></PieChart>
                      </ResponsiveContainer>
                    </Box>
                    <Box sx={{ background: "rgba(255,255,255,0.08)", borderRadius: "16px", p: 2, minWidth: 280 }}>
                      <Typography color="white" fontSize={14} fontWeight={600} textAlign="center" mb={1}>By Priority</Typography>
                      <ResponsiveContainer width="100%" height={200}>
                        <BarChart data={priorityData}><XAxis dataKey="name" tick={{ fill: "white", fontSize: 12 }} /><YAxis tick={{ fill: "white", fontSize: 12 }} /><Bar dataKey="value" fill="#42a5f5" radius={[8, 8, 0, 0]} /><Tooltip /></BarChart>
                      </ResponsiveContainer>
                    </Box>
                  </Box>
                </Collapse>
              </Box>
            )}
          </CardContent>
        </Card>
      </Box>
    </Box>
  );
}

export default App;
