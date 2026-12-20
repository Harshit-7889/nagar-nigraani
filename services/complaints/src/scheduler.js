import { logger } from "@nagar/runtime/utils/logger.js";
import { runEscalationSweep } from "./complaints/escalationService.js";

export function startScheduler() {
  const runSweep = async () => {
    try {
      const result = await runEscalationSweep();
      if (result.modifiedCount > 0) {
        logger.info(`Escalation sweep updated ${result.modifiedCount} complaints`);
      }
    } catch (error) {
      logger.error("Escalation sweep failed", error.name);
    }
  };

  const timer = setInterval(runSweep, 5 * 60 * 1000);
  void runSweep();
  return () => clearInterval(timer);
}
