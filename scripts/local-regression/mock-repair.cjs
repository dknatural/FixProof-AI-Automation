// Preserve the existing isolated provider's envelope, usage and dispatch counter.
const provider = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const response = await provider(input, init);
  if (new URL(input.url ?? input).origin !== 'https://api.openai.com' || !init?.body) return response;
  const { evidence } = JSON.parse(JSON.parse(init.body).input);
  if (evidence !== 'Synthetic delayed status text') return response;
  const result = await response.json();
  const content = result.output[0].content[0];
  content.text = JSON.stringify({ ...JSON.parse(content.text),
    headline: 'Delayed status text', suspectedCause: 'Assertion reads before rendering completes',
    recommendedSteps: ['Wait for the expected status', 'Rerun the affected test'],
    suggestedFix: 'Use a retrying locator assertion',
    repair: { original: "expect(await status.textContent()).toBe('Ready');",
      replacement: "await expect(status).toHaveText('Ready');",
      explanation: 'Keep the expected value and retry the assertion.' },
  });
  return Response.json(result);
};
