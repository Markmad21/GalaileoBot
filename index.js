import express from 'express';
import cors from 'cors';
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { GSwap, PrivateKeySigner } from "@gala-chain/gswap-sdk";
import dotenv from "dotenv";
import { exec } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { thresholdTrading, dcaTrading, rebalanceTrading } from "./strategies.js";
import { getTokensPrices, getTokenBalance } from "./helpers.js";

// __dirname is not available in ES modules, so we create it manually
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

dotenv.config();

// --- Build Step with Babel ---
const build = () => {
  return new Promise((resolve, reject) => {
    exec('npx babel public/src --out-dir public/build --presets=@babel/preset-react', (err, stdout, stderr) => {
      if (err) {
        console.error(`Babel build failed: ${stderr}`);
        reject(err);
      } else {
        console.log(`Babel build successful: ${stdout}`);
        resolve();
      }
    });
  });
};

// --- Configuration for Strategies (default values) ---
const STRATEGIES_CONFIG = {
  thresholdTrading: {
    sellToken: "GALA|Unit|none$none",
    buyToken: "GUSDC|Unit|none$none",
    sellAmount: 1,
    buyAmount: 1,
    sellThreshold: 0.016,
    buyThreshold: 0.015,
  },
  dcaTrading: {
    tokenIn: "GUSDC|Unit|none$none",
    tokenOut: "GALA|Unit|none$none",
    amountIn: 1,
  },
  rebalanceTrading: {
    token0: "GALA|Unit|none$none",
    token1: "GUSDC|Unit|none$none",
    targetRatio: 50,
    tolerance: 5,
  }
};

// --- Bot Initialization ---
const gSwap = new GSwap({
  signer: new PrivateKeySigner(process.env.WALLET_PRIVATE_KEY),
});

await GSwap.events.connectEventSocket();

// --- Express.js Server Setup ---
const app = express();
const server = createServer(app);
const io = new Server(server, {
    cors: {
        origin: "*",
    }
});
const port = 3001;

// Use middleware
app.use(cors());
app.use(express.json());

// Serve static files from the 'public' directory
app.use(express.static(join(__dirname, 'public')));

// New route to serve the index.html file at the root URL
app.get('/', (req, res) => {
    res.sendFile(join(__dirname, 'public', 'index.html'));
});

// Bot state management
let botState = {
    status: 'Stopped',
    strategy: null,
    config: null,
    logHistory: [],
    interval: null,
};

// Helper to log messages and send them to the UI
const log = (message) => {
    const timestamp = new Date().toLocaleTimeString();
    const logMessage = `[${timestamp}] ${message}`;
    botState.logHistory.push(logMessage);
    io.emit('log', logMessage);
    console.log(logMessage);
};

// --- API Endpoints ---
app.get('/api/balances', async (req, res) => {
  try {
    const galaBalance = await getTokenBalance("GALA");
    const gusdcBalance = await getTokenBalance("GUSDC");
    const galaPrice = await getTokensPrices("GALA$Unit$none$none", "GUSDC$Unit$none$none");
    
    res.json({
      galaBalance: galaBalance.data,
      gusdcBalance: gusdcBalance.data,
      galaPrice: galaPrice.data[0],
    });
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch balances" });
  }
});

app.get('/api/bot-state', (req, res) => {
  res.json(botState);
});

app.post('/api/control', async (req, res) => {
  const { action, strategy, config } = req.body;

  if (action === 'start') {
    if (botState.status === 'Running') {
      return res.status(400).json({ error: 'Bot is already running.' });
    }
    
    const selectedStrategyFunc = {
      thresholdTrading: thresholdTrading,
      dcaTrading: dcaTrading,
      rebalanceTrading: rebalanceTrading,
    }[strategy];

    if (!selectedStrategyFunc) {
        return res.status(400).json({ error: 'Invalid strategy.' });
    }
    
    botState.strategy = strategy;
    botState.config = config;
    botState.status = 'Running';
    
    log(`Starting bot with strategy: ${strategy}`);
    
    // Start the trading loop
    botState.interval = setInterval(async () => {
      try {
        await selectedStrategyFunc(gSwap, botState.config, log);
      } catch (error) {
        log(`An error occurred: ${error.message}`);
      }
    }, 5000);
    
    res.json({ message: 'Bot started successfully.' });
    
  } else if (action === 'stop') {
    if (botState.status === 'Stopped') {
      return res.status(400).json({ error: 'Bot is already stopped.' });
    }
    
    clearInterval(botState.interval);
    botState.status = 'Stopped';
    log('Bot stopped.');
    res.json({ message: 'Bot stopped successfully.' });
  } else {
    res.status(400).json({ error: 'Invalid action.' });
  }
});

// --- WebSocket for real-time logs ---
io.on('connection', (socket) => {
  console.log('A client connected.');
  // Send log history to the new client
  socket.emit('log_history', botState.logHistory);
});

// Start the Express server
build().then(() => {
    server.listen(port, () => {
      log(`Server is running at http://localhost:${port}`);
    });
});