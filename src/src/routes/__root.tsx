import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";

import { Menu, X, LogIn, UserRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Brand } from '@/components/qadam/shared';
import { useStore } from '@/lib/qadam/storage';
import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Бет табылмады</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Сіз іздеген бет табылмады.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Басты бетке
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          Бет ашылмады
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Қате орын алды. Бетті жаңартып, қайта байқап көріңіз.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Қайта көру
          </Button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Басты бетке
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    // Replace these placeholders with the app's name and description when first building the app.
    // Each content route, / included, must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "QADAM — Білімге бастар ойын жолы" },
      { name: "description", content: "Колледж студенттеріне арналған қазақ тіліндегі танымдық ойын платформасы." },
      
      { property: "og:title", content: "QADAM — Білімге бастар ойын жолы" },
      { property: "og:description", content: "Колледж студенттеріне арналған қазақ тіліндегі танымдық ойын платформасы." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      
    ],
    links: [
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Noto+Sans:ital,wght@0,400..900&display=swap" },
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="kk">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const store = useStore();
  const [open,setOpen] = useState(false);
  const [notice,setNotice] = useState(false);
  useEffect(()=>{const fn=()=>setNotice(true);window.addEventListener('qadam-storage-error',fn);return()=>window.removeEventListener('qadam-storage-error',fn);},[]);
  const navigation = <><Link to="/" onClick={()=>setOpen(false)}>Басты бет</Link><Link to="/subjects" onClick={()=>setOpen(false)}>Пәндер</Link><Link to="/rules" onClick={()=>setOpen(false)}>Ойын ережесі</Link><Link to="/leaderboard" onClick={()=>setOpen(false)}>Рейтинг</Link></>;

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <header className="site-header"><Brand/><nav className="site-nav">{navigation}</nav><div className="header-actions"><span className="language">ҚАЗ ⌄</span><Button asChild variant="outline"><Link to="/profile">{store.profile?<UserRound size={15}/>:<LogIn size={15}/>}<span className="student-tag">{store.profile?.name ?? 'Кіру'}</span></Link></Button><Button variant="ghost" size="icon" className="mobile-menu-button" aria-label={open?'Мәзірді жабу':'Мәзірді ашу'} onClick={()=>setOpen(!open)}>{open?<X/>:<Menu/>}</Button></div></header>
      {open&&<nav className="mobile-nav">{navigation}</nav>}
      <main className="main-wrap"><Outlet /></main>
      <footer className="site-footer"><div className="footer-brand"><Brand/><span>Білімге бастар ойын жолы</span></div><div className="footer-links"><Link to="/teacher">Мұғалімге</Link><Link to="/qr" search={{subject:"math"}}>QR-код</Link><span>© 2026 QADAM</span></div></footer>
      {notice&&<div className="status-message" role="alert">Браузерде сақтау мүмкін болмады. Бос орын мен рұқсаттарды тексеріңіз.<Button size="icon" variant="ghost" aria-label="Жабу" onClick={()=>setNotice(false)}><X/></Button></div>}
    </QueryClientProvider>
  );
}
