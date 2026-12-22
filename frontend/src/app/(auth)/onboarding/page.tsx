import { redirect } from "next/navigation";

// The first-run questionnaire was removed: patients start on the main screen with default
// settings and can change them in Settings. Old links and bookmarks still land somewhere useful.
export default function Page() {
  redirect("/communicate");
}
