import cors from "cors";
import express from "express";

import { env } from "./config/env.js";
import { printerRoutes } from "./routes/printerRoutes.js";
import { startPollingScheduler } from "./services/snmp/printerPoller.js";

const app = express();

app.use(cors());
app.use(express.json());

app.get("/health", (_request, response) => {
  response.json({ status: "ok", timestamp: new Date().toISOString() });
});

app.use("/api/printers", printerRoutes);

app.use((error: Error, _request: express.Request, response: express.Response, _next: express.NextFunction) => {
  response.status(500).json({
    message: "Unexpected server error",
    detail: error.message
  });
});

app.listen(env.PORT, () => {
  startPollingScheduler();
  // Keep startup log compact for container logs.
  console.log(`API listening on http://localhost:${env.PORT}`);
});
