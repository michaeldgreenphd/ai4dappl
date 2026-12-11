/*
 * The two names that people read.
 *
 * Real Answer AI is the research platform. Adda is its chat assistant: in the
 * live chat every model answers under that name, whichever model wrote the
 * answer. The name therefore appears on the chat page only. The labeling and
 * review pages keep the neutral word "Assistant", because an uploaded
 * conversation comes from another chatbot and a reviewer does not learn the
 * source of a conversation.
 *
 * The backend holds the same two names (app/branding.py in ai4dappl-backend),
 * and its system prompt gives the model the name Adda. Change the names in
 * both repos together.
 */
export const PRODUCT_NAME = "Real Answer AI";
export const ASSISTANT_NAME = "Adda";
