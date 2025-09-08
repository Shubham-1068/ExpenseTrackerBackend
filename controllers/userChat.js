import geminiService from "../services/geminiService.js";
import { manageTransaction } from "../controllers/simpleTransactions.js";
import { getSimpleAnalytics } from "../controllers/simpleTransactions.js";

//botResponse
import botResponse from "../utils/botResponse.js";

async function userChat(req, res) {
    const { prompt } = req.body;
    
    // Input validation
    if (!prompt || typeof prompt !== 'string' || prompt.trim() === '') {
        return res.status(400).json({ 
            success: false, 
            error: "Please provide a valid message" 
        });
    }
    
    try {
        const response = await geminiService(prompt.trim());
        
        // Handle different response types
        if (response.type === "analytics") {
            // For now, return a simple message indicating analytics functionality
            return res.status(200).json({
                success: true,
                type: "analytics",
                message: "Analytics feature detected. Use the /analytics endpoint for detailed reports.",
                data: {
                    query: prompt,
                    report_type: response.data.report_type,
                    suggestion: "Try making a POST request to /analytics with user_id in the body for detailed analytics."
                }
            });
        }
        
        // Handle error responses
        if (response.error) {
            return res.status(400).json({ 
                success: false, 
                error: response.error,
                type: response.type || "error"
            });
        }
        
        // Handle transaction responses
        if (response.type === "transaction") {
            const expenseResult = await manageTransaction(response);
            
            if (!expenseResult.success) {
                return res.status(400).json(expenseResult);
            }
            
            const responseBot = await botResponse({
                expenseResult,
                response,
                expenseId: expenseResult.newExpenseId,
                message: "Transaction added successfully",
            });
            
            return res.status(200).json(responseBot);
        }
        
        // Fallback for unknown response types
        return res.status(400).json({ 
            success: false, 
            error: "Unknown response type from service" 
        });
        
    } catch (error) {
        console.error("Service error:", error);
        res.status(500).json({ 
            success: false, 
            error: "Internal server error" 
        });
    }
}

export default userChat;
