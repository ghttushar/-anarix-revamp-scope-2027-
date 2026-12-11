/* Step 2 helper: receives the browser's resolved values (POST) and saves them to out/resolved.json, then exits. */
const http = require("http"), fs = require("fs"), path = require("path");
const srv = http.createServer((req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  if (req.method !== "POST") { res.end("ok"); return; }
  let b = ""; req.on("data", (c) => (b += c));
  req.on("end", () => { fs.writeFileSync(path.join(__dirname, "out/resolved.json"), b); res.end("saved " + b.length); console.log("saved", b.length); setTimeout(() => process.exit(0), 200); });
});
srv.listen(5199, () => console.log("listening 5199"));
setTimeout(() => process.exit(1), 10 * 60 * 1000);
