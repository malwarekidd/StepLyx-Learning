import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { analyzePartWithByok, type ByokSettings } from '@/lib/byok';
import { createPdfJob, addPdfPart, getPdfUnit, generatePdfPart, savePdfPart, completePdfUnit, listPdfJobs, sealPdfJob } from '@/lib/pdf-generation.functions';
import { outlineSchema, pageChunks, type PdfOutline, type PdfPage, type PdfPart } from '@/lib/pdf-structure';
import type { Curriculum } from '@/data/curriculum';
import { supabase } from '@/integrations/supabase/client';

type Prepared = { fileName:string; pages:number; pageTexts:PdfPage[]; outline:PdfOutline; hasToc:boolean };
export function PdfGenerator({file,mode,byok,onDone,onError}:{file:File|null;mode:'builtin'|'byok';byok:ByokSettings|null;onDone:(r:{title:string;curriculum:Curriculum})=>void;onError:(e:Error)=>void}) {
  const [prepared,setPrepared]=useState<Prepared|null>(null);const [message,setMessage]=useState('');
  const create=useServerFn(createPdfJob),add=useServerFn(addPdfPart),get=useServerFn(getPdfUnit),generate=useServerFn(generatePdfPart),save=useServerFn(savePdfPart),finish=useServerFn(completePdfUnit),seal=useServerFn(sealPdfJob);
  const queryClient=useQueryClient();const jobs=useQuery({queryKey:['pdf-jobs'],queryFn:useServerFn(listPdfJobs)});
  const read=useMutation({mutationFn:async()=>{if(!file)throw new Error('PDF seç');setPrepared(null);setMessage('PDF oxunur...');const {extractPdfText}=await import('@/lib/pdf-text');const p=await extractPdfText(file,(a,b)=>setMessage(`${a}/${b} səhifə oxunur...`));if(!p.outline.length)throw new Error('Başlıqlar aşkar edilmədi. Mündəricat və ya aydın başlıqları olan PDF seç.');return {...p,fileName:file.name};},onSuccess:setPrepared,onError:(e)=>onError(e instanceof Error?e:new Error('PDF oxunmadı'))});
  // A changed selected file starts extraction, not AI generation.
  const [lastFile,setLastFile]=useState<File|null>(null);
  if(file!==lastFile){setLastFile(file);if(file)queueMicrotask(()=>read.mutate());}
  const process=async(jobId:string,outline:PdfOutline)=>{
    let lastId='';
    for(let ui=0;ui<outline.length;ui++){
      const u=outline[ui]!;let state=await get({data:{jobId,unit:ui}});
      for(const p of state.parts.filter(p=>!p.input.final)) {
        if(p.state==='done')continue;setMessage(`${ui+1}/${outline.length}: ${u.title} · ${p.input.topic}`);
        if(mode==='byok'){if(!byok?.verified)throw new Error('Öz API açarını yoxla və yadda saxla.');const out=await analyzePartWithByok(byok,p.input,state.previous);await save({data:{partId:p.id,output:out}});}else await generate({data:{partId:p.id}});
        state=await get({data:{jobId,unit:ui}});
      }
      if(u.lessons.length>1&&!state.parts.some(p=>p.input.final)){
        // Exact PDF quotations from every processed topic ground the final quiz.
        const evidence=state.parts.flatMap(p=>(p.output?.questions??[]).map(q=>({page:q.page,text:`${p.input.topic}\n${q.quote}`})));
        if(!evidence.length) evidence.push(...state.parts.flatMap(p=>p.input.pages));
        const chunks=pageChunks(evidence);if(chunks.length>10)throw new Error('Yekun test mənbəyi çox böyükdür. Tamamlanmış dərslər saxlanıldı.');
        for(let i=0;i<chunks.length;i++)await add({data:{jobId,unit:ui,key:`final-${i}`,part:{topic:u.title,lessonIndex:0,final:true,count:Math.floor(10/chunks.length)+(i<10%chunks.length?1:0),pages:chunks[i]!,partIndex:i,partTotal:chunks.length}}});
        state=await get({data:{jobId,unit:ui}});
      }
      for(const p of state.parts.filter(p=>p.input.final)){
        if(p.state==='done')continue;setMessage(`${u.title} · Yekun test`);
        if(mode==='byok'){if(!byok)throw new Error('API açarı tələb olunur');const out=await analyzePartWithByok(byok,p.input,state.previous);await save({data:{partId:p.id,output:out}});}else await generate({data:{partId:p.id}});
        state=await get({data:{jobId,unit:ui}});
      }
      const result=await finish({data:{jobId,unit:ui}});lastId=result.curriculumId;
      setMessage(`${u.title} yadda saxlanıldı`);await queryClient.invalidateQueries({queryKey:['dashboard']});
    }
    const {data,error}=await supabase.from('curricula').select('title,data').eq('id',lastId).single();if(error)throw new Error(error.message);onDone({title:data.title,curriculum:data.data as unknown as Curriculum});setPrepared(null);await queryClient.invalidateQueries({queryKey:['pdf-jobs']});
  };
  const run=useMutation({mutationFn:async(resume?:{id:string;outline:PdfOutline})=>{
    if(resume)return process(resume.id,resume.outline);
    if(!prepared)throw new Error('Əvvəlcə PDF seç');
    const jobId=await create({data:{fileName:prepared.fileName,mode,pages:prepared.pages,outline:prepared.outline}});
    for(let ui=0;ui<prepared.outline.length;ui++){
      const u=prepared.outline[ui]!;
      for(let li=0;li<u.lessons.length;li++){
        const h=u.lessons[li]!;const start=ui===0&&li===0?1:h.page;const end=u.lessons[li+1]?.page??prepared.outline[ui+1]?.page??prepared.pages+1;
        const pages=prepared.pageTexts.filter(p=>p.page>=start&&p.page<=Math.max(start,end-1));
        const chunks=pageChunks(pages);if(!chunks.length)throw new Error(`${h.title}: mənbə səhifə tapılmadı.`);
        for(let i=0;i<chunks.length;i++){const part:PdfPart={topic:h.title,lessonIndex:li,final:false,count:Math.max(1,Math.floor(10/chunks.length)+(i<10%chunks.length?1:0)),pages:chunks[i]!,partIndex:i,partTotal:chunks.length};await add({data:{jobId,unit:ui,key:`lesson-${li.toString().padStart(5,'0')}-${i.toString().padStart(5,'0')}`,part}});}
      }
    }
    await seal({data:{jobId}});return process(jobId,prepared.outline);
  },onError:async(e)=>{onError(e instanceof Error?e:new Error('PDF emal olunmadı'));await queryClient.invalidateQueries({queryKey:['pdf-jobs']});}});
  return <div className="mt-4 space-y-4">
    {(read.isPending||run.isPending)&&<p role="status" className="rounded-2xl border border-primary/40 bg-surface p-4 text-sm text-primary">{message} · Tamamlanmış hissələr avtomatik saxlanılır. Bu səhifəni açıq saxla.</p>}
    {prepared&&!read.isPending&&<section className="rounded-3xl border border-border bg-surface p-5"><h2 className="font-bold">{prepared.hasToc?'PDF mündəricatı':'Aşkar edilmiş başlıqları təsdiqlə'}</h2><p className="mt-1 text-xs text-muted-foreground">{prepared.pages} səhifənin hamısı oxundu. Başlıqlar eyni ad və ardıcıllıqla saxlanacaq.</p><ol className="mt-3 space-y-3">{prepared.outline.map((u,i)=><li key={i}><p className="font-semibold">{u.title} · səh. {u.page}</p><ul className="ml-4 text-sm text-muted-foreground">{u.lessons.map((l,j)=><li key={j}>{l.title} · səh. {l.page}</li>)}</ul></li>)}</ol><Button variant="brand" className="mt-4 w-full" disabled={run.isPending} onClick={()=>run.mutate(undefined)}>{prepared.hasToc?'Mündəricata əsasən yarat':'Başlıqları təsdiqlə və yarat'}</Button></section>}
    {!run.isPending&&jobs.data?.filter(j=>j.mode===mode).map(j=><div key={j.id} className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-3"><span className="min-w-0 truncate text-sm">{j.file_name}</span>{j.status==='uploading'?<span className="text-xs text-muted-foreground">Mənbə tam saxlanmayıb — PDF-i yenidən seç</span>:<Button size="sm" variant="chunky" onClick={()=>run.mutate({id:j.id,outline:outlineSchema.parse(j.outline)})}>Davam et</Button>}</div>)}
  </div>;
}
