import { createApp } from "@openrahat/core";

async function main() {
  const app = await createApp({ title: "OpenRahat Community" });
  await app.listen(process.env.PORT ?? 3000);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
