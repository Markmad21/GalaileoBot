const API_URL = 'http://localhost:3001';
const strategies = [{
  name: 'thresholdTrading',
  label: 'Threshold Trading'
}, {
  name: 'dcaTrading',
  label: 'DCA Trading'
}, {
  name: 'rebalanceTrading',
  label: 'Rebalancing'
}];
const App = () => {
  const [balances, setBalances] = React.useState({
    gala: 0,
    gusdc: 0,
    galaPrice: 0
  });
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
    socket.on('log_history', history => {
      setLogs(history);
    });
    socket.on('log', message => {
      setLogs(prevLogs => [...prevLogs, message]);
    });
    return () => socket.disconnect();
  }, []);
  const handleBotControl = async action => {
    let config = {};
    if (action === 'start') {
      switch (selectedStrategy) {
        case 'thresholdTrading':
          config = {
            sellThreshold,
            buyThreshold,
            sellToken: "GALA|Unit|none$none",
            buyToken: "GUSDC|Unit|none$none"
          };
          break;
        case 'dcaTrading':
          config = {
            amountIn: dcaAmount,
            tokenIn: "GUSDC|Unit|none$none",
            tokenOut: "GALA|Unit|none$none"
          };
          break;
        case 'rebalanceTrading':
          config = {
            targetRatio: rebalanceRatio,
            tolerance: rebalanceTolerance,
            token0: "GALA|Unit|none$none",
            token1: "GUSDC|Unit|none$none"
          };
          break;
      }
    }
    try {
      const response = await fetch(`${API_URL}/api/control`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          action,
          strategy: selectedStrategy,
          config
        })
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
        return /*#__PURE__*/React.createElement("div", {
          className: "input-group"
        }, /*#__PURE__*/React.createElement("label", null, "Sell Threshold ($)"), /*#__PURE__*/React.createElement("input", {
          type: "number",
          step: "0.001",
          value: sellThreshold,
          onChange: e => setSellThreshold(parseFloat(e.target.value))
        }), /*#__PURE__*/React.createElement("label", null, "Buy Threshold ($)"), /*#__PURE__*/React.createElement("input", {
          type: "number",
          step: "0.001",
          value: buyThreshold,
          onChange: e => setBuyThreshold(parseFloat(e.target.value))
        }));
      case 'dcaTrading':
        return /*#__PURE__*/React.createElement("div", {
          className: "input-group"
        }, /*#__PURE__*/React.createElement("label", null, "Amount to Spend (GUSDC)"), /*#__PURE__*/React.createElement("input", {
          type: "number",
          step: "1",
          value: dcaAmount,
          onChange: e => setDcaAmount(parseFloat(e.target.value))
        }));
      case 'rebalanceTrading':
        return /*#__PURE__*/React.createElement("div", {
          className: "input-group"
        }, /*#__PURE__*/React.createElement("label", null, "Target GALA Ratio (%)"), /*#__PURE__*/React.createElement("input", {
          type: "number",
          step: "1",
          value: rebalanceRatio,
          onChange: e => setRebalanceRatio(parseFloat(e.target.value))
        }), /*#__PURE__*/React.createElement("label", null, "Tolerance (%)"), /*#__PURE__*/React.createElement("input", {
          type: "number",
          step: "1",
          value: rebalanceTolerance,
          onChange: e => setRebalanceTolerance(parseFloat(e.target.value))
        }));
      default:
        return null;
    }
  };
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("header", {
    className: "header-container"
  }, /*#__PURE__*/React.createElement("h1", null, "GALA Trading Bot Dashboard")), /*#__PURE__*/React.createElement("main", {
    className: "main-container"
  }, /*#__PURE__*/React.createElement("div", {
    className: "card-container"
  }, /*#__PURE__*/React.createElement("div", {
    className: "card"
  }, /*#__PURE__*/React.createElement("h2", null, "Wallet Balances"), /*#__PURE__*/React.createElement("p", null, /*#__PURE__*/React.createElement("strong", null, "GALA Balance:"), " ", balances.gala, " ($ ", balances.galaPrice ? (balances.gala * balances.galaPrice).toFixed(2) : 0, ")"), /*#__PURE__*/React.createElement("p", null, /*#__PURE__*/React.createElement("strong", null, "GUSDC Balance:"), " ", balances.gusdc, " ($ ", balances.gusdc, ")"), /*#__PURE__*/React.createElement("p", null, /*#__PURE__*/React.createElement("strong", null, "Current GALA Price:"), " $ ", balances.galaPrice)), /*#__PURE__*/React.createElement("div", {
    className: "card"
  }, /*#__PURE__*/React.createElement("h2", null, "Bot Controls"), /*#__PURE__*/React.createElement("div", {
    className: "controls-group"
  }, /*#__PURE__*/React.createElement("div", {
    className: "input-group"
  }, /*#__PURE__*/React.createElement("label", null, "Strategy:"), /*#__PURE__*/React.createElement("select", {
    value: selectedStrategy,
    onChange: e => setSelectedStrategy(e.target.value)
  }, strategies.map(s => /*#__PURE__*/React.createElement("option", {
    key: s.name,
    value: s.name
  }, s.label)))), renderStrategyConfig(), /*#__PURE__*/React.createElement("p", null, /*#__PURE__*/React.createElement("strong", null, "Status:"), " ", botState.status), /*#__PURE__*/React.createElement("div", {
    className: "button-group"
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => handleBotControl('start'),
    disabled: botState.status === 'Running'
  }, "Start Bot"), /*#__PURE__*/React.createElement("button", {
    onClick: () => handleBotControl('stop'),
    disabled: botState.status === 'Stopped'
  }, "Stop Bot"))))), /*#__PURE__*/React.createElement("div", {
    className: "card log-card"
  }, /*#__PURE__*/React.createElement("h2", null, "Bot Operations Log"), /*#__PURE__*/React.createElement("div", {
    className: "log-area"
  }, logs.map((log, index) => /*#__PURE__*/React.createElement("p", {
    key: index
  }, log))))));
};
const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(React.createElement(App, null));