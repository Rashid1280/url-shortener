import "dotenv/config";
import { connectDB } from "./config/mysql";
import { app } from "./app";

const PORT = Number(process.env.PORT) || 3000;

connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`listening in port: ${PORT}`);
  });
});
