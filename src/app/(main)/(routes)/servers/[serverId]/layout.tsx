import { redirect } from "next/navigation";
import { ServerSidebar } from "@/components/server/server-sidebar";
import { initialProfile } from "@/lib/initial-profile";
import { db } from "@/lib/db";
import { ErrorBoundary } from "@/components/error-boundary";

const ServerIdLayout = async ({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ serverId: string }>;
}) => {
  const profile = await initialProfile();
  const { serverId } = await params;

  const server = await db.server.findUnique({
    where: {
      id: serverId,
      members: {
        some: {
          profileId: profile.id
        }
      }
    }
  });

  if (!server) {
    return redirect("/");
  }

  return ( 
    <div className="h-full">
      <div 
      className="hidden md:flex h-full w-60 z-20 flex-col fixed inset-y-0">
        {/* Channel sidebar — isolated so a crash here won't affect the chat area */}
        <ErrorBoundary>
          <ServerSidebar serverId={serverId} />
        </ErrorBoundary>
      </div>
      <main className="h-full md:pl-60">
        {/* Chat/channel area — isolated so a crash here won't wipe the sidebar */}
        <ErrorBoundary>
          {children}
        </ErrorBoundary>
      </main>
    </div>
   );
}
 
export default ServerIdLayout;
