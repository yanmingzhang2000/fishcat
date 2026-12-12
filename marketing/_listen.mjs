import http from "node:http";
const server = http.createServer((req, res) => {
  const chunks = [];
  req.on("data", c => chunks.push(c));
  req.on("end", () => {
    require("node:fs").writeFileSync("marketing/_test-save.mp4", Buffer.concat(chunks));
    console.log("SAVED", Buffer.concat(chunks).length);
    res.end("ok");
  });
});
server.listen(9998, "127.0.0.1", () => console.log("listening 9998"));
setTimeout(() => process.exit(0), 120000);
