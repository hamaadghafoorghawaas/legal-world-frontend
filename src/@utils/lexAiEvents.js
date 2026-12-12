/**
 * The signal the header's "Ask Lex AI" button sends.
 *
 * It is a DOM event rather than router state because the button is often
 * pressed while Ask Lex AI is already the open page: the route does not
 * change, so nothing re-renders and the press was lost. An event reaches the
 * page in both cases, and the page subscribes to it instead of watching
 * navigation state.
 */
export const NEW_CHAT_EVENT = 'lex-ai:new-chat'
