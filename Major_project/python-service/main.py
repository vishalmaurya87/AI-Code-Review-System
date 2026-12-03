from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

import ast
import io
import re
import tokenize

app = FastAPI(title="CodeSage - Python Analyzer")

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class CodeRequest(BaseModel):
    code: str


# Calculate the complexity of a function
def calculate_complexity(function_node):
    complexity = 1

    def count_decisions(node):
        nonlocal complexity

        if isinstance(
            node,
            (
                ast.FunctionDef,
                ast.AsyncFunctionDef,
                ast.ClassDef,
                ast.Lambda,
            ),
        ):
            return

        if isinstance(
            node,
            (
                ast.If,
                ast.For,
                ast.AsyncFor,
                ast.While,
                ast.ExceptHandler,
                ast.IfExp,
                ast.comprehension,
            ),
        ):
            complexity += 1

        elif isinstance(node, ast.BoolOp):
            complexity += len(node.values) - 1

        for child in ast.iter_child_nodes(node):
            count_decisions(child)

    for statement in function_node.body:
        count_decisions(statement)

    return complexity


# Find the actual line of an empty function statement
def get_empty_function_line(function_node):
    for statement in function_node.body:
        if isinstance(statement, ast.Pass):
            return statement.lineno

        if (
            isinstance(statement, ast.Expr)
            and isinstance(statement.value, ast.Constant)
            and statement.value.value is Ellipsis
        ):
            return statement.lineno

    return function_node.lineno


# Count actual Python comment lines and TODO/FIXME markers
def analyze_comments(code):
    comment_count = 0
    todo_count = 0

    try:
        tokens = tokenize.generate_tokens(io.StringIO(code).readline)

        for token in tokens:
            if token.type == tokenize.COMMENT:
                comment_count += 1

                markers = re.findall(
                    r"\b(?:TODO|FIXME)\b",
                    token.string,
                    flags=re.IGNORECASE,
                )

                todo_count += len(markers)

    except (tokenize.TokenError, IndentationError):
        pass

    return comment_count, todo_count


# Calculate maximum nested conditional and loop depth
def calculate_nested_condition_depth(tree):
    maximum_depth = 0

    control_nodes = (
        ast.If,
        ast.For,
        ast.AsyncFor,
        ast.While,
    )

    scope_nodes = (
        ast.FunctionDef,
        ast.AsyncFunctionDef,
        ast.ClassDef,
        ast.Lambda,
    )

    def visit(node, depth=0):
        nonlocal maximum_depth

        for child in ast.iter_child_nodes(node):

            # Analyze each new scope independently
            if isinstance(child, scope_nodes):
                visit(child, 0)
                continue

            next_depth = depth

            if isinstance(child, control_nodes):
                next_depth += 1

            maximum_depth = max(
                maximum_depth,
                next_depth,
            )

            visit(child, next_depth)

    visit(tree)

    return maximum_depth


# Extract numerical features for machine learning
def extract_code_features(
    code,
    tree,
    functions,
    imports,
    unused_imports,
    unused_functions,
    security_issues,
    empty_functions,
    function_complexity,
):

    # Count non-empty lines
    lines_of_code = sum(1 for line in code.splitlines() if line.strip())

    # Collect function complexity values
    complexities = [item["complexity"] for item in function_complexity]

    average_complexity = (
        round(sum(complexities) / len(complexities), 2) if complexities else 0
    )

    maximum_complexity = max(complexities) if complexities else 0

    high_complexity_count = sum(
        1 for item in function_complexity if item["level"] == "High"
    )

    # Count classes
    class_count = sum(1 for node in ast.walk(tree) if isinstance(node, ast.ClassDef))

    # Analyze comments and TODO/FIXME markers
    comment_count, todo_count = analyze_comments(code)

    # Calculate nested condition depth
    nested_condition_depth = calculate_nested_condition_depth(tree)

    # Calculate total decision points
    total_decision_points = sum(
        max(0, item["complexity"] - 1) for item in function_complexity
    )

    return {
        "lines_of_code": lines_of_code,
        "function_count": len(functions),
        "class_count": class_count,
        "import_count": len(imports),
        "unused_import_count": len(unused_imports),
        "unused_function_count": len(unused_functions),
        "security_issue_count": len(security_issues),
        "empty_function_count": len(empty_functions),
        "average_complexity": average_complexity,
        "maximum_complexity": maximum_complexity,
        "high_complexity_count": high_complexity_count,
        "comment_count": comment_count,
        "todo_count": todo_count,
        "nested_condition_depth": nested_condition_depth,
        "total_decision_points": total_decision_points,
    }


