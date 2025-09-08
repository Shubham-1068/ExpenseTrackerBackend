import { GoogleGenerativeAI } from "@google/generative-ai";
import dotenv from "dotenv";

dotenv.config();

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

function isExpenseOrIncomeQuery(query) {
  const expenseKeywords = [
    "spent", "expense", "bought", "purchase", "paid", "cost", "price", "bill",
    "add expense", "food", "transport", "coffee", "car", "plus", "shopping",
    "buy", "sold", "spend", "money", "cash", "card", "payment", "charge",
    "grocery", "gas", "fuel", "rent", "utilities", "subscription", "medicine",
    "restaurant", "lunch", "dinner", "breakfast", "snack", "travel", "taxi",
    "uber", "bus", "train", "movie", "entertainment", "clothes", "book"
  ];
  const incomeKeywords = [
    "got", "received", "income", "earned", "paid me", "credited", "salary",
    "bonus", "freelance", "commission", "dividend", "interest", "refund",
    "gift", "loan", "allowance", "profit", "revenue", "winning", "prize"
  ];
  
  if (typeof query !== 'string') {
    return false;
  }
  
  const lowerQuery = query.toLowerCase();
  
  // Check for currency symbols or amount patterns
  const hasCurrency = /[₹$€£¥]|\b\d+\s*(rupees?|dollars?|euros?|pounds?)\b/i.test(query);
  
  // Check for numeric amounts
  const hasAmount = /\b\d+(?:\.\d{1,2})?\b/.test(query);
  
  return (
    expenseKeywords.some(w => lowerQuery.includes(w)) ||
    incomeKeywords.some(w => lowerQuery.includes(w)) ||
    (hasCurrency && hasAmount) // If it has currency and amount, likely a transaction
  );
}

function isQuickAddExpense(query) {
  // Matches patterns like: Food ₹150, Transport ₹80, Food 150, Coffee ₹50
  return /^([A-Za-z ]+)\s*[₹$]?\s*([\d]+)$/.test(query.trim());
}

function isAnalyticsQuery(query) {
  const analyticsKeywords = [
    "report", "analytics", "spending", "trend", "monthly", "bar chart",
    "summary", "total", "breakdown", "analysis", "stats", "statistics",
    "overview", "dashboard", "insights", "chart", "graph", "show me",
    "how much", "what did i spend", "expense summary", "income summary",
    "balance", "budget", "tracking", "history", "last month", "this month"
  ];
  if (typeof query !== 'string') {
    return false;
  }
  
  const lowerQuery = query.toLowerCase();
  return analyticsKeywords.some(w => lowerQuery.includes(w)) || 
         // Also check for question patterns about spending
         /\b(how much|what did|show|display|get|give me)\b.*\b(spent|spend|expenses?|total|summary|report)\b/i.test(query);
}

/**
 * New analytics query parser for future expansion (can read filter keywords, chart requests, period, etc.)
 */
function parseAnalyticsDetails(query) {
  // Simple example; expand for more granular downstream handling
  let lower = query.toLowerCase();
  let type = "general";
  if (lower.includes("bar chart")) type = "bar_chart";
  else if (lower.includes("trend")) type = "trend";
  else if (lower.includes("monthly")) type = "monthly";
  else if (lower.includes("report")) type = "report";
  // Extract timeframe or category if needed (expand as you add features)
  return {
    action: "show_report",
    report_type: type,
    raw_query: query
    // Add fields like timeframe, category, etc if parseable from query
  };
}

function normalizeDateWithCurrentYear(dateStr) {
  const inputDate = new Date(dateStr);
  const now = new Date();
  const month = inputDate.getMonth();
  const day = inputDate.getDate();
  let correctedDate = new Date(now.getFullYear(), month, day);
  return correctedDate.toISOString().split("T")[0];
}

