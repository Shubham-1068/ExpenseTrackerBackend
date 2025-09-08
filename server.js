import express from "express";
import cors from "cors";
import dotenv from "dotenv";

//db_imports
import mysqlConnection from "./connections/mySql.js";
import simpleSchema from "./models/simpleSchema.js";

//middlewares
import jsonParser from "./middlewares/jsonParser.js";

//routes
import userChatRouter from "./routes/userChat.js";
import analytics from "./routes/analytics.js";
import simpleRoutes from "./routes/simpleRoutes.js";

dotenv.config();

const PORT = process.env.PORT || 8000;

const connection = await mysqlConnection.getConnection();

if (connection) console.log("Connected to MySQL database.");

try {
  // Verify simple schema and show stats
  const stats = await simpleSchema.getSimpleStats();
  console.log("Simple database verified. Tables:", stats);
} catch (error) {
  console.error("Error connecting to database:", error);
  // Initialize if tables don't exist
  try {
    await simpleSchema.initSimpleTables();
    await simpleSchema.insertSimpleDefaultData();
    console.log("Simple database initialized");
  } catch (initError) {
    console.error("Failed to initialize database:", initError);
  }
}

const app = express();

app.use(cors());

app.use(jsonParser);

app.get("/", (req, res) => res.send("Server is running successfully."));

// Health check endpoint
app.get("/health", (req, res) => {
  res.json({
    status: "healthy",
    timestamp: new Date().toISOString(),
    service: "ExpenseTracker Backend"
  });
});

app.use("/chat", userChatRouter);
app.use("/analytics", analytics);
app.use("/", simpleRoutes);

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
