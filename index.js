const express = require("express");
const app = express();
app.use(express.json());

const KEY = process.env.KEY || "change-me";
let state = { id: 0, cmd: "idle", args: {}, placeId: null, jobId: null, main: null };

// Every bot checks in about once a second. Stored by lowercase username.
// Any account that runs the bot script shows up here and becomes a bot, no names needed.
const bots = {};
const ONLINE_MS = 6000;      // a bot counts as online if it checked in within this time
const RANK_KEEP_MS = 45000;  // a bot that comes back within this time keeps its place in line

app.use((req, res, next) => {
  if (req.query.key !== KEY) return res.status(403).json({ error: "bad key" });
  next();
});

function online() {
  const now = Date.now();
  return Object.values(bots).filter((b) => now - b.seen < ONLINE_MS);
}

// Online bots that are in the main account's server, in the order they joined.
// Bot number 1 is the first in this list, number 2 the next, and so on.
// When one leaves, everyone after it moves up by one.
function ranked() {
  return online()
    .filter((b) => b.together)
    .sort((a, b) => a.joined - b.joined);
}

function payload() {
  return { ...state, roster: ranked().map((b) => b.name) };
}

// Plain read of the latest command (older bot scripts use this).
app.get("/state", (req, res) => res.json(payload()));

// Bots call this once a second: it records how the bot is doing and returns the latest command.
app.post("/ping", (req, res) => {
  const b = req.body || {};
  if (typeof b.name === "string" && b.name.length > 0 && b.name.length <= 40) {
    const key = b.name.toLowerCase();
    const prev = bots[key];
    const now = Date.now();
    bots[key] = {
      name: b.name,
      display: String(b.display || b.name).slice(0, 40),
      userId: Number(b.userId) || 0,
      state: String(b.state || "idle").slice(0, 20),
      ping: Math.round(Number(b.ping)) || 0,
      together: b.together !== false,
      // keep the original join time unless the bot was gone for a while
      joined: prev && now - prev.seen < RANK_KEEP_MS ? prev.joined : now,
      seen: now,
    };
  }
  res.json(payload());
});

// The Info tab reads this.
app.get("/bots", (req, res) => {
  const inMain = ranked();
  const others = online()
    .filter((b) => !b.together)
    .sort((a, b) => a.joined - b.joined);
  const list = [...inMain, ...others].map((b) => ({
    name: b.name,
    display: b.display,
    userId: b.userId,
    state: b.state,
    ping: b.ping,
    rank: b.together ? inMain.indexOf(b) + 1 : 0,
  }));
  res.json({ count: list.length, bots: list });
});

app.post("/cmd", (req, res) => {
  state.id++;
  state.cmd = req.body.cmd;
  state.args = req.body.args || {};
  res.json(state);
});

// The main GUI reports where it is and who it is, so the bots follow the right account.
app.post("/server", (req, res) => {
  state.placeId = req.body.placeId;
  state.jobId = req.body.jobId;
  if (typeof req.body.main === "string") state.main = req.body.main.slice(0, 40);
  res.json(state);
});

// Forget bots that have been gone for a while.
setInterval(() => {
  const now = Date.now();
  for (const k of Object.keys(bots)) {
    if (now - bots[k].seen > 120000) delete bots[k];
  }
}, 30000);

app.listen(process.env.PORT || 3000);
