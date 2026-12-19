const express = require("express");
const app = express();
app.use(express.json());

const KEY = process.env.KEY || "change-me";
let state = { id: 0, cmd: "idle", args: {}, placeId: null, jobId: null };

app.use((req, res, next) => {
  if (req.query.key !== KEY) return res.status(403).json({ error: "bad key" });
  next();
});

app.get("/state", (req, res) => res.json(state));

app.post("/cmd", (req, res) => {
  state.id++;
  state.cmd = req.body.cmd;
  state.args = req.body.args || {};
  res.json(state);
});

app.post("/server", (req, res) => {
  state.placeId = req.body.placeId;
  state.jobId = req.body.jobId;
  res.json(state);
});

app.listen(process.env.PORT || 3000);
