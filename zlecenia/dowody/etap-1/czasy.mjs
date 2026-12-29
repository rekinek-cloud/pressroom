// Server time of the two calls the News screen makes.
for (let i = 0; i < 3; i++) {
  for (const path of ["/api/pressroom/news", "/api/pressroom/banner"]) {
    const start = Date.now();
    const res = await fetch(process.env.BASE + path, { headers: { "x-pressroom-gate": process.env.GATE } });
    await res.arrayBuffer();
    console.log(path, res.status, Date.now() - start, "ms");
  }
}
