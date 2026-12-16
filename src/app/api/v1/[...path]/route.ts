import { apiError } from "@/lib/api-v1";

// Unknown v1 paths answer in the API's JSON shape instead of the site's HTML 404 page.
const notFound = async () => apiError("not_found", 404);
export { notFound as DELETE, notFound as GET, notFound as PATCH, notFound as POST, notFound as PUT };
