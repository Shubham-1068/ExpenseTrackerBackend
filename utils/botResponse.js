async function botResponse(params) {
  console.log("params:", params.expenseResult);

  if (params.expenseResult.success) {
    // Transform new response structure to maintain frontend compatibility
    const transformedResponse = {
      response: params.response?.data || params.response, // Handle both old and new formats
      expenseId: params.expenseResult.newExpenseId,
      message: "Expense added successfully",
    };
    
    // If the response has the new structure with type and data, extract the data
    if (params.response?.type === "transaction" && params.response?.data) {
      transformedResponse.response = params.response.data;
    }
    
    return transformedResponse;
  } else {
    // Handle error case - maintain old structure for frontend compatibility
    const errorResponse = {
      response: params.response?.data || params.response,
      error: params.expenseResult.error,
    };
    
    // If the response has the new structure with type and data, extract the data
    if (params.response?.type === "transaction" && params.response?.data) {
      errorResponse.response = params.response.data;
    }
    
    return errorResponse;
  }
}

export default botResponse;
