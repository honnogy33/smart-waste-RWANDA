/**
 * Test the current auth service by making requests with various usernames
 */
const http = require("http");

const test = (username, password) => {
  return new Promise((resolve) => {
    const body = JSON.stringify({ username, password });

    const options = {
      hostname: "127.0.0.1",
      port: 5001,
      path: "/api/auth/admin-login",
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Content-Length": Buffer.byteLength(body),
      },
    };

    const req = http.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        console.log(`[${username}:${password}] Status: ${res.statusCode}`);
        if (data) {
          try {
            const json = JSON.parse(data);
            console.log(`  Response: ${json.error || JSON.stringify(json).slice(0, 100)}`);
          } catch {
            console.log(`  Response: ${data.slice(0, 100)}`);
          }
        }
        resolve();
      });
    });

    req.on("error", (e) => {
      console.error(`Request error: ${e.message}`);
      resolve();
    });

    req.write(body);
    req.end();
  });
};

(async () => {
  console.log("Testing admin login endpoint...\n");
  await test("admin", "admin123456");
  await test("smartwaste2026", "admin123456");
  await test("ADMIN", "admin123456");
})();
