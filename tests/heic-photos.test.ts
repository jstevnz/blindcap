import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Worker as NodeWorker} from 'node:worker_threads';
import {decodePhoto,isHeicPhoto} from '../lib/photo-decode';

// Small synthetic decoder fixture from libheif (LGPL-3.0):
// https://github.com/strukturag/libheif/blob/master/tests/data/conformance_window_padding.heic
const fixture=async()=>new File([Buffer.from(await readFile(new URL('./fixtures/heic-padding.base64',import.meta.url),'utf8'),'base64')],'phone.HEIC',{type:'image/heic'});

test('HEIC detection handles phone MIME/extension and compatible brands, without treating AVIF as HEIC',async()=>{
 assert.equal(await isHeicPhoto(await fixture()),true);
 assert.equal(await isHeicPhoto(new File(['x'],'phone.heif')),true);
 const bytes=Buffer.alloc(24);bytes.writeUInt32BE(24);bytes.write('ftypmif1',4);bytes.write('heic',16);
 assert.equal(await isHeicPhoto(new File([bytes],'upload',{type:''})),true);
 bytes.write('avif',8);bytes.write('avif',16);
 assert.equal(await isHeicPhoto(new File([bytes],'upload')),false);
 assert.equal(await isHeicPhoto(new File(['bad'],'bad.jpg')),false);
});

test('native decode bypasses fallback; unsupported HEIC converts, and failures explain how to recover',async()=>{
 const original=globalThis.createImageBitmap,bitmap={width:32,height:48,close(){}} as ImageBitmap;let fallback=0;
 try{
  globalThis.createImageBitmap=async()=>bitmap;
  assert.equal(await decodePhoto(await fixture(),async()=>{fallback++;return bitmap;}),bitmap);assert.equal(fallback,0);
  globalThis.createImageBitmap=async()=>{throw new Error('Unsupported format');};
  assert.equal(await decodePhoto(await fixture(),async()=>{fallback++;return bitmap;}),bitmap);assert.equal(fallback,1);
  await assert.rejects(decodePhoto(await fixture(),async()=>{throw new Error('bad HEIC');}),/HEIC photo could not be converted/);
  await assert.rejects(decodePhoto(new File(['bad'],'bad.jpg'),async()=>{fallback++;return bitmap;}),/could not read/);assert.equal(fallback,1);
 }finally{globalThis.createImageBitmap=original;}
});

test('actual CSP decoder reads a real HEIC in an isolated worker and returns pixels without native HEIC support',async()=>{
 const workers:NodeWorker[]=[],originalWorker=globalThis.Worker,originalBitmap=globalThis.createImageBitmap,originalURL=URL.createObjectURL;
 const blobs=new Map<string,Blob>();let pixels:ImageData|undefined;
 class WorkerAdapter{
  listeners=new Map<string,Set<(e:any)=>void>>();onerror:any;ready:Promise<void>;worker?:NodeWorker;
  constructor(url:string){this.ready=blobs.get(url)!.text().then(source=>{
   const worker=new NodeWorker(`const {parentPort}=require('node:worker_threads');const vm=require('node:vm');const scope={console,setTimeout,clearTimeout,Uint8Array,Uint8ClampedArray,ArrayBuffer,DataView,TextDecoder,TextEncoder,ImageData:class{constructor(w,h){this.width=w;this.height=h;this.data=new Uint8ClampedArray(w*h*4);}},postMessage:data=>parentPort.postMessage(data)};vm.createContext(scope);vm.runInContext(${JSON.stringify(source)},scope);parentPort.on('message',data=>scope.onmessage({data}));`,{eval:true});
   this.worker=worker;workers.push(worker);worker.on('message',data=>this.emit('message',{data,currentTarget:this}));worker.on('error',error=>this.emit('error',{data:error,currentTarget:this}));
  });}
  emit(type:string,event:any){for(const fn of this.listeners.get(type)??[])fn(event);}
  addEventListener(type:string,fn:any){if(!this.listeners.has(type))this.listeners.set(type,new Set());this.listeners.get(type)!.add(fn);}
  removeEventListener(type:string,fn:any){this.listeners.get(type)?.delete(fn);}
  postMessage(data:any){void this.ready.then(()=>this.worker!.postMessage(data));}
 }
 try{
  URL.createObjectURL=(blob:Blob)=>{blobs.set('blob:decoder',blob);return 'blob:decoder';};
  globalThis.Worker=WorkerAdapter as any;
  globalThis.createImageBitmap=async(source:any)=>{
   if(source instanceof Blob)throw new Error('No native HEIC');
   pixels=source;return {width:source.width,height:source.height,close(){}} as ImageBitmap;
  };
  const image=await decodePhoto(await fixture());
  assert.ok(image.width>0&&image.height>0);assert.equal(pixels!.data.length,image.width*image.height*4);assert.ok(pixels!.data.some(n=>n!==0));
 }finally{await Promise.all(workers.map(w=>w.terminate()));globalThis.Worker=originalWorker;globalThis.createImageBitmap=originalBitmap;URL.createObjectURL=originalURL;}
});

test('HEIC worker is permitted without enabling unsafe-eval or external conversion services',async()=>{
 const config=(await import('../next.config')).default;
 const headers=await config.headers!(),csp=headers[0].headers.find(h=>h.key==='Content-Security-Policy')!.value;
 assert.match(csp,/worker-src 'self' blob:/);assert.doesNotMatch(csp,/unsafe-eval/);
});
