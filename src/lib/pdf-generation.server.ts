import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import type { Curriculum, Lesson, Rule, PdfSection } from '@/data/curriculum';
import { batchSchema, outlineSchema, partSchema, validateBatch, type QuestionBatch } from './pdf-structure';
export async function jobParts(db: SupabaseClient<Database>, jobId: string, owner: string, unit: number) {
  const all = []; let offset = 0;
  for (;;) {
    const { data, error } = await db.from('pdf_parts').select('*').eq('job_id',jobId).eq('owner_id',owner).eq('unit_index',unit).order('part_key').range(offset,offset+199);
    if (error) throw new Error(error.message);
    if (!data?.length) break;
    all.push(...data); offset += data.length;
  }
  return all;
}
export async function finishUnit(db: SupabaseClient<Database>, jobId: string, owner: string, index: number) {
  const { data: job, error } = await db.from('pdf_jobs').select('*').eq('id',jobId).eq('owner_id',owner).single();
  if (error || !job) throw new Error('PDF tapılmadı');
  const outline = outlineSchema.parse(job.outline); const u = outline[index];
  if (!u) throw new Error('Unit tapılmadı');
  const parts = await jobParts(db,jobId,owner,index);
  if (!parts.length || parts.some(p=>p.state!=='done')) throw new Error('Unitin bütün hissələri tamamlanmalıdır');
  const sections: PdfSection[] = []; const rules: Rule[] = []; const lessons: Lesson[] = [];
  const makeLesson = (li: number, final: boolean, title: string): Lesson => {
    const id = `u${index+1}-${final?'final':`l${li+1}`}`;
    const selected = parts.filter(p => { const v=partSchema.parse(p.payload);return v.final===final && (final||v.lessonIndex===li); });
    const questions: Lesson['questions'] = []; const warnings: string[] = [];
    const seen: string[] = [];
    for (const p of selected) {
      const input=partSchema.parse(p.payload);const output=validateBatch(batchSchema.parse(p.output),input,seen);
      if (output.insufficient) warnings.push(output.insufficient);
      for (const q of output.questions) {
        seen.push(q.prompt);const qid=`${id}-q${questions.length+1}`;const sid=`${qid}-s`;const rid=`${qid}-r`;
        sections.push({id:sid,code:title,title,page:q.page});
        rules.push({id:rid,sectionId:sid,title,statement:q.rule,formula:'',example:{problem:q.prompt,solution:[q.explanation]}});
        questions.push({id:qid,prompt:q.prompt,options:q.options,answer:q.answer,ruleId:rid,steps:q.steps,explanation:q.explanation,sourcePage:q.page});
      }
    }
    if (questions.length<10) warnings.push('Bu mövzu üçün 10 əsaslandırılmış sual yaratmağa kifayət qədər mətn yoxdur.');
    return {id,title,kind:final||u.lessons.length===1?'checkpoint':'star',sectionId:sections.find(s=>s.id.startsWith(id))?.id??'',questions,...(warnings.length?{insufficient:[...new Set(warnings)].join(' ')}:{})};
  };
  u.lessons.forEach((h,i)=>lessons.push(makeLesson(i,false,h.title)));
  if(u.lessons.length>1) {
    if(!parts.some(p=>partSchema.parse(p.payload).final)) throw new Error('Yekun test tamamlanmalıdır');
    lessons.push(makeLesson(0,true,`${u.title} — Yekun test`));
  }
  const unit: Curriculum['units'][number]={id:`u${index+1}`,number:index+1,title:u.title,subtitle:`Unit ${index+1}`,tone:((index%3)+1) as 1|2|3,lessons};
  const {data:cid,error:saveError}=await db.rpc('commit_pdf_unit',{_job:jobId,_owner:owner,_index:index,_unit:JSON.parse(JSON.stringify(unit)),_sections:JSON.parse(JSON.stringify(sections)),_rules:JSON.parse(JSON.stringify(rules))});
  if(saveError||!cid)throw new Error(saveError?.message??'Unit yadda saxlanmadı');
  await db.from('pdf_jobs').update({status:index===outline.length-1?'done':'processing'}).eq('id',jobId).eq('owner_id',owner);
  return {curriculumId:cid,unit};
}
export function previousPrompts(outputs: unknown[]): string[] {
  return outputs.filter(Boolean).flatMap(o=>batchSchema.parse(o).questions.map(q=>q.prompt));
}
