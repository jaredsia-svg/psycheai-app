// Memory, for Render's log (pair release 59, after the server ran out of its 512 MB): the server's own and, when given,
// a child process's, in MB from /proc (Linux, as on Render). Numbers only: never what the process was working on.
const fs = require('node:fs');

const mb = pid => { try { return Math.round(Number(/VmRSS:\s+(\d+)/.exec(fs.readFileSync(`/proc/${pid}/status`, 'utf8'))[1]) / 1024); } catch { return null; } };

function note(what, childPid) {
  console.log('[mem] %s: server %s MB%s', what, Math.round(process.memoryUsage().rss / 1048576), childPid ? `, face worker ${mb(childPid)} MB` : '');
}

module.exports = { note, mb };
