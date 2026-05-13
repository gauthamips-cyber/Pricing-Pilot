import express from "express";
import cors from "cors";
import "./db.js";
import authRoutes from "./routes/auth.js";
import userRoutes from "./routes/users.js";
import portfolioRoutes from "./routes/portfolios.js";
import requestRoutes from "./routes/requests.js";
import newsRoutes from "./routes/news.js";
import chatRoutes from "./routes/chat.js";

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json({ limit: "20mb" }));

app.get("/api/health", (req, res) => res.json({ ok: true }));
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/portfolios", portfolioRoutes);
app.use("/api/requests", requestRoutes);
app.use("/api/news", newsRoutes);
app.use("/api/chat", chatRoutes);

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: String(err.message || err) });
});

app.listen(PORT, () => {
  console.log(`[server] listening on http://localhost:${PORT}`);
});
