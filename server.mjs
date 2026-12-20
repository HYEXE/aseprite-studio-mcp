#!/usr/bin/env node
if (process.argv.length === 2) await import("./dist/server.js");
else {
  try {
    const { main } = await import("./dist/cli.js");
    await main(process.argv.slice(2));
  } catch (e) {
    console.error("aseprite-studio:", e.message);
    process.exitCode = 1;
  }
}
