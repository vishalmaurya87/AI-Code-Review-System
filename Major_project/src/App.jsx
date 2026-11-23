
import './App.css'

function App() {
  return (
    <div className="app">
      <nav className="navbar">
        <h2>CodeReview AI</h2>
        <button className="login-btn">Login</button>
      </nav>

      <main className="hero">
        <p className="tagline">AI POWERED CODE ANALYSIS</p>

        <h1>
          Write Better Code.
          <br />
          Build with Confidence.
        </h1>

        <p className="description">
          Analyze your source code, detect potential issues,
          calculate code risk and generate intelligent
          code review suggestions.
        </p>

        <button className="start-btn">
          Start Code Review
        </button>
      </main>
    </div>
  )
}

export default App
