import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { batchPrompt, batchSchema, batchJsonSchema, outlineSchema, partSchema, validateBatch } from './pdf-structure';
const idSchema=z.object({jobId:z.string().uuid(),unit:z.number().int().min(0)});
export const createPdfJob=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((v:unknown)=>z.object({fileName:z.string().min(1).max(200),mode:z.enum(['builtin','byok']),pages:z.number().int().min(1),outline:outlineSchema}).parse(v)).handler(async({data,context})=>{
  if(data.outline.some(u=>u.page>data.pages||u.lessons.some(l=>l.page>data.pages)))throw new Error('Mündəricatın səhifələri PDF ilə uyğun deyil.');
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  const {data:job,error}=await supabaseAdmin.from('pdf_jobs').insert({owner_id:context.userId,file_name:data.fileName,mode:data.mode,pages:data.pages,outline:JSON.parse(JSON.stringify(data.outline))}).select('id').single();
  if(error)throw new Error(error.message);return job.id;
});
export const addPdfPart=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((v:unknown)=>z.object({jobId:z.string().uuid(),unit:z.number().int().min(0),key:z.string().min(1).max(100),part:partSchema}).parse(v)).handler(async({data,context})=>{
  const {data:job}=await context.supabase.from('pdf_jobs').select('outline,pages').eq('id',data.jobId).single();if(!job)throw new Error('PDF tapılmadı');
  const u=outlineSchema.parse(job.outline)[data.unit];if(!u||(!data.part.final&&u.lessons[data.part.lessonIndex]?.title!==data.part.topic)||data.part.pages.some(p=>p.page>job.pages)||data.part.pages.reduce((s,p)=>s+p.text.length,0)>18000)throw new Error('PDF hissəsi düzgün deyil');
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  const {error}=await supabaseAdmin.from('pdf_parts').upsert({job_id:data.jobId,owner_id:context.userId,unit_index:data.unit,part_key:data.key,payload:JSON.parse(JSON.stringify(data.part))},{onConflict:'job_id,part_key',ignoreDuplicates:true});if(error)throw new Error(error.message);return {ok:true};
});
export const getPdfUnit=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((v:unknown)=>idSchema.parse(v)).handler(async({data,context})=>{
  const {jobParts,previousPrompts}=await import('./pdf-generation.server');const parts=await jobParts(context.supabase,data.jobId,context.userId,data.unit);
  return {parts:parts.map(p=>({id:p.id,input:partSchema.parse(p.payload),output:p.output?batchSchema.parse(p.output):null,state:p.state})),previous:previousPrompts(parts.map(p=>p.output))};
});
export const savePdfPart=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((v:unknown)=>z.object({partId:z.string().uuid(),output:batchSchema}).parse(v)).handler(async({data,context})=>{
  const {data:part}=await context.supabase.from('pdf_parts').select('*').eq('id',data.partId).single();if(!part)throw new Error('PDF hissəsi tapılmadı');
  const {jobParts,previousPrompts}=await import('./pdf-generation.server');const others=await jobParts(context.supabase,part.job_id,context.userId,part.unit_index);
  const output=validateBatch(data.output,partSchema.parse(part.payload),previousPrompts(others.filter(p=>p.id!==part.id).map(p=>p.output)));
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');const {error}=await supabaseAdmin.from('pdf_parts').update({output:JSON.parse(JSON.stringify(output)),state:'done',lease_until:null}).eq('id',part.id).eq('owner_id',context.userId);if(error)throw new Error(error.message);return output;
});
export const generatePdfPart=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((v:unknown)=>z.object({partId:z.string().uuid()}).parse(v)).handler(async({data,context})=>{
  const {data:part}=await context.supabase.from('pdf_parts').select('*').eq('id',data.partId).single();if(!part)throw new Error('PDF hissəsi tapılmadı');if(part.output)return batchSchema.parse(part.output);
  const {data:job}=await context.supabase.from('pdf_jobs').select('mode').eq('id',part.job_id).single();if(job?.mode!=='builtin')throw new Error('Öz API açarı rejimində provayderdən istifadə et.');
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  const {data:claimed}=await supabaseAdmin.from('pdf_parts').update({state:'processing',lease_until:new Date(Date.now()+15*60*1000).toISOString()}).eq('id',part.id).eq('owner_id',context.userId).or(`state.eq.pending,lease_until.lt.${new Date().toISOString()}`).select('id').maybeSingle();if(!claimed)throw new Error('Bu hissə artıq emal olunur. Bir qədər sonra davam et.');
  try {
    const {jobParts,previousPrompts}=await import('./pdf-generation.server');const others=await jobParts(context.supabase,part.job_id,context.userId,part.unit_index);const previous=previousPrompts(others.map(p=>p.output));const input=partSchema.parse(part.payload);
    const {streamResponse}=await import('@lovable.dev/ai-gateway');let text='';let completed=false;
    const stream=await streamResponse({model:'openai/gpt-6-astra',input:[{role:'user',content:batchPrompt(input,previous)}],text:{format:{type:'json_schema',name:'pdf_questions',strict:true,schema:batchJsonSchema}}});
    for await(const event of stream){if(event.type==='response.output_text.delta')text+=event.delta;if(event.type==='response.completed')completed=true;}
    if(!completed)throw new Error('AI cavabı yarımçıq qaldı. Tamamlanmış hissələr saxlanıldı.');
    const output=validateBatch(batchSchema.parse(JSON.parse(text)),input,previous);
    const {error}=await supabaseAdmin.from('pdf_parts').update({output:JSON.parse(JSON.stringify(output)),state:'done',lease_until:null}).eq('id',part.id).eq('owner_id',context.userId);if(error)throw new Error(error.message);return output;
  }catch(e){await supabaseAdmin.from('pdf_parts').update({state:'pending',lease_until:null}).eq('id',part.id).eq('owner_id',context.userId);const {GatewayError}=await import('@lovable.dev/ai-gateway');if(e instanceof GatewayError){if(e.httpStatus===402)throw new Error('Daxili AI krediti bitib. Tamamlanmış hissələr saxlanıldı.');if(e.httpStatus===429)throw new Error('AI hazırda məşğuldur. Bir az sonra davam et.');throw new Error('AI bu hissəni emal edə bilmədi. Tamamlanmış hissələr saxlanıldı.');}throw e;}
});
export const completePdfUnit=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((v:unknown)=>idSchema.parse(v)).handler(async({data,context})=>{
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');const {finishUnit}=await import('./pdf-generation.server');const result=await finishUnit(supabaseAdmin,data.jobId,context.userId,data.unit);
  const {persistActiveCurriculum}=await import('./curriculum-store');await persistActiveCurriculum(context.supabase,context.userId,result.curriculumId);return result;
});
export const listPdfJobs=createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
  const {data,error}=await context.supabase.from('pdf_jobs').select('id,file_name,mode,pages,outline,status,curriculum_id').neq('status','done').order('created_at',{ascending:false}).limit(20);if(error)throw new Error(error.message);return data??[];
});

