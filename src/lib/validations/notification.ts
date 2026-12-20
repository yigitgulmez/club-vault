import { z } from "zod";

export const notificationIdParamSchema = z.object({
  id: z.uuid("Geçersiz bildirim ID"),
});
