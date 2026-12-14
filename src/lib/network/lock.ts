let owner: symbol | null = null;
export function acquireMeasurement(): (() => void) | null {
  if (owner) return null;
  const token = Symbol("measurement");
  owner = token;
  return () => {
    if (owner === token) owner = null;
  };
}
