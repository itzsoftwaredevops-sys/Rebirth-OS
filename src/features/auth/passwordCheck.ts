// Compare verbatim, including leading and trailing spaces.
export function passwordCheck(password: string, confirmation: string): string {
  if (!confirmation) return 'Please confirm your password.';
  return password === confirmation ? '' : 'Passwords do not match.';
}
