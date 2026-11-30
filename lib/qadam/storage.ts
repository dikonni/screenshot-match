import { useEffect, useState } from 'react';
import { questions, type Question } from './data';
export interface Profile { name: string; group: string }
export interface Result { id: string; student: Profile; subject: string; level: number; score: number; correct: number; wrong: number; seconds: number; mode: string; date: string }
export interface Room { code: string; subject: string; participants: Profile[]; started: boolean }
export interface Session { subject: string; level: number; index: number; answers: string[]; score: number; correct: number; deadline: number; lastSeen: number; remaining: number; mode: string }
export interface Store { profile: Profile | null; selected: string; results: Result[]; questions: Question[]; rooms: Room[]; active: Session | null; mode: string }
const empty: Store = {profile:null,selected:'math',results:[],questions,rooms:[],active:null,mode:'individual'};
let cached: Store = empty;
const event = 'qadam-change';
export function readStore(): Store {
 try { const raw = localStorage.getItem('qadam-v1'); if(!raw) return empty; const p = JSON.parse(raw) as Partial<Store>;
 return {...empty,...p,profile:p.profile && typeof p.profile.name==='string' && typeof p.profile.group==='string'?p.profile:null,results:Array.isArray(p.results)?p.results:[],questions:Array.isArray(p.questions)?p.questions:questions,rooms:Array.isArray(p.rooms)?p.rooms:[]};
 } catch { return empty; }
}
export function updateStore(patch: Partial<Store>) { cached = {...readStore(),...patch}; try {localStorage.setItem('qadam-v1',JSON.stringify(cached));} catch { window.dispatchEvent(new CustomEvent('qadam-storage-error')); } window.dispatchEvent(new Event(event)); return cached; }
export function useStore() { const [state,setState] = useState<Store>(empty); useEffect(()=>{const update=()=>setState(readStore());update();window.addEventListener(event,update);window.addEventListener('storage',update);return()=>{window.removeEventListener(event,update);window.removeEventListener('storage',update);};},[]);return state; }
export function bestScore(store: Store, subject: string, level: number) { return Math.max(0,...store.results.filter(r=>r.subject===subject&&r.level===level&&r.student.name===store.profile?.name&&r.student.group===store.profile?.group).map(r=>r.score)); }
export function isUnlocked(store: Store, subject: string, level: number) { return level===1 || (level===6 ? [1,2,3,4,5].every(l=>bestScore(store,subject,l)>=20) : bestScore(store,subject,level-1)>=20); }
export function validProfile(name: string, group: string) { return name.trim().length>=2 && group.trim().length>0; }
export function remainingTime(session: Session, wallNow: number, elapsed: number) { return Math.max(0,Math.min(session.remaining-elapsed,(session.deadline-Math.max(wallNow,session.lastSeen))/1000)); }
export function totalBest(results: Result[], student: Profile, subject?: string) {
  const best = new Map<string, number>();
  results.filter(r=>r.student.name===student.name&&r.student.group===student.group&&(!subject||r.subject===subject)).forEach(r=>{const k=`${r.subject}|${r.level}`;best.set(k,Math.max(best.get(k)??0,r.score));});
  return [...best.values()].reduce((a,b)=>a+b,0);
}
