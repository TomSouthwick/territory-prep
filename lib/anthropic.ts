import Anthropic from "@anthropic-ai/sdk";

/**
 * Shared Anthropic client: one SDK retry max, with retries logged as warnings
 * so silent rate-limit backoff does not eat the route abort budget unnoticed.
 */
export function createAnthropicClient(apiKey: string): Anthropic {
  return new Anthropic({
    apiKey,
    maxRetries: 1,
    logLevel: "info",
    logger: {
      error: (...args) => console.error(...args),
      warn: (...args) => console.warn(...args),
      info: (message, ...rest) => {
        const text = [message, ...rest].map(String).join(" ");
        if (/retrying/i.test(text)) {
          console.warn(`[anthropic] ${text}`);
        }
      },
      debug: () => {},
    },
  });
}
