// Generate a test-mode save JSON for screenshot verification.
const store = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => store.set(k, v),
  removeItem: (k: string) => store.delete(k),
};
(globalThis as any).window = globalThis;
try {
  Object.defineProperty(globalThis, 'navigator', { value: { language: 'vi-VN' }, configurable: true });
} catch { /* ignore */ }
const { createInitialState } = await import('../src/App');
const st: any = createInitialState(true, 'vi');
// Skip entry flow: mark profile done + tutorial seen if such flags exist.
if (st.account) { st.account.profileCreated = true; st.account.guest = true; st.account.name = 'ChuTest'; }
st.tutorialDone = true;
st.seenTutorial = true;
st.language = 'vi';
console.log(JSON.stringify(st));
