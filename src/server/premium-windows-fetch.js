const { execFile } = require('node:child_process');
const path = require('node:path');

const MAX_BODY = 2_000_000;

// Windows' built-in curl uses Schannel, which can rebuild an incomplete chain using Windows' intermediate store
// and issuer retrieval. Use the system binary, with its regular certificate and hostname checks enabled.
function windowsPremiumFetch() {
  if (process.platform !== 'win32') return null;
  const executable = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'curl.exe');
  return (url, { method, headers, body, signal }) => new Promise((resolve, reject) => {
    if (url.protocol !== 'https:') return reject(new Error('HTTPS is required'));
    const config = [
      `url = ${JSON.stringify(url.href)}`,
      `request = ${JSON.stringify(method)}`,
      ...Object.entries(headers).map(([name, value]) => `header = ${JSON.stringify(`${name}: ${value}`)}`),
    ];
    if (body !== undefined) config.push(`data-binary = ${JSON.stringify(body)}`);
    // Put credentials on stdin, where they are absent from the process arguments and curl's default config.
    const child = execFile(executable, [
      '--disable', '--silent', '--proto', '=https', '--max-filesize', String(MAX_BODY),
      '--write-out', '\\n%{http_code}', '--config', '-',
    ], { encoding: 'buffer', maxBuffer: MAX_BODY + 4, signal, windowsHide: true }, (error, stdout) => {
      if (error) {
        if (error.code === 60) return reject(Object.assign(new Error('Schannel certificate verification failed'), { code: 'WINDOWS_CERT_VERIFY_FAILED' }));
        if (error.code === 63 || error.code === 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER') return reject(Object.assign(new Error('Membership response too large'), { code: 'PREMIUM_RESPONSE_LIMIT' }));
        return reject(error);
      }
      const status = Number(stdout.subarray(-3).toString());
      if ([301, 302, 303, 307, 308].includes(status)) return reject(new Error('Unexpected redirect'));
      if (status < 200 || status > 599 || !Number.isInteger(status)) return reject(new Error('Invalid HTTP status'));
      const payload = stdout.subarray(0, -4);
      resolve(new Response(payload.length && ![204, 205, 304].includes(status) ? payload : null, { status }));
    });
    child.stdin.on('error', () => {}); // The process error is reported by execFile if it exits before reading stdin.
    child.stdin.end(config.join('\n') + '\n');
  });
}

module.exports = { windowsPremiumFetch };
