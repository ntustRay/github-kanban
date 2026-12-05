import { fail, principal } from "@/lib/api";
import { validId } from "@/lib/board";
import { accessibleRepo, documents, githubToken } from "@/lib/github";
import { repositoryGuide } from "@/lib/repository-guide";
export const dynamic = "force-dynamic";
export async function GET(
  request: Request,
  { params }: { params: Promise<{ repoId: string }> },
) {
  try {
    const { userId } = await principal(request);
    const token = await githubToken(userId);
    const repo = await accessibleRepo(validId((await params).repoId), token);
    const [docs, guide] = await Promise.all([
      documents(repo, token),
      repositoryGuide(repo, token),
    ]);
    return Response.json(
      { documents: docs, ...guide },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return fail(error);
  }
}
