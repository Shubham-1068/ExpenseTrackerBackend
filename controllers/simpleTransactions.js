import simpleSchema from "../models/simpleSchema.js";

export async function manageTransaction(params) {
  console.log("Transaction params:", params);

  if (!params) {
    return { success: false, error: "Missing parameters" };
  }
  
  // Check for errors first
  if (params.error) {
    return { success: false, error: params.error };
  }
  
  // Handle response structure
  let transactionData;
  if (params.type === "transaction" && params.data) {
    transactionData = params.data;
  } else {
    transactionData = params;
  }
  
  // Basic validation
  if (!transactionData.description || !transactionData.amount || !transactionData.transaction_type) {
    return { 
      success: false, 
      error: "Missing required fields: description, amount, or transaction_type" 
    };
  }
  
  try {
    const newTransactionId = await simpleSchema.addTransaction({
      userId: 1, // Default user
      type: transactionData.transaction_type,
      amount: Math.abs(transactionData.amount),
      description: transactionData.description,
      category: transactionData.category || 'Others',
      paymentMethod: transactionData.payment_method || 'Cash',
      incomeSource: transactionData.source || 'Other Income',
      date: transactionData.date || new Date().toISOString().split('T')[0],
      notes: null
    });
    
    return { 
      success: true, 
      newExpenseId: newTransactionId,
      transactionId: newTransactionId,
      message: `${transactionData.transaction_type} added successfully`
    };
    
  } catch (error) {
    console.error("Error adding transaction:", error);
    return { 
      success: false, 
      error: "Error adding transaction",
      details: error.message 
    };
  }
}

export async function getSimpleAnalytics(userId = 1, period = 'all') {
  try {
    const currentDate = new Date();
    let startDate = null;
    let endDate = null;
    
    if (period === 'monthly') {
      startDate = `${currentDate.getFullYear()}-${(currentDate.getMonth() + 1).toString().padStart(2, '0')}-01`;
      endDate = `${currentDate.getFullYear()}-${(currentDate.getMonth() + 1).toString().padStart(2, '0')}-31`;
    }
    
    const analytics = await simpleSchema.getAnalytics(userId, { startDate, endDate });
    
    return {
      success: true,
      data: {
        user_id: userId,
        period,
        ...analytics,
        message: `Analytics for ${period} period`
      }
    };
    
  } catch (error) {
    console.error("Analytics error:", error);
    return {
      success: false,
      error: "Failed to generate analytics",
      details: error.message
    };
  }
}
