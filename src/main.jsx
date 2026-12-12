import React from 'react';
import {createRoot} from 'react-dom/client';
import {Layers} from 'lucide-react';
import {loadState, managedReits} from './domain.js';
import Research from './Research.jsx';
import './styles.css';

function savedReits() {
  try {
    return managedReits(loadState(localStorage));
  } catch {
    return managedReits({});
  }
}

function App() {
  const [reits] = React.useState(savedReits);

  return <div className="app">
    <header className="sidebar">
      <a className="brand" href="/" aria-label="RE:IT 시장정보">
        <span className="brand-mark"><Layers size={24} aria-hidden="true"/></span>RE:IT
      </a>
    </header>
    <main>
      <div className="page-heading"><h1>공시 데이터</h1></div>
      <Research managed={reits}/>
    </main>
  </div>;
}

createRoot(document.getElementById('root')).render(<App/>);
