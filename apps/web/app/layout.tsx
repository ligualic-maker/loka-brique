import './globals.css';
export const metadata = { title: 'Dmarcheur', description: 'Trouvez votre place en Côte d’Ivoire' };
export default function Layout({children}:{children:React.ReactNode}) {
 return <html lang="fr"><body>{children}</body></html>;
}
