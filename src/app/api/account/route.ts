import {
  requireAccount,
  parseBody,
  json,
  apiError,
  databaseError,
} from "@/lib/api-server";
import { profileSchema, settingsSchema } from "@/lib/validation";
export async function GET() {
  try {
    const { client, user } = await requireAccount();
    const [profile, settings, servers] = await Promise.all([
      client.from("profiles").select("*").eq("id", user.id).single(),
      client.from("user_settings").select("*").eq("user_id", user.id).single(),
      client.from("test_servers").select("*").eq("is_active", true),
    ]);
    if (profile.error) databaseError(profile.error);
    if (settings.error) databaseError(settings.error);
    if (servers.error) databaseError(servers.error);
    return json({
      profile: profile.data,
      settings: settings.data,
      servers: servers.data,
    });
  } catch (e) {
    return apiError(e);
  }
}
export async function PATCH(request: Request) {
  try {
    const isProfile =
      new URL(request.url).searchParams.get("type") === "profile";
    const { client, user } = await requireAccount();
    if (isProfile) {
      const data = await parseBody(request, profileSchema);
      const { error } = await client
        .from("profiles")
        .update(data)
        .eq("id", user.id);
      if (error) databaseError(error);
    } else {
      const data = await parseBody(request, settingsSchema);
      const { error } = await client
        .from("user_settings")
        .update(data)
        .eq("user_id", user.id);
      if (error) databaseError(error);
    }
    return json({ updated: true });
  } catch (e) {
    return apiError(e);
  }
}
