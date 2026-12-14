import { useEffect } from 'react';
import { Routes, Route, useNavigate } from 'react-router-dom';
import VotingPage from './pages/Voting';
import ResultsPage from './pages/Results';
import loadTsvToSession from './utils/LoadTSV'
import './App.css'

function VoteButton() {
  const navigate = useNavigate();
  return(
    <button type="button" onClick = {()=>navigate('/voting')}>
      Voting
    </button>
  );
}
function ResultsButton() {
  const navigate = useNavigate();
  return(
    <button type="button" onClick={() => navigate('/results')}>
      Results
    </button>
  );
}
function HomePage() {
  return (
    <div>
      <h1>Test</h1>
      <VoteButton />
      <ResultsButton />
    </div>
  );
}

function App() {
  useEffect(() => {
    if (!sessionStorage.getItem('quotes')) {
      loadTsvToSession('quotes');
    }
  }, []);
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/voting" element={<VotingPage />} />
      <Route path="/results" element={<ResultsPage />} />
    </Routes>
  );
}

export default App;
