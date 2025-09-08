import generateFromGemini from "../config/gemini.js";

const geminiService = async (prompt) => {
    try {
        const response = await generateFromGemini(prompt);
        return response;
    } catch (error) {
        console.error("Gemini API error:", error);
        throw error;
    }
};

export default geminiService;