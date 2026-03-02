import { NavigationSidebar } from "@/components/navigation/navigation-sidebar";
import { ErrorBoundary } from "@/components/error-boundary";

const MainLayout = async ({
  children
}: {
  children: React.ReactNode;
}) => {
  return ( 
    <div className="h-full" suppressHydrationWarning>
      <div className="hidden md:flex h-full w-[72px] z-30 flex-col fixed inset-y-0" suppressHydrationWarning>
        {/* Sidebar gets its own boundary — a crash here won't touch the chat */}
        <ErrorBoundary>
          <NavigationSidebar />
        </ErrorBoundary>
      </div>
      <main className="md:pl-[72px] h-full">
        {/* Page content gets its own boundary — a crash here won't wipe the sidebar */}
        <ErrorBoundary>
          {children}
        </ErrorBoundary>
      </main>
    </div>
   );
}
 
export default MainLayout;
