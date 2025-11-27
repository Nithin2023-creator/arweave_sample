import PromptLocker from './components/PromptLocker';
import './styles/index.css';

function App() {
  return (
    <div className="app">
      <div className="container">
        <header className="header">
          <h1 className="logo">PromptLock</h1>
          <p className="tagline">Decentralized AI Prompt Marketplace</p>
          <span className="phase-badge">Phase 1: Creator Flow</span>
        </header>

        <PromptLocker />
      </div>
    </div>
  );
}

export default App;

