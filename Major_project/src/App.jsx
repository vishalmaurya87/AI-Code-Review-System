import Editor from "@monaco-editor/react";
import { useState } from "react";
import "./App.css";

const starterCode = `function calculateTotal(price, quantity) {
  var total = price * quantity;

  console.log("Total:", total);

  return total;
}

// TODO: Add input validation
calculateTotal(100, 5);`;

function App() {
  const [activePage, setActivePage] = useState("Dashboard");
  const [code, setCode] = useState(starterCode);
  const [language, setLanguage] = useState("JavaScript");
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [fileName, setFileName] = useState("Untitled.js");

  const analyzeCode = async () => {
    if (!code.trim()) {
      alert("Please enter some code before analysis.");
      return;
    }

    try {
      // Send source code to Express backend
      const response = await fetch("http://localhost:5000/api/review/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          code: code,
          language: language,
          fileName: fileName,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Analysis failed.");
      }

      // Convert backend response into our frontend format
      const analysis = {
        id: Date.now(),
        fileName: data.fileName,
        language: data.language,
        score: data.riskScore,
        issues: data.issues,
        total: data.totalIssues,
        date: new Date().toLocaleString(),
      };

      // Update results and history
      setResult(analysis);
      setHistory((prev) => [analysis, ...prev]);
      setActivePage("Results");
    } catch (error) {
      console.error("Code analysis error:", error);
      alert(
        error.message ||
          "Unable to connect to the backend. Please check your server.",
      );
    }
  };

  const handleFileUpload = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();

    reader.onload = (e) => {
      setCode(String(e.target.result || ""));
      setFileName(file.name);

      const extension = file.name.split(".").pop()?.toLowerCase();
      const languages = {
        js: "JavaScript",
        jsx: "JavaScript",
        py: "Python",
        java: "Java",
        cpp: "C++",
        c: "C",
        ts: "TypeScript",
        tsx: "TypeScript",
      };

      if (languages[extension]) setLanguage(languages[extension]);
      setResult(null);
    };

    reader.readAsText(file);
    event.target.value = "";
  };

  const openReview = () => {
    setActivePage("Code Review");
    setResult(null);
  };

  const scoreLabel = (score) => {
    if (score >= 60) return "High Risk";
    if (score >= 25) return "Medium Risk";
    return "Low Risk";
  };

  const navigation = [
    { name: "Dashboard", icon: "▦" },
    { name: "Code Review", icon: "⌘" },
    { name: "Review History", icon: "◷" },
  ];

  return (
    <div className="app-layout">
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">C</div>
          <div>
            <h2>
              CodeReview<span>AI</span>
            </h2>
            <p>DEVELOPER TOOLKIT</p>
          </div>
        </div>

        <div className="nav-label">WORKSPACE</div>

        <nav className="navigation">
          {navigation.map((item) => (
            <button
              key={item.name}
              className={`nav-item ${activePage === item.name ? "active" : ""}`}
              onClick={() => setActivePage(item.name)}
            >
              <span className="nav-icon">{item.icon}</span>
              {item.name}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon">✦</div>
            <h4>AI Code Assistant</h4>
            <p>Smarter code reviews are coming soon.</p>
          </div>

          <div className="user-profile">
            <div className="avatar">V</div>
            <div className="user-info">
              <strong>Vishal Maurya</strong>
              <span>Project Admin</span>
            </div>
            <span className="profile-dots">•••</span>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="main-content">
        {/* Topbar */}
        <header className="topbar">
          <div>
            <p className="breadcrumb">
              Workspace / <span>{activePage}</span>
            </p>
            <h2>{activePage}</h2>
          </div>

          <div className="topbar-right">
            <span className="system-status">
              <span className="status-dot"></span>
              System Online
            </span>
            <div className="top-avatar">V</div>
          </div>
        </header>

        <div className="page-content">
          {/* Dashboard */}
          {activePage === "Dashboard" && (
            <>
              <section className="welcome-section">
                <div>
                  <h1>Welcome back, Vishal 👋</h1>
                  <p>Here's what's happening with your code quality today.</p>
                </div>
                <button className="primary-btn" onClick={openReview}>
                  + New Code Review
                </button>
              </section>

              <section className="stats-grid">
                <div className="stat-card">
                  <div className="stat-top">
                    <span>Total Reviews</span>
                    <span className="stat-icon blue">⌘</span>
                  </div>
                  <h2>{history.length}</h2>
                  <p>Reviews in this session</p>
                </div>

                <div className="stat-card">
                  <div className="stat-top">
                    <span>Issues Detected</span>
                    <span className="stat-icon orange">⚠</span>
                  </div>
                  <h2>{history.reduce((sum, item) => sum + item.total, 0)}</h2>
                  <p>Across analyzed submissions</p>
                </div>

                <div className="stat-card">
                  <div className="stat-top">
                    <span>Average Risk Score</span>
                    <span className="stat-icon purple">◈</span>
                  </div>
                  <h2>
                    {history.length
                      ? Math.round(
                          history.reduce((sum, item) => sum + item.score, 0) /
                            history.length,
                        )
                      : 0}
                    <small>/100</small>
                  </h2>
                  <p>Based on session analyses</p>
                </div>

                <div className="stat-card">
                  <div className="stat-top">
                    <span>Completed Reviews</span>
                    <span className="stat-icon green">✓</span>
                  </div>
                  <h2>{history.length}</h2>
                  <p>Analysis completed</p>
                </div>
              </section>

              <section className="dashboard-grid">
                <div className="panel quick-panel">
                  <div className="panel-heading">
                    <div>
                      <h3>Start a Code Review</h3>
                      <p>Analyze your source code for potential issues.</p>
                    </div>
                    <span className="panel-icon">⌘</span>
                  </div>

                  <div className="quick-content">
                    <div className="code-preview">
                      <div className="code-preview-header">
                        <span>● ● ●</span>
                        <span>example.js</span>
                        <span>JavaScript</span>
                      </div>
                      <pre>{starterCode}</pre>
                    </div>

                    <button
                      className="primary-btn full-btn"
                      onClick={openReview}
                    >
                      Open Code Editor →
                    </button>
                  </div>
                </div>

                <div className="panel activity-panel">
                  <div className="panel-heading">
                    <div>
                      <h3>Recent Activity</h3>
                      <p>Your latest code analyses.</p>
                    </div>
                    <button
                      className="text-btn"
                      onClick={() => setActivePage("Review History")}
                    >
                      View all
                    </button>
                  </div>

                  {history.length === 0 ? (
                    <div className="empty-state">
                      <span>◷</span>
                      <h4>No activity yet</h4>
                      <p>Your code review history will appear here.</p>
                    </div>
                  ) : (
                    <div className="activity-list">
                      {history.slice(0, 4).map((item) => (
                        <div className="activity-item" key={item.id}>
                          <div className="activity-file">JS</div>
                          <div className="activity-details">
                            <strong>{item.fileName}</strong>
                            <span>
                              {item.total} issues · {item.date}
                            </span>
                          </div>
                          <span
                            className={`risk-pill ${item.score >= 60 ? "high" : item.score >= 25 ? "medium" : "low"}`}
                          >
                            {item.score}/100
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>

              <section className="panel features-panel">
                <div className="panel-heading">
                  <div>
                    <h3>What CodeReview AI offers</h3>
                    <p>Tools designed to help developers write better code.</p>
                  </div>
                </div>

                <div className="features-grid">
                  <div className="feature-item">
                    <span className="feature-icon blue">⌘</span>
                    <h4>Code Analysis</h4>
                    <p>
                      Inspect source code for potential bugs and quality issues.
                    </p>
                  </div>
                  <div className="feature-item">
                    <span className="feature-icon purple">✦</span>
                    <h4>AI Review Comments</h4>
                    <p>Generate explanations and improvement suggestions.</p>
                  </div>
                  <div className="feature-item">
                    <span className="feature-icon orange">◈</span>
                    <h4>Risk Assessment</h4>
                    <p>
                      Understand potential risks with a score from 0 to 100.
                    </p>
                  </div>
                  <div className="feature-item">
                    <span className="feature-icon green">◷</span>
                    <h4>Review History</h4>
                    <p>Keep track of previous code analysis reports.</p>
                  </div>
                </div>
              </section>
            </>
          )}

          {/* Code Review Workspace */}
          {activePage === "Code Review" && (
            <section className="workspace-page">
              <div className="section-intro">
                <div>
                  <h1>Code Review Workspace</h1>
                  <p>Submit your source code to begin an analysis.</p>
                </div>
                <span className="demo-label">FRONTEND DEMO</span>
              </div>

              <div className="panel editor-panel">
                <div className="editor-toolbar">
                  <div className="editor-file">
                    <span className="file-icon">JS</span>
                    <input
                      className="file-name-input"
                      value={fileName}
                      onChange={(e) => setFileName(e.target.value)}
                      aria-label="File name"
                    />
                  </div>

                  <div className="editor-options">
                    <select
                      value={language}
                      onChange={(e) => {
                        const selectedLanguage = e.target.value;
                        setLanguage(selectedLanguage);

                        const extensions = {
                          JavaScript: "js",
                          Python: "py",
                          Java: "java",
                          "C++": "cpp",
                          C: "c",
                          TypeScript: "ts",
                        };

                        setFileName(
                          `Untitled.${extensions[selectedLanguage] || "txt"}`,
                        );
                      }}
                    >
                      <option>JavaScript</option>
                      <option>Python</option>
                      <option>Java</option>
                      <option>C++</option>
                      <option>C</option>
                      <option>TypeScript</option>
                    </select>

                    <label className="upload-btn">
                      ↑ Upload File
                      <input
                        type="file"
                        accept=".js,.jsx,.ts,.tsx,.py,.java,.cpp,.c,.txt"
                        onChange={handleFileUpload}
                        hidden
                      />
                    </label>
                  </div>
                </div>

                <div className="monaco-container">
                  <Editor
                    height="400px"
                    language={
                      {
                        JavaScript: "javascript",
                        Python: "python",
                        Java: "java",
                        "C++": "cpp",
                        C: "c",
                        TypeScript: "typescript",
                      }[language]
                    }
                    theme="vs-dark"
                    value={code}
                    onChange={(value) => setCode(value || "")}
                    options={{
                      minimap: { enabled: true },
                      fontSize: 14,
                      lineNumbers: "on",
                      automaticLayout: true,
                      scrollBeyondLastLine: false,
                      tabSize: 2,
                      wordWrap: "on",
                      padding: { top: 15 },
                    }}
                  />
                </div>

                <div className="editor-footer">
                  <span>
                    {code.split("\n").length} lines · {code.length} characters
                  </span>
                  <span>{language}</span>
                </div>
              </div>

              <div className="analyze-row">
                <p>
                  ✦ Your code will be checked using demo rules in this version.
                </p>
                <button
                  className="primary-btn analyze-btn"
                  onClick={analyzeCode}
                >
                  ✦ Analyze Code
                </button>
              </div>
            </section>
          )}

          {/* Results */}
          {activePage === "Results" && result && (
            <section className="results-page">
              <div className="section-intro">
                <div>
                  <h1>Analysis Results</h1>
                  <p>Review summary for {result.fileName}</p>
                </div>
                <button className="secondary-btn" onClick={openReview}>
                  ← Back to Editor
                </button>
              </div>

              <div className="result-summary-grid">
                <div className="panel risk-card">
                  <span className="result-label">CODE RISK SCORE</span>
                  <div className="score-number">
                    {result.score}
                    <small>/100</small>
                  </div>
                  <span
                    className={`risk-pill ${result.score >= 60 ? "high" : result.score >= 25 ? "medium" : "low"}`}
                  >
                    {scoreLabel(result.score)}
                  </span>
                  <p>Demo score based on detected rule matches.</p>
                </div>

                <div className="panel issue-summary">
                  <h3>Issue Summary</h3>
                  <div className="issue-counts">
                    <div>
                      <strong>{result.total}</strong>
                      <span>Total Issues</span>
                    </div>
                    <div>
                      <strong>
                        {
                          result.issues.filter((i) => i.severity === "High")
                            .length
                        }
                      </strong>
                      <span>High</span>
                    </div>
                    <div>
                      <strong>
                        {
                          result.issues.filter((i) => i.severity === "Medium")
                            .length
                        }
                      </strong>
                      <span>Medium</span>
                    </div>
                    <div>
                      <strong>
                        {
                          result.issues.filter((i) => i.severity === "Low")
                            .length
                        }
                      </strong>
                      <span>Low</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="panel issues-panel">
                <div className="panel-heading">
                  <div>
                    <h3>Detected Issues & Suggestions</h3>
                    <p>Review each finding and its suggested improvement.</p>
                  </div>
                </div>

                {result.issues.length === 0 ? (
                  <div className="empty-state">
                    <span>✓</span>
                    <h4>No demo-rule issues detected!</h4>
                    <p>
                      This does not guarantee that the code is bug-free or
                      secure.
                    </p>
                  </div>
                ) : (
                  <div className="issue-list">
                    {result.issues.map((issue, index) => (
                      <div
                        className="issue-item"
                        key={`${issue.title}-${index}`}
                      >
                        <div className="issue-line">L{issue.line}</div>
                        <div className="issue-content">
                          <div className="issue-title-row">
                            <h4>{issue.title}</h4>
                            <span
                              className={`severity ${issue.severity.toLowerCase()}`}
                            >
                              {issue.severity}
                            </span>
                          </div>
                          <p>{issue.description}</p>
                          <div className="suggestion">
                            <strong>Suggestion:</strong> {issue.suggestion}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <p className="demo-disclaimer">
                This is a preliminary frontend demonstration, not a full
                security or ML-powered code review.
              </p>
            </section>
          )}

          {/* Review History */}
          {activePage === "Review History" && (
            <section className="history-page">
              <div className="section-intro">
                <div>
                  <h1>Review History</h1>
                  <p>View your code analysis activity in this session.</p>
                </div>
                <button className="primary-btn" onClick={openReview}>
                  + New Review
                </button>
              </div>

              <div className="panel history-panel">
                {history.length === 0 ? (
                  <div className="empty-state">
                    <span>◷</span>
                    <h4>No reviews found</h4>
                    <p>Submit your first code review to see it here.</p>
                    <button className="primary-btn" onClick={openReview}>
                      Start Code Review
                    </button>
                  </div>
                ) : (
                  <div className="history-table-wrap">
                    <table className="history-table">
                      <thead>
                        <tr>
                          <th>FILE NAME</th>
                          <th>LANGUAGE</th>
                          <th>ISSUES</th>
                          <th>RISK SCORE</th>
                          <th>DATE</th>
                          <th>ACTION</th>
                        </tr>
                      </thead>
                      <tbody>
                        {history.map((item) => (
                          <tr key={item.id}>
                            <td>{item.fileName}</td>
                            <td>{item.language}</td>
                            <td>{item.total}</td>
                            <td>
                              <span
                                className={`risk-pill ${item.score >= 60 ? "high" : item.score >= 25 ? "medium" : "low"}`}
                              >
                                {item.score}/100
                              </span>
                            </td>
                            <td>{item.date}</td>
                            <td>
                              <button
                                className="text-btn"
                                onClick={() => {
                                  setResult(item);
                                  setActivePage("Results");
                                }}
                              >
                                View Report
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </section>
          )}
        </div>

        <footer className="footer">
          <span>© 2026 CodeReview AI</span>
          <span>
            Built for better code quality{" "}
            <span className="footer-heart">♥</span>
          </span>
        </footer>
      </main>
    </div>
  );
}

export default App;
