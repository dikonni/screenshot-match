import {createFileRoute, Link} from '@tanstack/react-router';
import {Trophy,Users,ArrowRight} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {PageTitle,DemoNote,metadata} from '@/components/qadam/shared';
import {updateStore} from '@/lib/qadam/storage';
export const Route=createFileRoute('/modes')({head:()=>metadata('Ойын режимі','Жеке ойында біліміңді сына немесе жергілікті топтық жарысқа қатыс.'),component:Modes});
function Modes(){return <div className="page"><PageTitle eyebrow="ҚАЛАЙ ОЙНАЙМЫЗ?" title="Өз ойыныңды таңда" description="Жеке жетістік пе, әлде достық бәсеке ме? Таңдау өзіңде."/><div className="mode-grid"><div className="mode-card"><div className="form-icon"><Trophy size={30}/></div><h2>ЖЕКЕ ОЙЫН</h2><p>Өз қарқыныңмен ойнап, бес деңгейден өтіп, жеке нәтижеңді жақсарт!</p><Button asChild onClick={()=>updateStore({mode:'individual'})}><Link to="/subjects">Жеке ойынды бастау <ArrowRight/></Link></Button></div><div className="mode-card"><div className="form-icon"><Users size={30}/></div><h2>ТОПТЫҚ ЖАРЫС</h2><p>Достарыңмен бірге ойынға қатысып, кімнің білімді екенін анықта!</p><Button asChild variant="secondary" onClick={()=>updateStore({mode:'group'})}><Link to="/room" search={{code:''}}>Топтық ойынға қосылу <ArrowRight/></Link></Button></div></div><DemoNote/></div>}
