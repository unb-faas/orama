const { execFile } = require("child_process");

module.exports = {
  command(cmd, params = [], boolean = false, extraEnv = {}) {
    return new Promise((resolve, reject) => {
      const args = Array.isArray(params) ? params.map(String) : [];
      const env = { ...process.env, ...(extraEnv || {}) };
      execFile(cmd, args, { env, maxBuffer: 10 * 1024 * 1024 }, (error, stdout, stderr) => {
        if (error) {
          console.error(`error: ${error.message}`);
          reject(error.message);
          return;
        }
        if (stderr) {
          console.error(`stderr: ${stderr}`);
          reject(stderr);
          return;
        }
        if (boolean) {
          resolve(stdout.includes("true"));
        } else {
          resolve(stdout);
        }
      });
    });
  },
};
