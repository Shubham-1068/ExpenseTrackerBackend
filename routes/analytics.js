import { Router } from "express";
import { getSimpleAnalytics } from "../controllers/simpleTransactions.js";

const router = Router();

router.post("/", async (req, res) => {
  try {
    const { user_id = 1, period = 'all' } = req.body;
    const result = await getSimpleAnalytics(user_id, period);
    
    if (result.success) {
      res.status(200).json(result);
    } else {
      res.status(500).json(result);
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      error: "Analytics endpoint error",
      details: error.message
    });
  }
});

export default router;
