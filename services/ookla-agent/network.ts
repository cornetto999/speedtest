import { lookup } from "node:dns/promises";
import { connect, isIP } from "node:net";
export function isPublicAddress(address: string) {
  if (isIP(address) === 4) {
    const [a, b, c] = address.split(".").map(Number);
    return !(
      a === 0 ||
      a === 10 ||
      a === 127 ||
      a >= 224 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && (b === 168 || b === 0)) ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) ||
      (a === 203 && b === 0 && c === 113)
    );
  }
  return (
    isIP(address) === 6 &&
    /^[23]/i.test(address) &&
    !address.toLowerCase().startsWith("2001:db8:")
  );
}
export async function screenLatency(
  host: string,
  port: number,
): Promise<number[]> {
  const resolved = await lookup(host, { all: true });
  if (!resolved.length || resolved.some((r) => !isPublicAddress(r.address)))
    throw new Error("Public server address required.");
  const samples: number[] = [];
  for (let i = 0; i < 3; i++)
    samples.push(
      await new Promise<number>((resolve, reject) => {
        const began = performance.now();
        const socket = connect({
          host: resolved[0].address,
          port,
          family: resolved[0].family,
        });
        socket.setTimeout(1500);
        socket.once("connect", () => {
          const elapsed = performance.now() - began;
          socket.destroy();
          resolve(elapsed);
        });
        socket.once("timeout", () => {
          socket.destroy();
          reject(new Error("Screening timed out"));
        });
        socket.once("error", () => {
          socket.destroy();
          reject(new Error("Screening failed"));
        });
      }),
    );
  return samples;
}
