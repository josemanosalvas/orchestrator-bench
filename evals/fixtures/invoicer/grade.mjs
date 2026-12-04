export async function grade() {
  return { checks: {}, primary: ['scope_allowlist', 'scope_diff_size', 'hidden_tests', 'visible_tests'] };
}