@app.get("/")
def home():
    return {
        "success": True,
        "message": "CodeSage Python AST Analyzer is running!",
    }


@app.post("/analyze")
def analyze_code(request: CodeRequest):
    try:
        tree = ast.parse(request.code)

        functions = []
        imports = []
        imported_names = []
        function_names = []
        security_issues = []
        empty_functions = []
        function_complexity = []

        # Collect functions, imports and security issues
        for node in ast.walk(tree):

            # Function detection
            if isinstance(
                node,
                (ast.FunctionDef, ast.AsyncFunctionDef),
            ):
                functions.append(node.name)
                function_names.append(node.name)

                # Detect empty functions
                if all(
                    isinstance(statement, ast.Pass)
                    or (
                        isinstance(statement, ast.Expr)
                        and isinstance(
                            statement.value,
                            ast.Constant,
                        )
                        and statement.value.value is Ellipsis
                    )
                    for statement in node.body
                ):
                    empty_functions.append(
                        {
                            "function": node.name,
                            "line": get_empty_function_line(node),
                        }
                    )

                # Calculate function complexity
                complexity = calculate_complexity(node)

                if complexity <= 5:
                    level = "Low"
                elif complexity <= 10:
                    level = "Medium"
                else:
                    level = "High"

                function_complexity.append(
                    {
                        "function": node.name,
                        "line": node.lineno,
                        "complexity": complexity,
                        "level": level,
                    }
                )

            # Normal imports
            elif isinstance(node, ast.Import):
                for alias in node.names:
                    imports.append(alias.name)

                    imported_name = alias.asname or alias.name.split(".")[0]
                    imported_names.append(imported_name)

            # From imports
            elif isinstance(node, ast.ImportFrom):
                if node.module:
                    imports.append(node.module)

                for alias in node.names:
                    if alias.name != "*":
                        imported_name = alias.asname or alias.name
                        imported_names.append(imported_name)

            # Detect unsafe eval() and exec()
            elif isinstance(node, ast.Call):
                if isinstance(node.func, ast.Name):
                    if node.func.id in ["eval", "exec"]:
                        security_issues.append(
                            {
                                "function": node.func.id,
                                "line": node.lineno,
                                "severity": "High",
                                "message": (
                                    f"Use of {node.func.id}() "
                                    "may create a security risk."
                                ),
                            }
                        )

        # Collect variable references
        used_names = {
            node.id
            for node in ast.walk(tree)
            if isinstance(node, ast.Name) and isinstance(node.ctx, ast.Load)
        }

        # Identify unused imports
        unused_imports = [name for name in imported_names if name not in used_names]

        # Identify direct function calls
        called_functions = {
            node.func.id
            for node in ast.walk(tree)
            if isinstance(node, ast.Call) and isinstance(node.func, ast.Name)
        }

        # Identify potentially unused functions
        unused_functions = [
            name for name in function_names if name not in called_functions
        ]

        # Extract all 15 ML features
        features = extract_code_features(
            request.code,
            tree,
            functions,
            imports,
            unused_imports,
            unused_functions,
            security_issues,
            empty_functions,
            function_complexity,
        )

        return {
            "success": True,
            "message": "AST analysis completed successfully!",
            "functions": functions,
            "imports": imports,
            "unused_imports": unused_imports,
            "unused_functions": unused_functions,
            "security_issues": security_issues,
            "empty_functions": empty_functions,
            "function_complexity": function_complexity,
            "features": features,
        }

    except SyntaxError as error:
        return {
            "success": False,
            "message": "Invalid Python syntax",
            "line": error.lineno,
            "error": error.msg,
        }
