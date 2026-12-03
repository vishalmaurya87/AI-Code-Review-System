const express = require("express");
const cors = require("cors");
require("dotenv").config();

const app = express();

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.send("CodeSage Backend is running!");
});

app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "Backend is working successfully!",
  });
});

// Find the actual line of a Python import or function declaration
function findPythonDeclarationLine(code, type, name) {
  const lines = code.split("\n");

  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];

    let pattern;

    if (type === "import") {
      pattern = new RegExp(`^\\s*(?:import\\s+${name}\\b|from\\s+${name}\\b)`);
    } else {
      pattern = new RegExp(`^\\s*(?:async\\s+)?def\\s+${name}\\s*\\(`);
    }

    if (pattern.test(line)) {
      return index + 1;
    }
  }

  return 1;
}

// Rule-based code analysis
function analyzeCode(code, language) {
  const lines = code.split("\n");
  const issues = [];

  const addIssue = (line, title, severity, description, suggestion) => {
    issues.push({
      line,
      title,
      severity,
      description,
      suggestion,
    });
  };

  lines.forEach((line, index) => {
    const lineNumber = index + 1;

    if (/\b(TODO|FIXME)\b/i.test(line)) {
      addIssue(
        lineNumber,
        "Incomplete code detected",
        "Medium",
        "A TODO or FIXME comment indicates unfinished work.",
        "Review and complete the pending implementation.",
      );
    }

    if (language === "JavaScript" || language === "TypeScript") {
      if (/\bvar\s+\w+/.test(line)) {
        addIssue(
          lineNumber,
          "Use of var declaration",
          "Low",
          "var has function scope and can lead to unexpected variable behavior.",
          "Prefer const or let for clearer variable scoping.",
        );
      }

      if (/console\.log\s*\(/.test(line)) {
        addIssue(
          lineNumber,
          "Console statement found",
          "Low",
          "Debugging statements may be left in production code.",
          "Remove unnecessary console.log() statements before deployment.",
        );
      }

      if (/\beval\s*\(/.test(line)) {
        addIssue(
          lineNumber,
          "Potentially unsafe eval() usage",
          "High",
          "eval() executes dynamic code and can introduce security risks.",
          "Avoid eval(). Use safer alternatives such as JSON.parse() where appropriate.",
        );
      }
    }

    if (language === "Python") {
      const importMatch = line.match(/^\s*import\s+([a-zA-Z_]\w*)/);

      if (importMatch) {
        const importedModule = importMatch[1];

        const usedElsewhere = lines.some(
          (otherLine, otherIndex) =>
            otherIndex !== index &&
            new RegExp(`\\b${importedModule}\\b`).test(otherLine),
        );

        if (!usedElsewhere) {
          addIssue(
            lineNumber,
            "Potentially unused import",
            "Low",
            `The imported module '${importedModule}' does not appear elsewhere in the code.`,
            `Remove the unused import '${importedModule}' if it is not required.`,
          );
        }
      }

      if (/^\s*except\s*:\s*(#.*)?$/.test(line)) {
        addIssue(
          lineNumber,
          "Bare except detected",
          "Medium",
          "A bare except block catches all exceptions and can hide unexpected errors.",
          "Catch specific exceptions such as ValueError or ZeroDivisionError.",
        );
      }

      if (/\b(password|passwd|pwd)\s*=\s*['"][^'"]+['"]/i.test(line)) {
        addIssue(
          lineNumber,
          "Hardcoded password detected",
          "High",
          "A password is directly written in the source code.",
          "Store passwords securely using environment variables.",
        );
      }

      if (/\b(eval|exec)\s*\(/.test(line)) {
        addIssue(
          lineNumber,
          "Potentially unsafe dynamic code execution",
          "High",
          "eval() and exec() can execute dynamically supplied Python code.",
          "Avoid eval() and exec() with untrusted input.",
        );
      }
    }
  });

  return calculateRisk(issues);
}

// Calculate risk score
function calculateRisk(issues) {
  const high = issues.filter((i) => i.severity === "High").length;
  const medium = issues.filter((i) => i.severity === "Medium").length;
  const low = issues.filter((i) => i.severity === "Low").length;

  const riskScore = Math.min(100, high * 30 + medium * 15 + low * 5);

  let riskLevel = "Low";

  if (riskScore > 50) {
    riskLevel = "High";
  } else if (riskScore > 20) {
    riskLevel = "Medium";
  }

  return {
    riskScore,
    riskLevel,
    totalIssues: issues.length,
    issueSummary: { high, medium, low },
    issues,
  };
}

// Convert Python AST findings into standard review issues
function convertASTIssues(astResult, code) {
  const astIssues = [];

  (astResult.security_issues || []).forEach((item) => {
    astIssues.push({
      line: item.line,
      title: `Unsafe ${item.function}() usage`,
      severity: item.severity,
      description: item.message,
      suggestion: "Avoid executing dynamically supplied code.",
    });
  });

  (astResult.empty_functions || []).forEach((item) => {
    astIssues.push({
      line: item.line,
      title: "Empty function detected",
      severity: "Medium",
      description: `The function '${item.function}' has no meaningful implementation.`,
      suggestion: "Implement the function or remove it if unnecessary.",
    });
  });

  (astResult.unused_imports || []).forEach((name) => {
    const line = findPythonDeclarationLine(code, "import", name);

    astIssues.push({
      line,
      title: "Unused import detected",
      severity: "Low",
      description: `The imported module '${name}' does not appear to be used.`,
      suggestion: `Remove the unused import '${name}' if it is not required.`,
    });
  });

  (astResult.unused_functions || []).forEach((name) => {
    const line = findPythonDeclarationLine(code, "function", name);

    astIssues.push({
      line,
      title: "Potentially unused function",
      severity: "Low",
      description: `The function '${name}' does not appear to be called.`,
      suggestion: "Check whether this function is required.",
    });
  });

  (astResult.function_complexity || []).forEach((item) => {
    if (item.complexity > 5) {
      astIssues.push({
        line: item.line,
        title: "High function complexity",
        severity: item.level,
        description: `Function '${item.function}' has a complexity score of ${item.complexity}.`,
        suggestion:
          "Break the function into smaller functions and simplify its conditions.",
      });
    }
  });

  return astIssues;
}

// Code Review API
app.post("/api/review/analyze", async (req, res) => {
  try {
    const { code, language, fileName } = req.body;

    if (typeof code !== "string" || !code.trim()) {
      return res.status(400).json({
        success: false,
        message: "Please provide source code for analysis.",
      });
    }

    const selectedLanguage = language || "JavaScript";

    let result = analyzeCode(code, selectedLanguage);

    if (selectedLanguage === "Python") {
      const astResponse = await fetch("http://127.0.0.1:8000/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ code }),
      });

      if (!astResponse.ok) {
        throw new Error("Python AST service returned an error.");
      }

      const astResult = await astResponse.json();

      if (!astResult.success) {
        return res.status(400).json({
          success: false,
          message: "Python syntax analysis failed.",
          details: astResult,
        });
      }

      // Remove duplicate findings handled by AST
      result.issues = result.issues.filter(
        (issue) =>
          issue.title !== "Potentially unused import" &&
          issue.title !== "Potentially unsafe dynamic code execution",
      );

      // Merge AST findings
      const astIssues = convertASTIssues(astResult, code);

      result.issues.push(...astIssues);

      // Recalculate final risk
      result = calculateRisk(result.issues);

      result.astAnalysis = astResult;
    }

    console.log(
      "Analysis line numbers:",
      result.issues.map((issue) => ({
        title: issue.title,
        line: issue.line,
      })),
    );

    res.status(200).json({
      success: true,
      message: "Code analysis completed successfully!",
      fileName: fileName || "Untitled",
      language: selectedLanguage,
      ...result,
    });
  } catch (error) {
    console.error("Code analysis error:", error.message);

    res.status(500).json({
      success: false,
      message: "An error occurred during code analysis.",
      error: error.message,
    });
  }
});

// Server configuration
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`CodeSage Backend running on http://localhost:${PORT}`);
});