const instruction = `
Extract financial transaction data and return ONLY valid JSON.
Please return the "amount" field as a positive number for income transactions and as a negative number for expense transactions.
Always return a valid date in the format YYYY-MM-DD. Do not use placeholders.

Fields:
- description: string
- amount: number
- category: string
- date: string (YYYY-MM-DD)
- payment_method: string (for expenses) or source: string (for income)
- transaction_type: string ("expense" or "income")

Example expense:
{
  "description": "Dinner at restaurant",
  "amount": -1200,
  "category": "Food",
  "date": "2025-08-29",
  "payment_method": "Credit Card",
  "transaction_type": "expense"
}

Example income:
{
  "description": "Received money from relatives",
  "amount": 500,
  "category": "Gift",
  "date": "2025-08-30",
  "source": "Relatives",
  "transaction_type": "income"
}
`;

export default async function geminiService(prompt, user_id) {
  // Handle direct quick-add expense like "Food ₹150", "Coffee 50"
  if (isQuickAddExpense(prompt)) {
    const match = prompt.trim().match(/^([A-Za-z ]+)\s*[₹$]?\s*([\d]+)$/);
    if (match) {
      return {
        type: "transaction",
        data: {
          description: match[1].trim(),
          amount: -parseInt(match[2], 10),
          category: match[1].trim(),
          date: new Date().toISOString().split("T")[0],
          payment_method: "N/A",
          transaction_type: "expense"
        }
      };
    }
  }

  // Handle analytics/report queries with structured directive
  if (isAnalyticsQuery(prompt)) {
    // Return a strongly-typed analytics action object for downstream analytics/reporting
    return {
      type: "analytics",
      data: parseAnalyticsDetails(prompt)
    };
  }

  // Handle normal text and add expense/income intents
  if (!isExpenseOrIncomeQuery(prompt)) {
    return { 
      error: "I couldn't identify this as a financial transaction or analytics request. Please try phrases like 'I spent ₹100 on food' or 'Show me my monthly report'.",
      type: "invalid_query"
    };
  }

  try {
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

    const result = await model.generateContent({
      contents: [
        {
          role: "user",
          parts: [{ text: instruction + "\n\nUser query: " + prompt }]
        }
      ],
      generationConfig: {
        responseMimeType: "application/json"
      }
    });

    const response = await result.response;
    let text =
      response?.candidates?.[0]?.content?.parts?.[0]?.text ||
      response?.candidates?.[0]?.content?.[0]?.text ||
      response?.candidates?.[0]?.output ||
      null;

    if (!text) {
      return { error: "Empty response from Gemini" };
    }

    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch (parseErr) {
      console.error("JSON parse error:", parseErr);
      return { error: "Gemini returned invalid JSON", raw: text };
    }

    // Default non-critical fields to "N/A" if empty or missing
    if (parsed.transaction_type === "expense") {
      if (!parsed.payment_method || parsed.payment_method.trim() === "") {
        parsed.payment_method = "N/A";
      }
    }
    if (parsed.transaction_type === "income") {
      if (!parsed.source || parsed.source.trim() === "") {
        parsed.source = "N/A";
      }
    }

    // Fix for invalid or placeholder date
    if (parsed.date === "YYYY-MM-DD" || isNaN(new Date(parsed.date).getTime())) {
      parsed.date = normalizeDateWithCurrentYear(new Date().toISOString());
    }

    const thisYearRegex = /\bthis\s+year\b/i;
    const currentYear = new Date().getFullYear();

    if (parsed.date) {
      const parsedYear = new Date(parsed.date).getFullYear();
      if (thisYearRegex.test(prompt) && parsedYear !== currentYear) {
        parsed.date = normalizeDateWithCurrentYear(parsed.date);
      }
    }

    return {
      type: "transaction",
      data: parsed
    };

  } catch (err) {
    console.error("Gemini API or DB error:", err);
    return { error: "Gemini request or DB insert failed", details: err.message };
  }
}
