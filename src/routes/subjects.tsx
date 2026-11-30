import { createFileRoute } from '@tanstack/react-router';
import { PageTitle, SubjectGrid, metadata } from '@/components/qadam/shared';
export const Route=createFileRoute('/subjects')({head:()=>metadata('Пәндер','Математика, информатика, физика, қазақ тілі, ағылшын тілі және Қазақстан тарихы бойынша ойындар.'),component:Subjects});
function Subjects(){return <div className="page"><PageTitle eyebrow="ӨЗ БАҒЫТЫҢДЫ ТАҢДА" title="Білім сапарыңды баста" description="Алты пәннің бірін таңда. Әр пәнде 15 тапсырма, бес деңгей және арнайы кезең бар."/><SubjectGrid/></div>}
