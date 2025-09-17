const API_URL = 'http://localhost:3001';

const strategies = [
  { name: 'thresholdTrading', label: 'Threshold Trading' },
  { name: 'dcaTrading', label: 'DCA Trading' },
  { name: 'rebalanceTrading', label: 'Rebalancing' },
];

const App = () => {
  const [balances, setBalances] = React.useState({ gala: 0, gusdc: 0, galaPrice: 0 });
  const [botState, setBotState] = React.useState({});
  const [selectedStrategy, setSelectedStrategy] = React.useState('thresholdTrading');
  const [logs, setLogs] = React.useState([]);

  const [sellThreshold, setSellThreshold] = React.useState(0.016);
  const [buyThreshold, setBuyThreshold] = React.useState(0.015);
  const [dcaAmount, setDcaAmount] = React.useState(1);
  const [rebalanceRatio, setRebalanceRatio] = React.useState(50);
  const [rebalanceTolerance, setRebalanceTolerance] = React.useState(5);

  React.useEffect(() => {
    const fetchData = async () => {
      try {
        const balancesResponse = await fetch(`${API_URL}/api/balances`);
        const balancesData = await balancesResponse.json();
        setBalances({ 
          gala: balancesData.galaBalance, 
          gusdc: balancesData.gusdcBalance, 
          galaPrice: balancesData.galaPrice 
        });

        const botStateResponse = await fetch(`${API_URL}/api/bot-state`);
        const botStateData = await botStateResponse.json();
        setBotState(botStateData);
        setLogs(botStateData.logHistory);
        
        if (botStateData.config) {
            setSelectedStrategy(botStateData.strategy);
            if (botStateData.strategy === 'thresholdTrading') {
              setSellThreshold(botStateData.config.sellThreshold);
              setBuyThreshold(botStateData.config.buyThreshold);
            } else if (botStateData.strategy === 'dcaTrading') {
              setDcaAmount(botStateData.config.amountIn);
            } else if (botStateData.strategy === 'rebalanceTrading') {
              setRebalanceRatio(botStateData.config.targetRatio);
              setRebalanceTolerance(botStateData.config.tolerance);
            }
        }

      } catch (error) {
        console.error('Failed to fetch initial data:', error);
      }
    };

    fetchData();

    const socket = io(API_URL);
    
    socket.on('log_history', (history) => {
        setLogs(history);
    });

    socket.on('log', (message) => {
        setLogs((prevLogs) => [...prevLogs, message]);
    });
    
    return () => socket.disconnect();
  }, []);

  const handleBotControl = async (action) => {
    let config = {};
    if (action === 'start') {
      switch (selectedStrategy) {
        case 'thresholdTrading':
          config = { sellThreshold, buyThreshold, sellToken: "GALA|Unit|none$none", buyToken: "GUSDC|Unit|none$none" };
          break;
        case 'dcaTrading':
          config = { amountIn: dcaAmount, tokenIn: "GUSDC|Unit|none$none", tokenOut: "GALA|Unit|none$none" };
          break;
        case 'rebalanceTrading':
          config = { targetRatio: rebalanceRatio, tolerance: rebalanceTolerance, token0: "GALA|Unit|none$none", token1: "GUSDC|Unit|none$none" };
          break;
      }
    }

    try {
      const response = await fetch(`${API_URL}/api/control`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, strategy: selectedStrategy, config }),
      });
      const data = await response.json();
      console.log(data.message);
      const botStateResponse = await fetch(`${API_URL}/api/bot-state`);
      const botStateData = await botStateResponse.json();
      setBotState(botStateData);
    } catch (error) {
      console.error('Failed to send control request:', error);
    }
  };
  
  const renderStrategyConfig = () => {
    switch (selectedStrategy) {
      case 'thresholdTrading':
        return (
          <div className="input-group">
            <label>Sell Threshold ($)</label>
            <input type="number" step="0.001" value={sellThreshold} onChange={(e) => setSellThreshold(parseFloat(e.target.value))} />
            <label>Buy Threshold ($)</label>
            <input type="number" step="0.001" value={buyThreshold} onChange={(e) => setBuyThreshold(parseFloat(e.target.value))} />
          </div>
        );
      case 'dcaTrading':
        return (
          <div className="input-group">
            <label>Amount to Spend (GUSDC)</label>
            <input type="number" step="1" value={dcaAmount} onChange={(e) => setDcaAmount(parseFloat(e.target.value))} />
          </div>
        );
      case 'rebalanceTrading':
        return (
          <div className="input-group">
            <label>Target GALA Ratio (%)</label>
            <input type="number" step="1" value={rebalanceRatio} onChange={(e) => setRebalanceRatio(parseFloat(e.target.value))} />
            <label>Tolerance (%)</label>
            <input type="number" step="1" value={rebalanceTolerance} onChange={(e) => setRebalanceTolerance(parseFloat(e.target.value))} />
          </div>
        );
      default:
          return null;
    }
  };

  return (
    <React.Fragment>
      <header className="header-container">
        <h1>GALA Trading Bot Dashboard</h1>
      </header>

      <main className="main-container">
        <div className="card-container">
          <div className="card">
            <h2>Wallet Balances</h2>
            <p><strong>GALA Balance:</strong> {balances.gala} ($ {balances.galaPrice ? (balances.gala * balances.galaPrice).toFixed(2) : 0})</p>
            <p><strong>GUSDC Balance:</strong> {balances.gusdc} ($ {balances.gusdc})</p>
            <p><strong>Current GALA Price:</strong> $ {balances.galaPrice}</p>
          </div>

          <div className="card">
            <h2>Bot Controls</h2>
            <div className="controls-group">
              <div className="input-group">
                <label>Strategy:</label>
                <select value={selectedStrategy} onChange={(e) => setSelectedStrategy(e.target.value)}>
                  {strategies.map((s) => (
                    <option key={s.name} value={s.name}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
              {renderStrategyConfig()}
              <p><strong>Status:</strong> {botState.status}</p>
              <div className="button-group">
                <button onClick={() => handleBotControl('start')} disabled={botState.status === 'Running'}>Start Bot</button>
                <button onClick={() => handleBotControl('stop')} disabled={botState.status === 'Stopped'}>Stop Bot</button>
              </div>
            </div>
          </div>
        </div>

        <div className="card log-card">
          <h2>Bot Operations Log</h2>
          <div className="log-area">
            {logs.map((log, index) => (
              <p key={index}>{log}</p>
            ))}
          </div>
        </div>
      </main>
    </React.Fragment>
  );
};

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(React.createElement(App, null));