export const sealPdfJob=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((v:unknown)=>z.object({jobId:z.string().uuid()}).parse(v)).handler(async({data,context})=>{
 const {data:job}=await context.supabase.from('pdf_jobs').select('outline,pages').eq('id',data.jobId).single();if(!job)throw new Error('PDF tapılmadı');
 const {jobParts}=await import('./pdf-generation.server');const outline=outlineSchema.parse(job.outline);const covered=new Set<number>();
 for(let i=0;i<outline.length;i++){const parts=await jobParts(context.supabase,data.jobId,context.userId,i);for(let li=0;li<outline[i]!.lessons.length;li++){const group=parts.map(p=>partSchema.parse(p.payload)).filter(p=>!p.final&&p.lessonIndex===li);if(!group.length||group.length!==group[0]!.partTotal||new Set(group.map(p=>p.partIndex)).size!==group.length)throw new Error('PDF hissələri tam saxlanmayıb. PDF-i yenidən seç.');for(const p of group)for(const page of p.pages)covered.add(page.page);}}
 for(let p=1;p<=job.pages;p++)if(!covered.has(p))throw new Error(`Səhifə ${p} emala daxil edilməyib. Başlıqların səhifələrini yoxla.`);
 const {supabaseAdmin}=await import('@/integrations/supabase/client.server');const {error}=await supabaseAdmin.from('pdf_jobs').update({status:'processing'}).eq('id',data.jobId).eq('owner_id',context.userId);if(error)throw new Error(error.message);return {ok:true};
});
